CREATE OR REPLACE FUNCTION public.save_inquiry_placement_costing_v1(p_ref text, p_actor uuid, p_revision timestamp with time zone, p_amount numeric, p_breakdown text, p_notes text, p_valid_until date, p_costs jsonb, p_checks jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare i public.ops_inquiries; stamp timestamptz; n int; line text; fields text[]; line_cents numeric; total_cents numeric:=0;
begin
  if not exists(select 1 from public.admin_users where user_id=p_actor and is_active and role in ('owner','admin')) then
    raise exception 'Admin costing access required' using errcode='42501';
  end if;
  select * into i from public.ops_inquiries where id=p_ref for update;
  if not found or p_ref not like 'TRY-POS-%' or i.message is null then raise exception 'Walk-in inquiry not found'; end if;
  if i.updated_at is distinct from p_revision or i.quote_published_at is not null or i.quote_sent_at is not null or i.quote_approved_at is not null
     or coalesce(i.quote_status,'') not in ('','draft','pending') or coalesce(i.status,'') not in ('new','contacted','qualified','followup')
     or coalesce(i.production_stage,'queued') <> 'queued' or exists(select 1 from public.orders where source_inquiry_id=p_ref) then
    raise exception 'Quote changed or no longer editable. Refresh before saving.';
  end if;
  if p_breakdown is null or length(p_breakdown)>5000 or p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2)
    or p_valid_until < (now() at time zone 'Asia/Manila')::date then raise exception 'Invalid quote'; end if;
  n:=array_length(string_to_array(p_breakdown,E'\n'),1);
  if n not between 1 and 32 or jsonb_typeof(p_costs) is distinct from 'array' or jsonb_typeof(p_checks) is distinct from 'array'
     or jsonb_array_length(p_costs)<>n or jsonb_array_length(p_checks)<>(case
     when i.product in ('Layout','Digitizing') and split_part(p_breakdown,' | ',1)=i.product
       and split_part(p_breakdown,' | ',2)=split_part(i.quantity,' ',1)||' service'
       and position('TRRY · Walk-in inquiry · For review' in i.message)>0 then 0
     when n>=3 then n-1-greatest(1,(select count(*) from unnest(string_to_array(p_breakdown,E'\n')) l
       where l ~ '^(Layout fee|Digitizing fee|Screen frame fee|Setup fee|Other: [^|]{1,60}) [|] 1 service [|] ')) else -1 end) then raise exception 'Invalid costing or placement checklist'; end if;
  if exists(select 1 from jsonb_array_elements(p_costs) v where jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,7}$')
     or exists(select 1 from jsonb_array_elements(p_checks) v where jsonb_typeof(v)<>'boolean') then raise exception 'Invalid internal costs or checklist'; end if;
  foreach line in array string_to_array(p_breakdown,E'\n') loop
    fields:=regexp_match(line,'^([^|]+)\|[[:space:]]*([0-9]+)[[:space:]]+(pcs?|service)[[:space:]]*\|[[:space:]]*PHP[[:space:]]+([0-9]+(\.[0-9]{1,2})?)[[:space:]]*\|[[:space:]]*PHP[[:space:]]+([0-9]+(\.[0-9]{1,2})?)[[:space:]]*$','i');
    if fields is null or fields[2]::numeric<=0 or fields[2]::numeric*fields[4]::numeric<>fields[6]::numeric then raise exception 'Quote line total mismatch'; end if;
    line_cents:=fields[6]::numeric*100; total_cents:=total_cents+line_cents;
  end loop;
  if total_cents<>p_amount*100 then raise exception 'Quote total mismatch'; end if;
  stamp:=clock_timestamp();
  update public.ops_inquiries set quoted_amount=p_amount,amount_due=p_amount,quote_breakdown=p_breakdown,quote_notes=p_notes,quote_valid_until=p_valid_until,quote_status='pending',quote_published_at=null,updated_at=stamp where id=p_ref returning * into i;
  insert into private.inquiry_placement_costing_v1(inquiry_id,quote_breakdown,spec_message,costs_cents,placement_checks,updated_by,updated_at)
  values(p_ref,p_breakdown,i.message,p_costs,p_checks,p_actor,stamp)
  on conflict(inquiry_id) do update set quote_breakdown=excluded.quote_breakdown,spec_message=excluded.spec_message,costs_cents=excluded.costs_cents,placement_checks=excluded.placement_checks,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
  return jsonb_build_object('inquiry',to_jsonb(i),'costing',jsonb_build_object('costsCents',p_costs,'checks',p_checks,'updatedAt',stamp));
end $function$
;

-- Only explicitly counted, approved variant/location mappings can supply a suggestion.
create table if not exists private.walkin_blank_map (
 variant_id uuid references public.product_variants(id),
 location_id uuid references public.inventory_locations(id),
 model text not null check(model in ('Softext','Premium Cotton','Reductive Cotton','Boxtee','Oversize')),
 primary key(variant_id,location_id)
);
alter table private.walkin_blank_map add column if not exists verified_at timestamptz;
alter table private.walkin_blank_map enable row level security;
revoke all on private.walkin_blank_map from public,anon,authenticated;
create function public.quotation_blank_availability_v1() returns jsonb
language sql stable security definer set search_path='' as $body$
 select coalesce(jsonb_agg(x),'[]'::jsonb) from (
  select m.model, lower(trim(v.color)) color, upper(trim(v.size)) size,
    bool_and(m.verified_at is not null and m.verified_at<=now() and i.quantity_on_hand is not null and i.reserved_quantity is not null and i.reserved_quantity>=0) verified,
    case when bool_and(m.verified_at is not null and m.verified_at<=now() and i.quantity_on_hand is not null and i.reserved_quantity is not null and i.reserved_quantity>=0)
     then sum(greatest(0,i.quantity_on_hand-i.reserved_quantity)) end available
  from private.walkin_blank_map m
  join public.inventory_locations l on l.id=m.location_id and l.active
  join public.branches b on b.id=l.branch_id and b.active
  join public.product_variants v on v.id=m.variant_id and v.active and v.archived_at is null
  join public.products p on p.id=v.product_id and p.active and p.archived_at is null
  left join public.inventory_balances i on i.variant_id=m.variant_id and i.location_id=m.location_id
  where exists(select from public.admin_users a where a.user_id=auth.uid() and a.is_active and a.role in ('owner','admin'))
   and exists(select from public.pos_staff_profiles s where s.user_id=auth.uid() and s.active and s.default_branch_id=l.branch_id)
  group by 1,2,3
 ) x;
$body$;
revoke all on function public.quotation_blank_availability_v1() from public, anon;
grant execute on function public.quotation_blank_availability_v1() to authenticated;
notify pgrst,'reload schema';
