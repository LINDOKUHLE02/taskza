create or replace function public.get_task_customer_profiles(p_task_ids uuid[])
 returns table(task_id uuid, customer_name text, avatar_path text)
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if auth.uid() is null or not public.is_approved_tasker() then
    raise exception 'not_an_approved_tasker';
  end if;

  return query
  select t.id, public.person_short_name(t.customer_id), p.avatar_path
  from public.tasks t
  join public.profiles p on p.id = t.customer_id
  where t.id = any(coalesce(p_task_ids, array[]::uuid[]))
    and ((t.status = 'pending' and t.tasker_id is null)
         or t.tasker_id = auth.uid());
end;
$function$;

revoke all on function public.get_task_customer_profiles(uuid[]) from public, anon;
grant execute on function public.get_task_customer_profiles(uuid[]) to authenticated;