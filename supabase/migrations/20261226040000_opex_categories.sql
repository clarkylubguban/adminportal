create or replace function trry_api.admin_opex_v1(p_month date, p_plan jsonb, p_revision bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  staff public.pos_staff_profiles;
  current_plan private.opex_plans;
  k text;
  item jsonb;
  stats jsonb;
  first_day date := date_trunc('month',now() at time zone 'Asia/Manila')::date;
begin
  if public.is_active_admin_user(array['owner','admin']) is not true or
    (public.get_pos_sales_effective_access()->>'allowed')::boolean is not true then
    raise insufficient_privilege;
  end if;
  staff:=private.m4_require_pos_staff();
  if staff.role not in ('OWNER','ADMIN') then raise insufficient_privilege; end if;
  if p_month is null or extract(day from p_month)<>1 then raise exception 'Invalid month'; end if;
  if p_plan is not null then
    if p_month < first_day or p_month > (first_day+interval '1 month')::date
       or jsonb_typeof(p_plan)<>'object' then raise exception 'Invalid plan'; end if;
    foreach k in array array['days','margin','loan'] loop
      if jsonb_typeof(p_plan->k) is distinct from 'number' or (p_plan->>k)::numeric not between 0 and 99999999
         or round((p_plan->>k)::numeric,2)<>(p_plan->>k)::numeric then raise exception 'Invalid input %',k; end if;
    end loop;
    if (select count(*) from jsonb_object_keys(p_plan))<>4 or (p_plan->>'days')::numeric not between 1 and 31
       or trunc((p_plan->>'days')::numeric)<>(p_plan->>'days')::numeric
       or (p_plan->>'margin')::numeric not between 0.01 and 100 then raise exception 'Invalid assumptions'; end if;
    if jsonb_typeof(p_plan->'categories') is distinct from 'array' then raise exception 'Missing categories'; end if;
    for item in select value from jsonb_array_elements(p_plan->'categories') loop
      if jsonb_typeof(item->'name') is distinct from 'string'
        or length(btrim(item->>'name')) not between 1 and 60
        or (item->>'name') ~ '[[:cntrl:]]'
        or jsonb_typeof(item->'amount') is distinct from 'number'
        or (item->>'amount')::numeric not between 0 and 99999999
        or (item->>'amount')::numeric<>round((item->>'amount')::numeric,2)
        or coalesce(item->>'match','?') not in ('','exp-cat-trans','exp-cat-meal','exp-cat-repair','exp-cat-clean','exp-cat-office')
        or (select count(*) from jsonb_object_keys(item))<>3
      then raise exception 'Invalid category'; end if;
    end loop;
    if exists (select 1 from jsonb_array_elements(p_plan->'categories') x group by lower(btrim(x->>'name')) having count(*)>1)
       or exists (select 1 from jsonb_array_elements(p_plan->'categories') x where x->>'match'<>'' group by x->>'match' having count(*)>1)
    then raise exception 'Duplicate category or POS link'; end if;
    perform pg_advisory_xact_lock(hashtextextended(staff.default_branch_id::text,421));
  end if;
  select * into current_plan from private.opex_plans
    where branch_id=staff.default_branch_id and starts<=p_month order by starts desc,revision desc limit 1;
  if p_plan is not null then
    if p_revision is distinct from coalesce(current_plan.revision,0) then raise exception 'Refresh before saving'; end if;
    insert into private.opex_plans(branch_id,starts,plan,saved_by)
      values(staff.default_branch_id,p_month,p_plan,staff.user_id) returning * into current_plan;
  end if;
  -- Older staging databases may lack POS expenses. Unknown must never look like zero.
  if to_regclass('private.pos_expenses') is not null then
    with entries as (
      select amount,status,detail->>'categoryId' as category,coalesce(detail->>'categoryId' in (
        'exp-cat-trans','exp-cat-meal','exp-cat-repair',
        'exp-cat-clean','exp-cat-office'),false) eligible
      from private.pos_expenses where branch_id=staff.default_branch_id
        and created_at >= (p_month::timestamp at time zone 'Asia/Manila')
        and created_at < ((p_month+interval '1 month') at time zone 'Asia/Manila')
        and status in ('FOR REVIEW','APPROVED')
    )
    select jsonb_build_object(
      'byCategory',coalesce((select jsonb_object_agg(category,spent) from (
        select category,sum(amount) spent from entries where eligible and status='APPROVED' group by category
      ) totals),'{}'::jsonb),
      'approved',coalesce(sum(amount) filter(where status='APPROVED' and eligible),0),
      'excluded',coalesce(sum(amount) filter(where status='APPROVED' and not eligible),0),
      'pending',coalesce(sum(amount) filter(where status='FOR REVIEW'),0)
    ) into stats from entries;
  end if;
  return jsonb_build_object('plan',current_plan.plan,'revision',coalesce(current_plan.revision,0),
    'starts',current_plan.starts,'month',p_month,'stats',stats);
end $$;
