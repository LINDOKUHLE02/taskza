-- Migration: add application_data JSONB to tasker_profiles (safe, additive)
alter table public.tasker_profiles add column if not exists application_data jsonb default '{}'::jsonb;
alter table public.tasker_profiles add column if not exists intro text;
alter table public.tasker_profiles add column if not exists languages text[];
notify pgrst, 'reload schema';