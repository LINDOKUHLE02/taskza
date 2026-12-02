-- Migration: 20261030_tasker_acceptance.sql
-- Tasker discovery and atomic acceptance for TaskZA Phase 2.
-- Date: 2026-10-30
--
-- Security model:
--   - No direct SELECT/UPDATE on public.tasks for tasker discovery/acceptance
--   - All access goes through SECURITY DEFINER functions with internal auth checks
--   - Functions verify: auth.uid() exists, profiles.role='tasker', tasker_profiles.approved=true
--   - Atomic acceptance uses UPDATE ... WHERE tasker_id IS NULL with row-level locking
--   - No service-role bypass

-- ─── 1. Add tasker_id column ─────────────────────────────────────────────
alter table public.tasks
  add column if not exists tasker_id uuid references auth.users(id) on delete set null;

create index if not exists idx_tasks_tasker_id on public.tasks (tasker_id);

-- ─── 2. Modify protect_task_fields trigger ──────────────────────────────
-- Allow tasker_id self-assignment by approved taskers only.
-- Prevent reassignment or clearing of existing assignment.
create or replace function public.protect_task_fields()
returns trigger as $$
begin
  -- Customer fields protected (existing behavior)
  if new.customer_id is distinct from old.customer_id then
    raise exception 'customer_id cannot be changed';
  end if;
  if new.status is distinct from old.status then
    raise exception 'status cannot be changed by customer';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'created_at cannot be changed';
  end if;

  -- Tasker assignment protection (NEW)
  if new.tasker_id is distinct from old.tasker_id then
    if old.tasker_id is not null then
      raise exception 'tasker_id cannot be changed once set';
    end if;
    if new.tasker_id is distinct from auth.uid() then
      raise exception 'tasker_id must equal authenticated user';
    end if;
    if not exists (
      select 1 from public.tasker_profiles tp
      join public.profiles p on p.id = tp.user_id
      where tp.user_id = auth.uid()
        and tp.approved = true
        and p.role = 'tasker'
    ) then
      raise exception 'only approved taskers can accept tasks';
    end if;
  end if;

  new.updated_at = timezone('utc', now());
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists protect_task_fields_trigger on public.tasks;
create trigger protect_task_fields_trigger
  before update on public.tasks
  for each row execute procedure public.protect_task_fields();


-- ─── 3. SECURITY DEFINER function: Tasker task discovery ────────────────
create or replace function public.get_tasker_pending_tasks()
returns table (
  id uuid,
  category_id text,
  title text,
  description text,
  pickup_address text,
  destination_address text,
  requested_at timestamptz,
  preferred_date text,
  preferred_time text,
  urgency text,
  handling text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.tasker_profiles tp
    join public.profiles p on p.id = tp.user_id
    where tp.user_id = auth.uid()
      and tp.approved = true
      and p.role = 'tasker'
  ) then
    raise exception 'not_an_approved_tasker';
  end if;

  return query
  select
    t.id,
    t.category_id,
    t.title,
    t.description,
    t.pickup_address,
    t.destination_address,
    t.requested_at,
    t.details->>'preferredDate' as preferred_date,
    t.details->>'preferredTime' as preferred_time,
    t.details->>'urgency' as urgency,
    t.details->>'handling' as handling,
    t.created_at
  from public.tasks t
  where t.status = 'pending'
    and t.tasker_id is null;
end;
$$;

revoke all on function public.get_tasker_pending_tasks() from public;
grant execute on function public.get_tasker_pending_tasks() to authenticated;

-- ─── 4. SECURITY DEFINER function: Atomic task acceptance ───────────────
create or replace function public.accept_task(p_task_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tasker_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if not exists (
    select 1 from public.tasker_profiles tp
    join public.profiles p on p.id = tp.user_id
    where tp.user_id = v_tasker_id
      and tp.approved = true
      and p.role = 'tasker'
  ) then
    raise exception 'not_an_approved_tasker';
  end if;

  update public.tasks
  set tasker_id = v_tasker_id
  where id = p_task_id
    and status = 'pending'
    and tasker_id is null
  returning id into v_updated_id;

  if v_updated_id is not null then
    return 'accepted';
  else
    return 'unavailable';
  end if;
end;
$$;

revoke all on function public.accept_task(uuid) from public;
grant execute on function public.accept_task(uuid) to authenticated;

-- ─── 5. Reload schema cache ─────────────────────────────────────────────
notify pgrst, 'reload schema';
