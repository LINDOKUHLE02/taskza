import pathlib  
p='supabase/migrations/20260101_customer_tasks.sql'  
s=pathlib.Path(p).read_text()  
s=s.replace(\"begin  \n  if new.customer_id\", \"begin  \n  if current_user = 'service_role' then new.updated_at = timezone('utc', now()); return new; end if;  \n  if new.customer_id\")  
s += chr(10)+\"revoke update (customer_id, status, created_at, updated_at) on public.tasks from authenticated;\"+chr(10)+\"grant update (category_id, title, description, pickup_address, destination_address, requested_at, details) on public.tasks to authenticated;\"+chr(10)  
pathlib.Path(p).write_text(s)  
