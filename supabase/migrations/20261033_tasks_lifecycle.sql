-- Migration: 20261033_tasks_lifecycle.sql
-- Date: 2026-11-02
-- Purpose: Expand task lifecycle statuses, add lifecycle timestamps,
--          and implement a secure status-transition trigger.
--
-- Security model:
--   - Status transitions are governed by protect_task_status() trigger.
--   - protect_task_fields() is updated to remove its blanket status block
--     (it now defers status validation to protect_task_status()).
--   - Service-role authorization uses (auth.jwt() ->> 'role') = 'service_role'.
--   - NEVER uses auth.uid() IS NULL as an admin bypass.
--   - All functions use SECURITY DEFINER with SET search_path = ''.
--   - All object references are fully schema-qualified (public.xxx).
--   - Triggers run BEFORE UPDATE on public.tasks.
--
-- Authorized transitions:
--   pending -> accepted:  approved tasker (via accept_task() RPC)
--   accepted -> in_progress: assigned tasker (via start_task() RPC, separate migration)
--   in_progress -> completed: assigned tasker (via complete_task() RPC, separate migration)
--   pending -> cancelled:  task owner / customer (via cancel_task() RPC, separate migration)
--   accepted -> cancelled:  service role only
--   in_progress -> cancelled: service role only
--   completed -> *:        none (terminal)
--   cancelled -> *:        none (terminal)
--
-- Triggers in this migration:
--   protect_task_fields_trigger (BEFORE UPDATE) — updated from 20261030/20261031
--   protect_task_status_trigger (BEFORE UPDATE) — NEW
--
-- NOTE: start_task(), complete_task(), cancel_task() RPCs are NOT created here.
--       They will be added in a separate migration. The trigger below permits
--       the transitions they will perform, gated by auth.uid() identity checks.

-- ─── 1. Expand status CHECK constraint ────────────────────────────────────────
alter table public.tasks
  drop constraint if exists tasks_status_check;

alter table public.tasks
  add constraint tasks_status_check
  check (status in ('pending', 'accepted', 'in_progress', 'completed', 'cancelled'));

-- ─── 2. Add lifecycle timestamp columns ───────────────────────────────────────
alter table public.tasks
  add column if not exists accepted_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists cancelled_at timestamptz;

-- ─── 3. Update protect_task_fields() ──────────────────────────────────────────
-- Remove the blanket status-change block. Status transitions are now handled
-- by protect_task_status() trigger. protect_task_fields() continues to protect:
--   - customer_id (immutable)
--   - created_at (immutable)
--   - tasker_id (assignment protection: prevent reassignment/clearing)
--   - tasker assignment eligibility (approved tasker only)
--
-- search_path = '' with fully qualified references (hardened).
create or replace function public.protect_task_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_service_role boolean;
  v_actor_id uuid;
  v_is_customer boolean;
  v_is_tasker boolean;
  v_is_ambiguous boolean;
begin
  v_is_service_role := (auth.jwt() ->> 'role') = 'service_role';
  v_actor_id := auth.uid();
  v_is_customer := (v_actor_id is not null and v_actor_id = old.customer_id);
  v_is_tasker := (v_actor_id is not null and v_actor_id = old.tasker_id);
  v_is_ambiguous := v_is_customer and v_is_tasker;

  if not v_is_service_role and v_actor_id is null then
    raise exception 'authentication required';
  end if;

  if v_is_ambiguous then
    raise exception 'ambiguous actor identity: cannot be both customer and tasker';
  end if;
    if new.customer_id is distinct from old.customer_id then
      raise exception 'customer_id cannot be changed';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'created_at cannot be changed';
    end if;
  end if;

  -- Tasker assignment protection
  if new.tasker_id is distinct from old.tasker_id then
    -- Service role: may assign, clear, or reassign freely
    if (auth.jwt() ->> 'role') = 'service_role' then
      -- allowed
      null;
    else
      -- Prevent reassignment or clearing of an existing assignment
      if old.tasker_id is not null then
        raise exception 'tasker_id cannot be changed once set';
      end if;

      -- Only the accepting tasker can set tasker_id to themselves
      if new.tasker_id is not null and new.tasker_id is distinct from auth.uid() then
        raise exception 'tasker_id must equal authenticated user';
      end if;

      -- Only approved taskers with role 'tasker' can accept
      if new.tasker_id is not null then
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
    end if;
  end if;

  new.updated_at = now();
  return new;
end;
$$;

-- Recreate trigger (idempotent)
drop trigger if exists protect_task_fields_trigger on public.tasks;
create trigger protect_task_fields_trigger
  before update on public.tasks
  for each row execute function public.protect_task_fields();

