create or replace function public.accept_task(p_task_id uuid)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_task public.tasks%rowtype;
  v_price numeric;
  v_rows integer;
begin
  if v_actor is null or not public.is_approved_tasker() then
    raise exception 'not_an_approved_tasker';
  end if;

  select * into v_task from public.tasks where id = p_task_id for update;

  if not found or v_task.status <> 'pending' or v_task.tasker_id is not null then
    return 'unavailable';
  end if;

  if v_task.price_agreed_at is not null then
    raise exception 'Customer pricing confirmation is required';
  end if;

  if v_task.pricing_mode = 'fixed' then
    v_price := v_task.offered_price;
  else
    v_price := v_task.estimated_price;
    if v_price is null or v_price <= 0 then
      raise exception 'This task has no estimated price to accept. Please send an offer instead.';
    end if;
    if v_task.max_budget is not null and v_price > v_task.max_budget then
      raise exception 'The estimated price is above the customer''s maximum budget';
    end if;
  end if;

  if v_price is null or v_price <= 0 then
    raise exception 'Customer pricing confirmation is required';
  end if;

  -- One-time permission slip that protect_task_fields looks for
  insert into private.task_pricing_authorizations
  values (txid_current(), p_task_id, v_actor, 'fixed_accept', null);

  update public.tasks
  set tasker_id = v_actor,
      status = 'accepted',
      agreed_price = v_price,
      price_agreed_at = now()
  where id = p_task_id
    and status = 'pending'
    and tasker_id is null;

  get diagnostics v_rows = row_count;

  delete from private.task_pricing_authorizations
  where transaction_id = txid_current() and task_id = p_task_id;

  if v_rows <> 1 then
    return 'unavailable';
  end if;

  -- Close any other pending offers on this task
  update public.task_offers
  set status = 'closed', responded_at = now()
  where task_id = p_task_id and status = 'pending';

  return 'accepted';
end;
$function$;

revoke all on function public.accept_task(uuid) from public, anon;
grant execute on function public.accept_task(uuid) to authenticated;