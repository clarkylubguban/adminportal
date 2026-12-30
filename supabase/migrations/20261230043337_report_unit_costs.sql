create table private.report_unit_costs(
 variant_id uuid primary key, label text not null, unit_cost numeric(14,2) not null check(unit_cost>0), confirmed_on date not null
);
alter table private.report_unit_costs enable row level security;
revoke all on private.report_unit_costs from public,anon,authenticated;
create function trry_api.report_unit_costs_v1() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(variant_id,unit_cost),'{}'::jsonb)
 from private.report_unit_costs where public.is_active_admin_user(array['owner','admin']) is true
 and (public.get_pos_sales_effective_access()->>'allowed')::boolean is true
$$;
revoke all on function trry_api.report_unit_costs_v1() from public,anon;
grant execute on function trry_api.report_unit_costs_v1() to authenticated;
create function public.report_unit_costs_v1() returns jsonb language sql stable security invoker set search_path='' as $$
 select trry_api.report_unit_costs_v1()
$$;
revoke all on function public.report_unit_costs_v1() from public,anon;
grant execute on function public.report_unit_costs_v1() to authenticated;
