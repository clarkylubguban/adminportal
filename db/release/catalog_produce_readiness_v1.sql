create table private.catalog_blank_verifications(
 finished_id uuid primary key references public.product_variants(id),
 blank_id uuid not null references public.product_variants(id),
 location_id uuid not null references public.inventory_locations(id),
 garment text not null check (garment in ('Tee','Boxtee')),
 verified_by uuid not null, verified_at timestamptz not null,
 count_reference text not null check(length(trim(count_reference))>0),
 revoked_at timestamptz, check(finished_id<>blank_id)
);
revoke all on private.catalog_blank_verifications from public,anon,authenticated;
alter table private.catalog_blank_verifications enable row level security;
create function public.catalog_produce_readiness_v1() returns jsonb
language plpgsql stable security definer set search_path='' as $body$
begin
 if not public.is_active_admin_user(array['owner','admin']) then raise exception 'Catalog manager required' using errcode='42501';end if;
 return (with wanted(pid,model) as (values
 ('17efc064-4047-48fd-bb3b-bbcb3a2c86e1'::uuid,'Boxtee'),
 ('db7792f2-3652-4a22-9b1b-bc131fb73c0a'::uuid,'Tee')),
 pieces as (
 select p.id,p.name,p.product_code,w.model,v.id as variant,v.color,v.size,
 (p.readiness_status='READY_FOR_SALE' and p.sellable) as ready,
 case when m.finished_id is null or m.revoked_at is not null or m.verified_at>now()
 or m.garment<>w.model or not exists(select from public.admin_users a where a.user_id=m.verified_by and role in ('owner','admin'))
 or nullif(trim(v.color),'') is null or nullif(trim(v.size),'') is null
 or upper(trim(v.color)) is distinct from upper(trim(b.color)) or upper(trim(v.size)) is distinct from upper(trim(b.size))
 or bp.id is null or bp.id in (select pid from wanted) or bp.product_code='PRD-261207-E7C759' or bp.name='TRRY - 490'
 or bp.product_type is distinct from 'PHYSICAL' or b.active is not true or b.archived_at is not null or bp.active is not true or bp.archived_at is not null
 or l.active is not true or br.active is not true or ib.id is null
 then null else greatest(ib.quantity_on_hand-ib.reserved_quantity,0) end as available
 from wanted w join public.products p on p.id=w.pid and p.active and p.archived_at is null
 join public.product_variants v on v.product_id=p.id and v.active and v.archived_at is null
 left join private.catalog_blank_verifications m on m.finished_id=v.id
 left join public.product_variants b on b.id=m.blank_id
 left join public.products bp on bp.id=b.product_id
 left join public.inventory_locations l on l.id=m.location_id
 left join public.branches br on br.id=l.branch_id
 left join public.inventory_balances ib on ib.variant_id=b.id and ib.location_id=l.id)
 select coalesce(jsonb_agg(to_jsonb(t) order by t.model desc),'[]'::jsonb) from
 (select id,name,product_code,model,ready,jsonb_agg(jsonb_build_object('variant',variant,'color',color,'size',size,'available',available,'reason',case when available is null then 'Unverified' when available=0 then 'No free stock' when ready is not true then 'Draft' else 'Awaiting production integration' end,'can_produce',false) order by color,array_position(array['XS','S','M','L','XL','XXL'],size),variant) variants from pieces group by id,name,product_code,model,ready) t);
end $body$;
revoke all on function public.catalog_produce_readiness_v1() from public,anon,authenticated;
grant execute on function public.catalog_produce_readiness_v1() to authenticated;