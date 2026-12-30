alter table private.material_jobs
 add column actual_required boolean not null default false,
 add column actual_usage jsonb,
 add column direct_labor_cost numeric(14,2),
 add column other_direct_cost numeric(14,2),
 add column actual_saved_at timestamptz,
 add column actual_saved_by uuid,
 add column posted_breakdown jsonb,
 add column waste_cost numeric,
 add column posted_revenue numeric,
 add column actual_cost numeric,
 add column gross_profit numeric;

create function private.save_material_actual(d jsonb, actor uuid) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,private,pg_temp as $$
declare j private.material_jobs; o public.orders; iq public.ops_inquiries; r private.material_recipes;
line jsonb; expected jsonb; used numeric; waste numeric; labor numeric; extra numeric; clean jsonb:='[]';
begin
 select * into strict o from public.orders where id=(d->>'order')::uuid and cancelled_at is null and status in ('paid','released','ready_to_release');
 select * into strict iq from public.ops_inquiries where id=o.source_inquiry_id for update;
 select * into strict j from private.material_jobs where order_id=o.id for update;
 if j.posted_at is not null or iq.production_completed_at is not null or iq.production_stage='completed' then raise exception 'Actual costing is locked after completion.'; end if;
 if j.recipe_id is distinct from (d->>'recipe')::uuid or coalesce(j.actual_saved_at,j.assigned_at) is distinct from (d->>'revision')::timestamptz then raise exception 'Assignment changed. Refresh before saving.'; end if;
 select * into strict r from private.material_recipes where id=j.recipe_id;
 if jsonb_typeof(d->'lines') is distinct from 'array' or jsonb_array_length(d->'lines')<>jsonb_array_length(r.lines) or jsonb_array_length(d->'lines')<>(select count(distinct x->>'variant') from jsonb_array_elements(d->'lines') x) then raise exception 'Record every BOM material exactly once.'; end if;
 labor:=(d->>'labor')::numeric; extra:=(d->>'other')::numeric;
 if labor is null or extra is null or labor not between 0 and 999999999999.99 or extra not between 0 and 999999999999.99 or round(labor,2)<>labor or round(extra,2)<>extra then raise exception 'Confirm labor and other costs, including zero if none.'; end if;
 for line in select x from jsonb_array_elements(d->'lines') x loop
  select x into expected from jsonb_array_elements(r.lines) x where x->>'variant'=line->>'variant';
  used:=(line->>'used')::numeric; waste:=(line->>'waste')::numeric;
  if expected is null or expected->>'unit' is distinct from line->>'unit' or used is null or waste is null or used not between 0 and 2147483647 or waste not between 0 and 2147483647 or trunc(used)<>used or trunc(waste)<>waste or used+waste>2147483647 then raise exception 'Use whole, nonnegative base units for each BOM material.'; end if;
  if waste>0 and nullif(trim(line->>'reason'),'') is null then raise exception 'Enter a reason for wastage.'; end if;
  clean:=clean||jsonb_build_array(jsonb_build_object('variant',line->>'variant','unit',line->>'unit','used',used,'waste',waste,'reason',left(coalesce(line->>'reason',''),300)));
 end loop;
 update private.material_jobs set actual_usage=clean,direct_labor_cost=labor,other_direct_cost=extra,actual_saved_by=actor,actual_saved_at=clock_timestamp() where order_id=j.order_id;
 return 'true';
end $$;
revoke all on function private.save_material_actual(jsonb,uuid) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION private.post_material_job()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $function$
declare
  j private.material_jobs;
  line jsonb;
  cost numeric:=0;
  actor uuid:=coalesce(auth.uid(),new.production_completed_by);
  ref text; revenue numeric; used numeric; waste numeric; planned numeric; line_cost numeric; line_waste numeric; wasted numeric:=0; actual jsonb; breakdown jsonb:='[]';
