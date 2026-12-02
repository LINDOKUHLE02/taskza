supabase\migrations\20260101_customer_tasks.sql:-- Supabase SQL Migration: real customer tasks (Milestone 1)  
supabase\migrations\20260101_customer_tasks.sql:create table if not exists public.tasks (  
supabase\migrations\20260101_customer_tasks.sql:  id uuid primary key default gen_random_uuid(),  
supabase\migrations\20260101_customer_tasks.sql:  customer_id uuid not null references auth.users(id) on delete cascade,  
supabase\migrations\20260101_customer_tasks.sql:  category_id text not null,  
supabase\migrations\20260101_customer_tasks.sql:  title text not null,  
supabase\migrations\20260101_customer_tasks.sql:  description text,  
supabase\migrations\20260101_customer_tasks.sql:  pickup_address text,  
supabase\migrations\20260101_customer_tasks.sql:  destination_address text,  
supabase\migrations\20260101_customer_tasks.sql:  requested_at timestamptz,  
supabase\migrations\20260101_customer_tasks.sql:  details jsonb not null default '{}'::jsonb,  
supabase\migrations\20260101_customer_tasks.sql:  status text not null default 'pending' check (status in ('pending')),  
supabase\migrations\20260101_customer_tasks.sql:  created_at timestamptz not null default timezone('utc', now()),  
supabase\migrations\20260101_customer_tasks.sql:  updated_at timestamptz not null default timezone('utc', now())  
supabase\migrations\20260101_customer_tasks.sql:);  
supabase\migrations\20260101_customer_tasks.sql:  
supabase\migrations\20260101_customer_tasks.sql:alter table public.tasks enable row level security;  
supabase\migrations\20260101_customer_tasks.sql:  
supabase\migrations\20260101_customer_tasks.sql:create or replace function public.protect_task_fields()  
supabase\migrations\20260101_customer_tasks.sql:returns trigger as $$  
supabase\migrations\20260101_customer_tasks.sql:begin  
supabase\migrations\20260101_customer_tasks.sql:  if new.customer_id is distinct from old.customer_id then raise exception 'customer_id cannot be changed'; end if;  
supabase\migrations\20260101_customer_tasks.sql:  if new.status is distinct from old.status then raise exception 'status cannot be changed by customer'; end if;  
supabase\migrations\20260101_customer_tasks.sql:  if new.created_at is distinct from old.created_at then raise exception 'created_at cannot be changed'; end if;  
supabase\migrations\20260101_customer_tasks.sql:  new.updated_at = timezone('utc', now());  
supabase\migrations\20260101_customer_tasks.sql:  return new;  
supabase\migrations\20260101_customer_tasks.sql:end;  
supabase\migrations\20260101_customer_tasks.sql:$$ language plpgsql;  
supabase\migrations\20260101_customer_tasks.sql:  
supabase\migrations\20260101_customer_tasks.sql:drop trigger if exists protect_task_fields_trigger on public.tasks;  
supabase\migrations\20260101_customer_tasks.sql:create trigger protect_task_fields_trigger before update on public.tasks for each row execute procedure public.protect_task_fields();  
supabase\migrations\20260101_customer_tasks.sql:  
supabase\migrations\20260101_customer_tasks.sql:create policy "Customers can insert own tasks" on public.tasks for insert to authenticated with check (customer_id = auth.uid());  
supabase\migrations\20260101_customer_tasks.sql:create policy "Customers can read own tasks" on public.tasks for select to authenticated using (customer_id = auth.uid());  
supabase\migrations\20260101_customer_tasks.sql:create policy "Customers can update own pending tasks" on public.tasks for update to authenticated using (customer_id = auth.uid() and status = 'pending') with check (customer_id = auth.uid() and status = 'pending');  
supabase\migrations\20260101_customer_tasks.sql:  
supabase\migrations\20260101_customer_tasks.sql:create index if not exists idx_tasks_customer_id on public.tasks (customer_id);  
supabase\migrations\20260101_customer_tasks.sql:create index if not exists idx_tasks_category_id on public.tasks (category_id);  
supabase\migrations\20260101_customer_tasks.sql:create index if not exists idx_tasks_status on public.tasks (status);  
