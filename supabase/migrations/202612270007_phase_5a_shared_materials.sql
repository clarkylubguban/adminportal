-- Products require a catalog brand. Shared supplies use the existing neutral entry.
create or replace function trry_api.create_raw_material(p_name text, p_unit text)
returns uuid language plpgsql security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
declare
  shared_id uuid;
begin
  perform private.m2b_require_owner_admin();
  select id into shared_id from public.brands
    where brand_code = 'GENERIC' and status = 'active' and ownership_type = 'internal'
    for share;
  if shared_id is null then
    raise exception 'Shared materials are unavailable. Restore the Generic / Unbranded catalog entry.' using errcode='22023';
  end if;
  return trry_api.create_raw_material(p_name, shared_id, p_unit);
end;
$$;
revoke all on function trry_api.create_raw_material(text,text) from public, anon;
grant execute on function trry_api.create_raw_material(text,text) to authenticated;
notify pgrst, 'reload schema';
