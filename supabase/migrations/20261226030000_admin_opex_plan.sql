-- Budget revisions only. Never generate a cash movement, payroll entry or payment.
create table private.opex_plans (
  revision bigint generated always as identity primary key,
  branch_id uuid not null references public.branches(id),
  starts date not null check(extract(day from starts)=1),
  plan jsonb not null,
  saved_by uuid not null,
  saved_at timestamptz not null default now()
);
create index opex_latest on private.opex_plans(branch_id,starts desc,revision desc);
alter table private.opex_plans enable row level security;
revoke all on private.opex_plans from public, anon, authenticated;

create function trry_api.admin_opex_v1(p_month date, p_plan jsonb, p_revision bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  staff public.pos_staff_profiles;
  current_plan private.opex_plans;
  k text;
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
    foreach k in array array['rent','payroll','power','internet','software','utilities','days','margin'] loop
      if jsonb_typeof(p_plan->k) is distinct from 'number' or (p_plan->>k)::numeric not between 0 and 99999999
         or round((p_plan->>k)::numeric,2)<>(p_plan->>k)::numeric then raise exception 'Invalid input %',k; end if;
    end loop;
    if (select count(*) from jsonb_object_keys(p_plan))<>8 or (p_plan->>'days')::numeric not between 1 and 31
       or trunc((p_plan->>'days')::numeric)<>(p_plan->>'days')::numeric
       or (p_plan->>'margin')::numeric not between 0.01 and 100 then raise exception 'Invalid assumptions'; end if;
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
      select amount,status,coalesce(detail->>'categoryId' in (
        'exp-cat-sup','exp-cat-trans','exp-cat-meal','exp-cat-repair',
        'exp-cat-clean','exp-cat-office','exp-cat-delivery'),false) eligible
      from private.pos_expenses where branch_id=staff.default_branch_id
        and created_at >= (p_month::timestamp at time zone 'Asia/Manila')
        and created_at < ((p_month+interval '1 month') at time zone 'Asia/Manila')
        and status in ('FOR REVIEW','APPROVED')
    )
    select jsonb_build_object(
      'approved',coalesce(sum(amount) filter(where status='APPROVED' and eligible),0),
      'excluded',coalesce(sum(amount) filter(where status='APPROVED' and not eligible),0),
      'pending',coalesce(sum(amount) filter(where status='FOR REVIEW'),0)
    ) into stats from entries;
  end if;
  return jsonb_build_object('plan',current_plan.plan,'revision',coalesce(current_plan.revision,0),
    'starts',current_plan.starts,'month',p_month,'stats',stats);
end $$;
revoke all on function trry_api.admin_opex_v1(date,jsonb,bigint) from public,anon;
grant execute on function trry_api.admin_opex_v1(date,jsonb,bigint) to authenticated;
create function public.admin_opex_v1(p_month date,p_plan jsonb default null,p_revision bigint default null)
returns jsonb language sql security invoker set search_path=''
as $$ select trry_api.admin_opex_v1(p_month,p_plan,p_revision) $$;
revoke all on function public.admin_opex_v1(date,jsonb,bigint) from public,anon;
grant execute on function public.admin_opex_v1(date,jsonb,bigint) to authenticated;
