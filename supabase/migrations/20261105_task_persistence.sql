-- TaskZA task persistence for the browser app
-- This table stores customer-created tasks and tasker lifecycle updates.

create table if not exists public.tasks (
  id text primary key,
  title text not null,
  category_id text not null,
  description text,
  location text,
  pickup_address text,
  destination_address text,
  price numeric not null default 0,
  status text not null default 'searching' check (
    status in (
      'searching',
      'awaiting-acceptance',
      'accepted',
      'declined',
      'renegotiating',
      'on-the-way',
      'in-progress',
      'completed',
      'cancelled'
    )
  ),
  type text not null default 'instant' check (type in ('instant', 'posted')),
  customer_name text not null,
  customer_id uuid not null references auth.users(id) on delete cascade,
  tasker_id uuid references auth.users(id) on delete set null,
  tasker_name text,
  pricing_mode text not null default 'fixed' check (pricing_mode in ('fixed', 'negotiable')),
  latest_offer jsonb,
  customer_decision text check (customer_decision in ('accepted', 'declined', 'renegotiation')),
  notes jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz,
  offered_at timestamptz,
  accepted_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);

alter table public.tasks enable row level security;

create index if not exists idx_tasks_customer_id on public.tasks (customer_id);
create index if not exists idx_tasks_tasker_id on public.tasks (tasker_id);
create index if not exists idx_tasks_status on public.tasks (status);
create index if not exists idx_tasks_created_at on public.tasks (created_at desc);

create policy "Users can view their own tasks"
on public.tasks
for select
using (
  auth.uid() = customer_id
  or auth.uid() = tasker_id
);

create policy "Users can insert their own task"
on public.tasks
for insert
with check (auth.uid() = customer_id);

create policy "Users can update their own task"
on public.tasks
for update
using (
  auth.uid() = customer_id
  or auth.uid() = tasker_id
)
with check (
  auth.uid() = customer_id
  or auth.uid() = tasker_id
);

create or replace function public.touch_task_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_touch_updated_at
before update on public.tasks
for each row
execute function public.touch_task_updated_at();
