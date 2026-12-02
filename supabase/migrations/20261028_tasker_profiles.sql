-- Migration: tasker_profiles table + RLS (apply in Supabase SQL editor)
-- Preserves existing accounts; allows a user to activate Tasker functionality.

create table if not exists public.tasker_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  city text,
  province text,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasker_profiles enable row level security;

-- Users can read their own tasker profile
create policy "tasker_profiles_select_own"
  on public.tasker_profiles for select
  using (auth.uid() = user_id);

-- Users can insert their own tasker profile (activation)
create policy "tasker_profiles_insert_own"
  on public.tasker_profiles for insert
  with check (auth.uid() = user_id);

-- Users can update their own tasker profile (working area)
create policy "tasker_profiles_update_own"
  on public.tasker_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No delete by end users (admin-only via service role)