begin
  select * into j from private.material_jobs where inquiry_id=new.id and posted_at is null for update;
  if not found then return new; end if;
  if lower(coalesce(old.production_stage,'')) not in ('ready','ready_for_fulfillment') or new.qc_completed_at is null or new.production_completed_at is null
    or not exists(select from public.admin_users where user_id=actor and is_active)
    then raise exception 'Finish quality check before completing a BOM order.'; end if;
  if j.actual_required and j.actual_saved_at is null then raise exception 'Record actual material usage, wastage and direct costs before completing this order.'; end if;
  select order_reference,quoted_amount into strict ref,revenue from public.orders where id=j.order_id and source_inquiry_id=new.id and cancelled_at is null and status in ('paid','released','completed');
  for line in select x from private.material_recipes r cross join lateral jsonb_array_elements(r.lines) x
    where r.id=j.recipe_id order by x->>'variant' loop
    planned:=(line->>'quantity')::numeric*j.output_quantity;
    select x into actual from jsonb_array_elements(coalesce(j.actual_usage,'[]')) x where x->>'variant'=line->>'variant';
    used:=coalesce((actual->>'used')::numeric,planned);
    waste:=coalesce((actual->>'waste')::numeric,0);
    line_cost:=0; line_waste:=0;
    if used+waste>0 then
     line_cost:=-private.apply_material_change(jsonb_build_object('kind','bom','variant',line->>'variant',
      'location',j.location_id,'order',j.order_id,'unit',line->>'unit','quantity',used+waste,
      'reason','Production '||coalesce(ref,j.order_id::text),'key','bom:'||j.order_id||':'||(line->>'variant')),actor);
     line_waste:=round(line_cost*waste/(used+waste),6);
    end if;
    cost:=cost+line_cost; wasted:=wasted+line_waste;
    breakdown:=breakdown||jsonb_build_array(jsonb_build_object('variant',line->>'variant','unit',line->>'unit','planned',planned,'used',used,'waste',waste,'reason',actual->>'reason','cost',line_cost,'wasteCost',line_waste));
  end loop;
  update private.material_jobs set posted_at=now(),material_cost=cost,waste_cost=wasted,posted_breakdown=breakdown,
    posted_revenue=case when j.actual_saved_at is not null then revenue end,
    actual_cost=case when j.actual_saved_at is not null then cost+j.direct_labor_cost+j.other_direct_cost end,
    gross_profit=case when j.actual_saved_at is not null then revenue-cost-j.direct_labor_cost-j.other_direct_cost end where order_id=j.order_id;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION trry_api.material_workflow(d jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'pg_temp'
AS $function$
declare
  action text:=d->>'kind';
  actor uuid:=auth.uid();
  r private.material_recipes;
  o public.orders;
  iq public.ops_inquiries;
  line jsonb;
  factor numeric;
  v uuid;
  loc uuid;
  result jsonb;
begin
  perform private.m2b_require_owner_admin();
  if action in ('opening','consume','count') then
    return jsonb_build_object('valueChange',private.apply_material_change(d,actor));
  elsif action='roll' then
    factor:=(d->>'meters')::numeric*1000;
    if factor is null or factor<1 or factor>2147483647 or trunc(factor)<>factor then raise exception 'Enter meters per roll to the nearest mm.'; end if;
    v:=trry_api.create_raw_material(d->>'name','m');
    update public.material_unit_configs set purchase_unit='roll', units_per_purchase_unit=factor where variant_id=v;
    return to_jsonb(v);
  elsif action='log' then
    select jsonb_agg(jsonb_build_object('date',m.created_at,'kind',x.kind,'reason',m.reason,'location',l.name,
      'delta',m.quantity_delta,'unit',x.unit,'value',x.value_change,'after',m.balance_after) order by m.created_at desc)
      into result from private.material_changes x join public.stock_movements m on x.movement_id=m.id
      join public.inventory_locations l on l.id=m.location_id where x.variant_id=(d->>'variant')::uuid;
    return coalesce(result,'[]');
  elsif action='actual' then
    return private.save_material_actual(d,actor);
  elsif action='list' then
    return jsonb_build_object(
      'recipes',coalesce((select jsonb_agg(to_jsonb(t) order by t.name) from private.material_recipes t),'[]'),
      'orders',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'ref',a.order_reference,'qty',a.quantity,
        'stage',i.production_stage,'recipe',j.recipe_id,'amount',j.output_quantity,'location',j.location_id,'actual_required',j.actual_required,'actual_usage',j.actual_usage,'labor',j.direct_labor_cost,'other',j.other_direct_cost,'actual_saved_at',j.actual_saved_at,'revision',coalesce(j.actual_saved_at,j.assigned_at)) order by a.created_at desc)
        from public.orders a join public.ops_inquiries i on i.id=a.source_inquiry_id
        left join private.material_jobs j on j.order_id=a.id
        where a.cancelled_at is null and a.status in ('paid','released','ready_to_release') and i.production_completed_at is null
          and coalesce(i.production_stage,'queued')<>'completed'),'[]'),
      'posted',coalesce((select jsonb_agg(to_jsonb(z)) from (
        select a.order_reference,rp.name,j.output_quantity,rp.output_unit,j.material_cost,j.posted_at,j.waste_cost,j.posted_revenue,j.direct_labor_cost,j.other_direct_cost,j.actual_cost,j.gross_profit,j.actual_saved_at,j.posted_breakdown
        from private.material_jobs j join public.orders a on a.id=j.order_id join private.material_recipes rp on rp.id=j.recipe_id
        where j.posted_at is not null order by j.posted_at desc limit 50) z),'[]'));
  elsif action='recipe' then
    if jsonb_typeof(d->'lines') is distinct from 'array' or jsonb_array_length(d->'lines') not between 1 and 100
      or jsonb_array_length(d->'lines')<>(select count(distinct (x->>'variant')::uuid) from jsonb_array_elements(d->'lines') x)
      then raise exception 'Add each material only once.'; end if;
    for line in select * from jsonb_array_elements(d->'lines') loop
      factor:=(line->>'quantity')::numeric;
      if factor is null or factor<=0 or factor>2147483647 or round(factor,6)<>factor or not exists(
        select from public.material_unit_configs u join public.product_variants pv on pv.id=u.variant_id
        join public.products p on p.id=pv.product_id where u.variant_id=(line->>'variant')::uuid and u.base_unit=line->>'unit'
        and p.product_type='MATERIAL_SUPPLY' and p.active and pv.active and p.purchasable)
        then raise exception 'Check quantities and material units.'; end if;
    end loop;
    insert into private.material_recipes(name,output_unit,lines,created_by) values(trim(d->>'name'),trim(d->>'output'),d->'lines',actor)
      returning * into r;
    return to_jsonb(r.id);
  elsif action in ('assign','detach') then
    select * into strict o from public.orders where id=(d->>'order')::uuid and cancelled_at is null and status in ('paid','released');
    select * into strict iq from public.ops_inquiries where id=o.source_inquiry_id for update;
    if iq.production_completed_at is not null or iq.production_stage='completed' then raise exception 'Order already completed.'; end if;
    if action='detach' then
      delete from private.material_jobs where order_id=o.id and posted_at is null and recipe_id=(d->>'recipe')::uuid;
      if not found then raise exception 'Assignment changed. Refresh first.'; end if;
      return 'true';
    end if;
    select * into strict r from private.material_recipes where id=(d->>'recipe')::uuid;
    loc:=(d->>'location')::uuid;
    factor:=(d->>'quantity')::numeric;
    if not exists(select from public.inventory_locations where id=loc and active) or factor is null or factor<=0 or factor>2147483647 or round(factor,6)<>factor
      then raise exception 'Choose an active location and positive production quantity.'; end if;
    for line in select * from jsonb_array_elements(r.lines) loop
      if (line->>'quantity')::numeric*factor<>trunc((line->>'quantity')::numeric*factor)
        or (line->>'quantity')::numeric*factor>2147483647
        or not exists(select from public.material_unit_configs where variant_id=(line->>'variant')::uuid and base_unit=line->>'unit')
        then raise exception 'Check the BOM. Each total must be in whole base units.'; end if;
    end loop;
    insert into private.material_jobs(inquiry_id,order_id,recipe_id,location_id,output_quantity,assigned_by,actual_required)
      values(iq.id,o.id,r.id,loc,factor,actor,true);
    return 'true';
  end if;
  raise exception 'Unknown material action.';
end $function$
;