-- ─── 4. New status-transition trigger ──────────────────────────────────────────
-- protect_task_status() governs all status changes.
-- It runs AFTER protect_task_fields_trigger (alphabetical order: 'f' < 's').
--
-- Authorization:
--   Service role: (auth.jwt() ->> 'role') = 'service_role' → any transition allowed.
--   Authenticated users: only specific transitions based on identity.
--   Anonymous (auth.uid() IS NULL and not service role): blocked.
create or replace function public.protect_task_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_service_role boolean;
  v_actor_id uuid;
  v_is_customer boolean;
  v_is_tasker boolean;
  v_is_ambiguous boolean;
begin
  v_is_service_role := (auth.jwt() ->> 'role') = 'service_role';
  v_actor_id := auth.uid();
  v_is_customer := (v_actor_id is not null and v_actor_id = old.customer_id);
  v_is_tasker := (v_actor_id is not null and v_actor_id = old.tasker_id);
  v_is_ambiguous := v_is_customer and v_is_tasker;

  if not v_is_service_role and v_actor_id is null then
    raise exception 'authentication required';
  end if;

  if v_is_ambiguous then
    raise exception 'ambiguous actor identity: cannot be both customer and tasker';
  end if;
  -- No status change: nothing to validate
  if new.status is not distinct from old.status then
    -- Protect lifecycle timestamps: users cannot manually set, clear, or rewrite
    if (auth.jwt() ->> 'role') is distinct from 'service_role' then
      if new.accepted_at is distinct from old.accepted_at then
        raise exception 'accepted_at cannot be modified';
      end if;
      if new.completed_at is distinct from old.completed_at then
        raise exception 'completed_at cannot be modified';
      end if;
      if new.cancelled_at is distinct from old.cancelled_at then
        raise exception 'cancelled_at cannot be modified';
      end if;
    end if;

    -- Tasker detail protection (applies even without status change)
    -- Tasker modifying their own assigned task: cannot change customer-provided details
    if auth.uid() is not null and auth.uid() = old.tasker_id then
      if new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.pickup_address is distinct from old.pickup_address
         or new.destination_address is distinct from old.destination_address
         or new.details is distinct from old.details
         or new.category_id is distinct from old.category_id
         or new.requested_at is distinct from old.requested_at
         or new.customer_id is distinct from old.customer_id then
        raise exception 'taskers cannot modify customer-provided task details';
      end if;
    end if;

    -- Accepting tasker (during acceptance): cannot change customer-provided details
    if auth.uid() is not null and new.tasker_id = auth.uid() and old.tasker_id is null then
      if new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.pickup_address is distinct from old.pickup_address
         or new.destination_address is distinct from old.destination_address
         or new.details is distinct from old.details
         or new.category_id is distinct from old.category_id
         or new.requested_at is distinct from old.requested_at
         or new.customer_id is distinct from old.customer_id then
        raise exception 'taskers cannot modify customer-provided task details during acceptance';
      end if;
    end if;

    -- Customer detail protection after acceptance
    if auth.uid() is not null and auth.uid() = old.customer_id then
      if old.status in ('accepted', 'in_progress', 'completed', 'cancelled') then
        if new.title is distinct from old.title
           or new.description is distinct from old.description
           or new.pickup_address is distinct from old.pickup_address
           or new.destination_address is distinct from old.destination_address
           or new.details is distinct from old.details
           or new.category_id is distinct from old.category_id
           or new.requested_at is distinct from old.requested_at then
          raise exception 'customers cannot modify task details after acceptance';
        end if;
      end if;
    end if;

    new.updated_at = now();
    return new;
  end if;

  -- ── Service role: explicit administrative transitions only ──────────────
  if (auth.jwt() ->> 'role') = 'service_role' then
    -- accepted -> cancelled
    if old.status = 'accepted' and new.status = 'cancelled' then
      new.accepted_at = old.accepted_at;
      new.completed_at = old.completed_at;
      new.cancelled_at = now();
      new.updated_at = now();
      return new;
    end if;
    -- in_progress -> cancelled
    if old.status = 'in_progress' and new.status = 'cancelled' then
      new.accepted_at = old.accepted_at;
      new.completed_at = old.completed_at;
      new.cancelled_at = now();
      new.updated_at = now();
      return new;
    end if;
    -- Reject all other service-role transitions
    raise exception 'unauthorized status transition';
  end if;

  -- ── Authenticated users ────────────────────────────────────────────────
  if auth.uid() is not null then

    -- Customer: can only cancel their own pending tasks
    if auth.uid() = old.customer_id then
      if old.status = 'pending' and new.status = 'cancelled' then
        -- Allowed: customer cancels own pending task
        null;
      else
        raise exception 'customers can only cancel pending tasks';
      end if;
    end if;

    -- Tasker: can only transition assigned tasks
    if auth.uid() = old.tasker_id then
      if old.status = 'accepted' and new.status = 'in_progress' then
        -- Allowed: assigned tasker starts work
        null;
      elsif old.status = 'in_progress' and new.status = 'completed' then
        -- Allowed: assigned tasker completes work
        null;
      else
        raise exception 'taskers can only transition accepted->in_progress or in_progress->completed';
      end if;
    end if;

    -- pending -> accepted: the accepting tasker sets themselves as tasker_id
    -- This is validated by protect_task_fields() (tasker_id = auth.uid(), approved tasker).
    -- Here we just allow the specific transition when tasker_id matches.
    if old.status = 'pending' and new.status = 'accepted' then
      if new.tasker_id is not null and new.tasker_id = auth.uid() then
        -- Allowed: pending -> accepted by the accepting tasker
        null;
      else
        raise exception 'only the accepting tasker can set status to accepted';
      end if;
    end if;

    -- Protect lifecycle timestamps: users cannot manually set, clear, or rewrite
    if new.accepted_at is distinct from old.accepted_at
       or new.completed_at is distinct from old.completed_at
       or new.cancelled_at is distinct from old.cancelled_at then
      -- Only allow automatic timestamp setting based on the transition
      if not (
        -- pending -> accepted: set accepted_at
        (old.status = 'pending' and new.status = 'accepted' and new.accepted_at is not null and old.accepted_at is null)
        -- in_progress -> completed: set completed_at
        or (old.status = 'in_progress' and new.status = 'completed' and new.completed_at is not null and old.completed_at is null)
        -- any -> cancelled: set cancelled_at
        or (new.status = 'cancelled' and new.cancelled_at is not null and old.cancelled_at is null)
      ) then
        raise exception 'lifecycle timestamps cannot be manually modified';
      end if;
    end if;

    -- Automatically set lifecycle timestamps based on transition
    if old.status = 'pending' and new.status = 'accepted' then
      new.accepted_at = now();
    end if;
    if old.status = 'in_progress' and new.status = 'completed' then
      new.completed_at = now();
    end if;
    if new.status = 'cancelled' then
      new.cancelled_at = now();
    end if;

    -- Preserve accepted_at on accepted -> in_progress transition
    if old.status = 'accepted' and new.status = 'in_progress' then
      new.accepted_at = old.accepted_at;
    end if;

    -- Block any transition not explicitly allowed above
    if not (
      -- Customer cancels own pending task
      (auth.uid() = old.customer_id and old.status = 'pending' and new.status = 'cancelled')
      -- Tasker starts work on assigned task
      or (auth.uid() = old.tasker_id and old.status = 'accepted' and new.status = 'in_progress')
      -- Tasker completes assigned task
      or (auth.uid() = old.tasker_id and old.status = 'in_progress' and new.status = 'completed')
      -- Tasker accepts pending task (tasker_id must match)
      or (old.status = 'pending' and new.status = 'accepted' and new.tasker_id = auth.uid())
    ) then
      raise exception 'unauthorized status transition';
    end if;

    -- Customers cannot modify task details after acceptance
    if auth.uid() = old.customer_id and old.status in ('accepted', 'in_progress', 'completed', 'cancelled') then
      if new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.pickup_address is distinct from old.pickup_address
         or new.destination_address is distinct from old.destination_address
         or new.details is distinct from old.details
         or new.category_id is distinct from old.category_id
         or new.requested_at is distinct from old.requested_at then
        raise exception 'customers cannot modify task details after acceptance';
      end if;
    end if;

    -- Taskers cannot modify customer-provided task details
    if auth.uid() = old.tasker_id then
      if new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.pickup_address is distinct from old.pickup_address
         or new.destination_address is distinct from old.destination_address
         or new.details is distinct from old.details
         or new.category_id is distinct from old.category_id
         or new.requested_at is distinct from old.requested_at
         or new.customer_id is distinct from old.customer_id then
        raise exception 'taskers cannot modify customer-provided task details';
      end if;
    end if;

    -- Accepting tasker during acceptance: cannot modify customer-provided task details
    if old.status = 'pending' and new.status = 'accepted' and new.tasker_id = auth.uid() then
      if new.title is distinct from old.title
         or new.description is distinct from old.description
         or new.pickup_address is distinct from old.pickup_address
         or new.destination_address is distinct from old.destination_address
         or new.details is distinct from old.details
         or new.category_id is distinct from old.category_id
         or new.requested_at is distinct from old.requested_at
         or new.customer_id is distinct from old.customer_id then
        raise exception 'taskers cannot modify customer-provided task details during acceptance';
      end if;
    end if;

  else
    -- auth.uid() IS NULL and not service role → blocked
    raise exception 'authentication required';
  end if;

  new.updated_at = now();
  return new;
end;
$$;

-- Create trigger (idempotent)
drop trigger if exists protect_task_status_trigger on public.tasks;
create trigger protect_task_status_trigger
  before update on public.tasks
  for each row execute function public.protect_task_status();

-- ─── 5. Reload schema cache ──────────────────────────────────────────────────
notify pgrst, 'reload schema';
