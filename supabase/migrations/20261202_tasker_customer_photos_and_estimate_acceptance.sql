create or replace function public.get_task_customer_profiles(p_task_ids uuid[])
returns table (
  task_id uuid,
  customer_name text,
  avatar_path text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.tasker_profiles tp
    join public.profiles p on p.id = tp.user_id
    where tp.user_id = auth.uid()
      and tp.approved is true
      and p.role = 'tasker'
  ) then
    raise exception 'not_an_approved_tasker';
  end if;

  return query
  select t.id, p.full_name, p.avatar_path
  from public.tasks t
  join public.profiles p on p.id = t.customer_id
  where t.id = any(coalesce(p_task_ids, array[]::uuid[]))
    and t.status = 'pending'
    and t.tasker_id is null;
end;
$$;

revoke all on function public.get_task_customer_profiles(uuid[]) from public;
grant execute on function public.get_task_customer_profiles(uuid[]) to authenticated;

create or replace function public.tasker_can_read_customer_avatar(p_customer_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.tasker_profiles tp
      join public.profiles p on p.id = tp.user_id
      where tp.user_id = auth.uid()
        and tp.approved is true
        and p.role = 'tasker'
    )
    and exists (
      select 1
      from public.tasks t
      where t.customer_id::text = p_customer_id
        and (
          (t.status = 'pending' and t.tasker_id is null)
          or t.tasker_id = auth.uid()
        )
    );
$$;

revoke all on function public.tasker_can_read_customer_avatar(text) from public;
grant execute on function public.tasker_can_read_customer_avatar(text) to authenticated;

drop policy if exists "Taskers can read avatars for visible customers" on storage.objects;
create policy "Taskers can read avatars for visible customers"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'profile-photos'
  and public.tasker_can_read_customer_avatar((storage.foldername(name))[1])
);

create or replace function public.accept_task(p_task_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tasker_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if v_tasker_id is null or not exists (
    select 1
    from public.tasker_profiles tp
    join public.profiles p on p.id = tp.user_id
    where tp.user_id = v_tasker_id
      and tp.approved is true
      and p.role = 'tasker'
  ) then
    raise exception 'not_an_approved_tasker';
  end if;

  update public.tasks
  set tasker_id = v_tasker_id,
      status = 'accepted',
      agreed_price = case
        when pricing_mode = 'fixed' then offered_price
        else estimated_price
      end,
      price_agreed_at = timezone('utc', now())
  where id = p_task_id
    and status = 'pending'
    and tasker_id is null
    and case
      when pricing_mode = 'fixed' then offered_price
      else estimated_price
    end > 0
  returning id into v_updated_id;

  if v_updated_id is null then
    return 'unavailable';
  end if;

  update public.task_offers
  set status = 'expired',
      responded_at = timezone('utc', now())
  where task_id = p_task_id
    and status = 'pending';

  return 'accepted';
end;
$$;

revoke all on function public.accept_task(uuid) from public;
grant execute on function public.accept_task(uuid) to authenticated;

notify pgrst, 'reload schema';
