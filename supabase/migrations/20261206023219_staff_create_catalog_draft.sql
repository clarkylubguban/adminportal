-- Individual action grant, separate from access to the Master Catalog module.
alter table public.admin_users add column can_create_catalog_product boolean not null default false;

create function public.can_upload_catalog_draft_image(object_name text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select split_part(object_name,'/',1) = (select auth.uid())::text
    and object_name ~ '^[a-f0-9-]+/[a-f0-9-]{36}/[a-zA-Z0-9._-]+$'
    and public.has_active_employee_temporary_access('master_catalog')
    and exists (select 1 from public.admin_users where user_id = (select auth.uid())
      and is_active and role = 'staff' and can_create_catalog_product)
    and not exists (select 1 from public.products where id::text = split_part(object_name,'/',2));
$$;
revoke all on function public.can_upload_catalog_draft_image(text) from public, anon;
grant execute on function public.can_upload_catalog_draft_image(text) to authenticated;

create policy "Catalog creators upload new draft images" on storage.objects
  for insert to authenticated with check (bucket_id = 'catalog-images' and public.can_upload_catalog_draft_image(name));
create policy "Catalog creators clean up unused uploads" on storage.objects
  for delete to authenticated using (bucket_id = 'catalog-images' and owner_id = (select auth.uid())::text
    and public.can_upload_catalog_draft_image(name));

-- Called only by the authenticated portal handler. Actor and image origin are supplied by that handler.
create function public.create_staff_catalog_draft(p_actor uuid, p_id uuid, p_product jsonb,
  p_variants jsonb, p_images jsonb, p_image_base text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  actor_user uuid;
  image record;
begin
  select a.user_id into strict actor_user from public.admin_users a
    join public.employee_temporary_access_grants g on g.employee_id = a.id
    where a.id = p_actor and a.is_active and a.role = 'staff' and a.can_create_catalog_product
      and g.module_code = 'master_catalog' and g.revoked_at is null and now() >= g.starts_at and now() < g.expires_at
    limit 1 for share of a,g;
  if p_id is null then raise exception 'Draft identifier required' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
  if exists (select 1 from public.products where id=p_id and created_by_user_id=actor_user) then
    return p_id;
  end if;
  if coalesce(jsonb_typeof(p_variants),'') <> 'array' or jsonb_array_length(p_variants) < 1
    or coalesce(jsonb_typeof(p_images),'') <> 'array' or jsonb_array_length(p_images) > 6
    or nullif(trim(p_product->>'name'),'') is null or p_product->>'brand_id' is null or p_product->>'category_id' is null
    then raise exception 'Product, brand, category and variants are required' using errcode='22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_variants) v
    group by lower(trim(coalesce(v->>'size',''))),lower(trim(coalesce(v->>'color',''))) having count(*)>1)
    then raise exception 'Duplicate size and color' using errcode='22023'; end if;

  insert into public.products(id,name,brand_id,brand,category_id,description,product_type,eligible_channels,typed_config,
    readiness_status,sellable,purchasable,created_by_user_id,updated_by_user_id)
  values (p_id,trim(p_product->>'name'),(p_product->>'brand_id')::uuid,p_product->>'brand',(p_product->>'category_id')::uuid,
    p_product->>'description',p_product->>'product_type',array(select jsonb_array_elements_text(p_product->'eligible_channels')),
    p_product->'typed_config','DRAFT',false,false,actor_user,actor_user);
  insert into public.product_variants(product_id,size,color,selling_price,unit_cost,variant_type,created_by_user_id,updated_by_user_id)
    select p_id,v.size,v.color,v.selling_price,v.unit_cost,v.variant_type,actor_user,actor_user
    from jsonb_to_recordset(p_variants) as v(size text,color text,selling_price numeric,unit_cost numeric,variant_type text);
  for image in select value as data, ordinality-1 as position from jsonb_array_elements(p_images) with ordinality loop
    if not exists (select 1 from storage.objects o where o.bucket_id='catalog-images' and o.owner_id=actor_user::text
      and o.name=image.data->>'storagePath' and split_part(o.name,'/',1)=actor_user::text
      and split_part(o.name,'/',2)=p_id::text for share)
      then raise exception 'Draft photo upload is missing' using errcode='22023'; end if;
    insert into public.product_images(product_id,storage_path,public_url,alt_text,position,is_primary,created_by_user_id,updated_by_user_id)
      values(p_id,image.data->>'storagePath',p_image_base || (image.data->>'storagePath'),image.data->>'altText',
        image.position,(image.data->>'isPrimary')::boolean,actor_user,actor_user);
  end loop;
  return p_id;
exception when no_data_found then
  raise exception 'Create Product access required' using errcode='42501';
end;
$$;
revoke all on function public.create_staff_catalog_draft(uuid,uuid,jsonb,jsonb,jsonb,text) from public, anon, authenticated;
grant execute on function public.create_staff_catalog_draft(uuid,uuid,jsonb,jsonb,jsonb,text) to service_role;
