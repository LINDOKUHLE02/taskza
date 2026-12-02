-- Supabase SQL Migration: in-app task message notifications
--
-- No notifications table existed anywhere in the codebase or prior migrations
-- (task_messages was also created directly in the live DB without a migration
-- file). This migration adds the minimal notifications table needed to deliver
-- persistent, reciprocal message notifications between the customer and the
-- assigned tasker. It only creates new objects; it does not alter any existing
-- table, policy, function, or trigger, and it does not weaken RLS.

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  task_id      text not null,
  actor_id     uuid not null references auth.users(id) on delete cascade,
  type         text not null default 'message',
  read         boolean not null default false,
  created_at   timestamptz not null default now(),
  link         text
);

-- Index for the recipient's inbox query (used by Realtime + SELECT).
create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_task_idx
  on public.notifications (task_id);

alter table public.notifications enable row level security;

-- Recipient reads their own notifications only.
create policy if not exists notifications_select_own
  on public.notifications for select
  to authenticated
  using (recipient_id = auth.uid());

-- A participant may create a notification about their own message,
-- addressed to the other participant (actor_id = auth.uid()).
-- The application layer ensures recipient_id <> actor_id and that both
-- parties are participants on the task.
create policy if not exists notifications_insert_own_actor
  on public.notifications for insert
  to authenticated
  with check (actor_id = auth.uid());

-- Recipient may mark their own notifications as read.
create policy if not exists notifications_update_own_read
  on public.notifications for update
  to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- Expose the notifications table to Realtime so the recipient's Task Room
-- receives new message notifications live (alongside task_messages Realtime).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
