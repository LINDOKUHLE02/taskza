-- Supabase SQL Migration for TaskZA Profile Tables
-- This migration creates the profiles and tasker_profiles tables
-- and sets up authentication triggers for automatic profile creation.

-- ─── PROFILES TABLE ─────────────────────────────────────────────────
create table public.profiles (
  user_id uuid references auth.users on delete cascade not null primary key,
  name text not null,
  email text not null,
  account_type text not null check (account_type in ('customer', 'tasker')),
  approved boolean default false,
  city text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()
);

alter table public.profiles enable row level security;

create policy "Users can read own profile" on public.profiles for select using (auth.uid() = user_id);
create policy "Admins can update profiles" on public.profiles for update using (true);
create policy "Allow profile insertion via trigger" on public.profiles for insert with check (true);

-- ─── TASKER PROFILES TABLE ──────────────────────────────────────────
create table public.tasker_profiles (
  user_id uuid references auth.users on delete cascade not null primary key,
  approved boolean default false,
  city text,
  skills text[] default '{}',
  rating numeric default 0,
  hourly_rate numeric,
  verification_status text default 'unverified' check (verification_status in ('verified', 'unverified')),
  created_at timestamp with time zone default timezone('utc'::text, now()),
  updated_at timestamp with time zone default timezone('utc'::text, now()
);

alter table public.tasker_profiles enable row level security;

create policy "Users can read own tasker profile" on public.tasker_profiles for select using (auth.uid() = user_id);
create policy "Admins can update tasker profiles" on public.tasker_profiles for update using (true);
create policy "Allow tasker profile insertion via trigger" on public.tasker_profiles for insert with check (true);

-- ─── AUTH SIGNUP TRIGGER ──────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger as $$
declare
  v_account_type text;
begin
  select coalesce(new.metadata->>'role', 'customer') into v_account_type;
  insert into public.profiles (user_id, name, email, account_type)
    values (new.id, coalesce(new.metadata->>'full_name', new.email), new.email, v_account_type);
  if v_account_type = 'tasker' then
    insert into public.tasker_profiles (user_id, approved, city, skills, verification_status)
      values (new.id, false, null, '{}', 'unverified');
  end if;
  return new;
end $$ language plpgsql security definer;

create trigger on_auth_signup
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─── INDEXES ────────────────────────────────────────────────────────
create index idx_profiles_account_type on public.profiles (account_type);
create index idx_profiles_user_id on public.profiles (user_id);
create index idx_tasker_profiles_user_id on public.tasker_profiles (user_id);
create index idx_tasker_profiles_approved on public.tasker_profiles (approved);
create index idx_profiles_email on public.profiles (email);

-- ─── COMMENTATION ───────────────────────────────────────────────────
comment on table public.profiles is 'Core user profiles table - populated automatically by auth trigger';
comment on table public.tasker_profiles is 'Tasker-specific profile extensions - created when account_type is tasker';
comment on function public.handle_new_user() is 'Automatic profile creation on user signup - determines account_type from signup metadata';
comment on trigger on_auth_signup is 'Fire after insert on auth.users to create user profile automatically';