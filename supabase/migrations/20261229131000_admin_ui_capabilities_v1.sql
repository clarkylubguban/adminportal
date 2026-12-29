-- UI hints only. Existing RLS and RPC checks remain authoritative.
create function public.admin_ui_capabilities_v1() returns jsonb
language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object(
  'catalogCreate', coalesce(to_jsonb(u)->>'can_create_catalog_product','false')='true',
  'clientEmployees', to_regclass('public.employees') is not null,
  'clientProducts', to_regclass('public.approved_products') is not null,
  'pos', case when u.role in ('owner','admin') then exists(
    select 1 from public.pos_staff_profiles p where p.user_id=auth.uid() and p.active and p.role in ('OWNER','ADMIN')
  ) and coalesce((public.get_pos_sales_effective_access()->>'allowed')::boolean,false) else false end
 )
 from public.admin_users u where u.user_id=auth.uid() and u.is_active limit 1
$$;
revoke all on function public.admin_ui_capabilities_v1() from public,anon;
grant execute on function public.admin_ui_capabilities_v1() to authenticated;