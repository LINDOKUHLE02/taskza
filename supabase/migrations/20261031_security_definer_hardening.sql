-- Migration: 20261031_security_definer_hardening.sql
-- Hardens SECURITY DEFINER functions by adding explicit safe search_path.
-- Does NOT change function signatures, return types, or behavior.
-- Date: 2026-10-31

-- ─── 1. Harden protect_task_fields() ──────────────────────────────────────
-- Adds set search_path = public to the existing trigger function.
-- Preserves all existing eligibility checks and assignment protections.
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

  -- Tasker assignment protection (existing behavior)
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
$$ language plpgsql security definer set search_path = public;

-- ─── 2. Harden prevent_self_approval() ────────────────────────────────────
-- Adds set search_path = public to the existing trigger function.
-- Preserves existing self-approval prevention.
create or replace function public.prevent_self_approval()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.approved is distinct from old.approved and auth.uid() = new.user_id then
    raise exception 'Users may not change their own approval status';
  end if;
  return new;
end;
$$;

-- ─── 3. Harden get_tasker_pending_tasks() ─────────────────────────────────
-- Already has set search_path = public; re-declare to ensure consistency.
-- Preserves all existing eligibility checks and privacy filtering.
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

-- ─── 4. Harden accept_task() ──────────────────────────────────────────────
-- Already has set search_path = public; re-declare to ensure consistency.
-- Preserves all existing eligibility checks and atomic acceptance logic.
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

-- ─── 5. Reload schema cache ──────────────────────────────────────────────
notify pgrst, 'reload schema';
