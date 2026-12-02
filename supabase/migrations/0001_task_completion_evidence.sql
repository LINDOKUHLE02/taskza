-- ─── Migration: 0001_task_completion_evidence ─────────────────────────────
-- Purpose: Add the task completion evidence table, the
-- task_completion_evidence_exemptions table, the task-completion-evidence
-- storage bucket, RLS policies, and the evidence-aware complete_task RPC.
--
-- Authoritative migration for TaskZA completion evidence (Phase 1).
--
-- Run with psql:
--   psql $DATABASE_URL < supabase/migrations/0001_task_completion_evidence.sql
------------------------------------------------------------------------------------------------

-- 1. task_completion_evidence table
------------------------------------------------------------------------------------------------

create table if not exists public.task_completion_evidence (
  id              uuid primary key default gen_random_uuid(),
  task_id         uuid not null references public.tasks(id) on delete cascade,
  tasker_id       uuid not null references auth.users(id) on delete cascade,
  object_path     text not null,
  original_name   text not null,
  mime_type       text not null,
  file_size_bytes bigint not null,
  created_at      timestamptz not null default now(),
  proof_verified  boolean not null default false
);

create index if not exists idx_task_completion_evidence_task_id
  on public.task_completion_evidence(task_id);

create index if not exists idx_task_completion_evidence_tasker_id
  on public.task_completion_evidence(tasker_id);

-- 2. task_completion_evidence_exemptions table
------------------------------------------------------------------------------------------------

create table if not exists public.task_completion_evidence_exemptions (
  id              uuid primary key default gen_random_uuid(),
  category_id     text not null,
  reason          text not null,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users(id)
);

create unique index if not exists uq_task_completion_evidence_exemptions_category_id
  on public.task_completion_evidence_exemptions(category_id);

-- 3. RLS policies on task_completion_evidence
------------------------------------------------------------------------------------------------

alter table public.task_completion_evidence enable row level security;

create policy "taskers can insert evidence for own task"
  on public.task_completion_evidence for insert
  to authenticated
  with check (
    auth.uid() = tasker_id
    and task_id = (
      select id from public.tasks where id = new.task_id and tasker_id = auth.uid() and status = 'in_progress'
    )
  );

create policy "taskers can update own evidence"

-- 6. RPC: complete_task (evidence-aware)
------------------------------------------------------------------------------------------------

create or replace function public.complete_task(p_task_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tasker_id uuid := auth.uid();
  v_status    text;
  v_category_id text;
  v_needs_evidence boolean;
  v_has_evidence boolean;
  v_task_id   uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;

  select t.id, t.category_id, t.status
  into v_task_id, v_category_id, v_status
  from public.tasks t
  where t.id = p_task_id
    and t.tasker_id = v_tasker_id;

  if not found then
    raise exception 'task not found or not assigned to user';
  end if;

  if v_status <> 'in_progress' then
    raise exception 'task is not in_progress';
  end if;

  select into v_needs_evidence
    not exists (
      select 1 from public.task_completion_evidence_exemptions
      where category_id = v_category_id
    );

  if v_needs_evidence then
    select into v_has_evidence
      exists (
        select 1 from public.task_completion_evidence
        where task_id = p_task_id
          and tasker_id = v_tasker_id
      );

    if not v_has_evidence then
      raise exception 'evidence required: no completion photograph uploaded';
    end if;
  else
    insert into public.task_completion_evidence_exemptions (category_id, reason, created_by)
    select v_category_id, 'Exemption used by tasker', v_tasker_id
    where not exists (
      select 1 from public.task_completion_evidence_exemptions
      where category_id = v_category_id
    );
  end if;

  update public.tasks
  set status = 'completed',
      completed_at = now()
  where id = p_task_id
    and status = 'in_progress';

  if not found then
    raise exception 'task could not be completed';
  end if;

  return 'completed';
end;
$$;

revoke all on function public.complete_task(uuid) from public;
grant execute on function public.complete_task(uuid) to authenticated;

-- 7. Trigger: log_task_status_event — existing trigger; no changes needed.

-- 8. Reload schema cache
------------------------------------------------------------------------------------------------

notify pgrst, 'reload schema';

  on public.task_completion_evidence for update
  to authenticated
  using (
    auth.uid() = tasker_id
    and task_id in (
      select id from public.tasks where tasker_id = auth.uid()
    )
  )
  with check (
    auth.uid() = tasker_id
    and task_id in (
      select id from public.tasks where tasker_id = auth.uid()
    )
  );

create policy "taskers can delete own evidence"
  on public.task_completion_evidence for delete
  to authenticated
  using (
    auth.uid() = tasker_id
    and task_id in (
      select id from public.tasks where tasker_id = auth.uid()
    )
  );

create policy "customers can view evidence for own tasks"
  on public.task_completion_evidence for select
  to authenticated
  using (
    task_id in (
      select id from public.tasks where customer_id = auth.uid() and status = 'completed'
    )
  );

-- 4. RLS policies on task_completion_evidence_exemptions
------------------------------------------------------------------------------------------------

alter table public.task_completion_evidence_exemptions enable row level security;

create policy "admins manage evidence exemptions"
  on public.task_completion_evidence_exemptions for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'service_role'
    )
  );

-- 5. Storage bucket task-completion-evidence (private)
------------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('task-completion-evidence', 'task-completion-evidence', false)
on conflict (id) do nothing;
