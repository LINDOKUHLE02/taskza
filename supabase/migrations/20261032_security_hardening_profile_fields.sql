-- Migration: 20261032_security_hardening_profile_fields.sql
-- Date: 2026-10-32
-- Purpose: Prevent ordinary users from self-elevating role, tasker identity,
--          approval flag, or approval status while preserving legitimate
--          tasker profile editing and administrative operations.
--
-- Security model:
--   - Triggers use SECURITY DEFINER with safe search_path = '' (empty)
--   - All object references are fully schema-qualified (public.xxx)
--   - Triggers block changes when auth.uid() matches the row owner
--   - Administrative/service-role operations are NOT blocked
--   - No broad grant revocations
--   - INSERT protection prevents self-approval on new rows
--
-- DEPLOYMENT BLOCKERS:
--   1. profiles.id -> auth.users.id relationship is UNVERIFIED.
--   2. handle_new_user() signup trigger uses auth.users.id as profile key.
--   3. profiles table has no UPDATE RLS policy (confirmed).
--   4. tasker_profiles UPDATE policy allows owner updates (confirmed).

-- 1. Harden prevent_self_approval() - UPDATE protection for approved
create or replace function public.prevent_self_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.approved is distinct from old.approved
     and auth.uid() is not null
     and auth.uid() = new.user_id then
    raise exception 'Users may not change their own approval status';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_self_approval on public.tasker_profiles;
create trigger trg_prevent_self_approval
  before update on public.tasker_profiles
  for each row execute function public.prevent_self_approval();

-- 2. Prevent role self-elevation on profiles - UPDATE protection
create or replace function public.prevent_role_self_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and auth.uid() = new.id then
    raise exception 'Users may not change their own role';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_change on public.profiles;
create trigger trg_prevent_role_self_change
  before update on public.profiles
  for each row execute function public.prevent_role_self_change();

-- 3. Prevent tasker identity self-change - UPDATE protection
create or replace function public.prevent_tasker_identity_self_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is distinct from old.user_id
     and auth.uid() is not null
     and auth.uid() = old.user_id then
    raise exception 'Users may not change their own tasker identity';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_tasker_identity_self_change on public.tasker_profiles;
create trigger trg_prevent_tasker_identity_self_change
  before update on public.tasker_profiles
  for each row execute function public.prevent_tasker_identity_self_change();

-- 4. Prevent approval_status self-change - UPDATE protection
create or replace function public.prevent_approval_status_self_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.approval_status is distinct from old.approval_status
     and auth.uid() is not null
     and auth.uid() = new.user_id then
    raise exception 'Users may not change their own approval status';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_approval_status_self_change on public.tasker_profiles;
create trigger trg_prevent_approval_status_self_change
  before update on public.tasker_profiles
  for each row execute function public.prevent_approval_status_self_change();

-- 5. INSERT protection: prevent self-approval on new tasker profiles
create or replace function public.prevent_self_approval_on_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() = new.user_id then
    new.approved := false;
    if new.approval_status is not null then
      new.approval_status := 'pending';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_self_approval_on_insert on public.tasker_profiles;
create trigger trg_prevent_self_approval_on_insert
  before insert on public.tasker_profiles
  for each row execute function public.prevent_self_approval_on_insert();

-- 6. INSERT protection: prevent role elevation on new profiles
create or replace function public.prevent_role_elevation_on_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() = new.id then
    if new.role is distinct from 'customer' then
      new.role := 'customer';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_elevation_on_insert on public.profiles;
create trigger trg_prevent_role_elevation_on_insert
  before insert on public.profiles
  for each row execute function public.prevent_role_elevation_on_insert();

-- 7. Reload schema cache
notify pgrst, 'reload schema';
