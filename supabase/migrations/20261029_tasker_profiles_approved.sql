-- Ensure the approved column exists without dropping/recreating the table.
-- Run in Supabase SQL Editor, then refresh PostgREST schema cache.

alter table public.tasker_profiles
  add column if not exists approved boolean not null default false;

-- Prevent users from self-approving: only service role / admin may update approved.
-- (RLS update policy above allows owner updates to working area; restrict approved via trigger)
create or replace function public.prevent_self_approval()
returns trigger language plpgsql security definer as $$
begin
  if new.approved is distinct from old.approved and auth.uid() = new.user_id then
    raise exception 'Users may not change their own approval status';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_self_approval on public.tasker_profiles;
create trigger trg_prevent_self_approval
before update on public.tasker_profiles
for each row execute function public.prevent_self_approval();

notify pgrst, 'reload schema';
