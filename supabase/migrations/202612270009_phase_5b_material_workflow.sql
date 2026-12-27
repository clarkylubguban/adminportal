-- No sample materials, orders or balances are seeded.
create table private.material_recipes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  output_unit text not null check (length(trim(output_unit)) between 1 and 24),
  lines jsonb not null,
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create unique index material_recipe_names on private.material_recipes(lower(name));
create table private.material_jobs (
  inquiry_id text primary key references public.ops_inquiries(id),
  order_id uuid unique not null references public.orders(id),
  recipe_id uuid not null references private.material_recipes(id),
  location_id uuid not null references public.inventory_locations(id),
  output_quantity numeric not null check (output_quantity > 0 and output_quantity < 'Infinity'),
  assigned_by uuid not null,
  assigned_at timestamptz not null default now(),
  posted_at timestamptz,
  material_cost numeric(18,6)
);
create table private.material_changes (
  movement_id uuid primary key references public.stock_movements(id),
  variant_id uuid not null references public.product_variants(id),
  kind text not null check(kind in ('opening','consume','count','bom')),
  unit text not null,
  input jsonb not null,
  value_change numeric(18,6) not null,
  request_key text unique not null,
  created_at timestamptz not null default now()
);
create index material_changes_variant on private.material_changes(variant_id,created_at desc);
revoke all on private.material_recipes, private.material_jobs, private.material_changes from public,anon,authenticated;

create function private.apply_material_change(d jsonb, actor uuid)
returns numeric language plpgsql security definer set search_path=pg_catalog,public,private,pg_temp as $$
declare
  v uuid := (d->>'variant')::uuid;
  loc uuid := (d->>'location')::uuid;
  kind text := d->>'kind';
  k text := d->>'key';
  qty numeric := (d->>'quantity')::numeric;
  val numeric := (d->>'value')::numeric;
  u public.material_unit_configs;
  b public.inventory_balances;
  c public.material_cost_balances;
  prev private.material_changes;
  delta integer;
  mid uuid;
  diff numeric;
  label text;
begin
  if actor is null or coalesce(length(k),0)<16 or kind is null or kind not in ('opening','consume','count','bom')
    or nullif(trim(d->>'reason'),'') is null then raise exception 'A movement type, reference key and reason are required.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(k,26052027));
  select * into prev from private.material_changes where request_key=k;
  if found then
    if prev.input<>d then raise exception 'This movement has already been recorded with other details.'; end if;
    return prev.value_change;
  end if;
  select p.name into label from public.products p join public.product_variants pv on p.id=pv.product_id
    where pv.id=v and p.product_type='MATERIAL_SUPPLY' and p.active and pv.active and p.archived_at is null
    and pv.archived_at is null and p.purchasable and p.readiness_status='READY_FOR_USE' for share of p,pv;
  if not found or not exists(select from public.inventory_locations l join public.branches br on br.id=l.branch_id where l.id=loc and l.active and br.active)
    then raise exception 'Choose a ready material and active location.'; end if;
  select * into strict u from public.material_unit_configs where variant_id=v for share;
  if u.base_unit is distinct from d->>'unit' then raise exception 'Material unit changed. Refresh first.'; end if;
  if qty is null or qty<>trunc(qty) or qty>2147483647 or qty<0 or (qty=0 and kind<>'count') then
    raise exception 'Enter whole base units for %.',label; end if;
  insert into public.inventory_balances(location_id,variant_id,quantity_on_hand) values(loc,v,0) on conflict do nothing;
  select * into strict b from public.inventory_balances where location_id=loc and variant_id=v for update;
  insert into public.material_cost_balances(variant_id,quantity_on_hand_base,inventory_value,average_cost_per_base_unit,cost_status)
    values(v,0,0,0,'CURRENT') on conflict do nothing;
  select * into strict c from public.material_cost_balances where variant_id=v for update;
  if c.cost_status<>'CURRENT' or c.quantity_on_hand_base<>(select sum(quantity_on_hand) from public.inventory_balances where variant_id=v)
    then raise exception 'Reconcile inventory for % first.',label; end if;
  if kind='opening' then
    if b.quantity_on_hand<>0 or exists(select from public.stock_movements where location_id=loc and variant_id=v)
      then raise exception 'Opening balance is only available before the first movement here.'; end if;
    if val is null or val<0 or val>=1e12 or val<>round(val,6) then raise exception 'Enter the remaining stock value.'; end if;
    delta:=qty;
  elsif kind='count' then
    if b.quantity_on_hand is distinct from (d->>'expected')::integer then raise exception 'Stock changed. Refresh and recount.'; end if;
    delta:=qty-b.quantity_on_hand;
    if delta=0 then raise exception 'Count matches stock. No correction needed.'; end if;
    if delta>0 and c.quantity_on_hand_base=0 then raise exception 'No current cost. Receive valued stock first.'; end if;
  else
    delta:=-qty;
  end if;
  if b.quantity_on_hand+delta<coalesce(b.reserved_quantity,0) then
    raise exception 'Insufficient available stock for % (% % available).',label,b.quantity_on_hand-coalesce(b.reserved_quantity,0),u.base_unit;
  end if;
  update public.inventory_balances set quantity_on_hand=quantity_on_hand+delta,updated_at=now() where id=b.id;
  insert into public.stock_movements(location_id,variant_id,movement_type,quantity_delta,balance_before,balance_after,
    source_type,source_id,reason,actor_user_id,idempotency_key)
    values(loc,v,'ADJUSTMENT',delta,b.quantity_on_hand,b.quantity_on_hand+delta,'MATERIAL_'||upper(kind),
      (d->>'order')::uuid,d->>'reason',actor,k) returning id into mid;
  -- Existing movement trigger allocates the weighted value. Opening stock has its own valuation.
  if kind='opening' then
    update public.material_cost_balances set inventory_value=c.inventory_value+val,
      average_cost_per_base_unit=round((c.inventory_value+val)/quantity_on_hand_base,8),cost_status='CURRENT'
      where variant_id=v;
  end if;
  select inventory_value-c.inventory_value into strict diff from public.material_cost_balances where variant_id=v;
  insert into private.material_changes(movement_id,variant_id,kind,unit,input,value_change,request_key)
    values(mid,v,kind,u.base_unit,d,diff,k);
  return diff;
end $$;
revoke all on function private.apply_material_change(jsonb,uuid) from public,anon,authenticated;
create function trry_api.material_workflow(d jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,pg_temp as $$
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
  elsif action='list' then
    return jsonb_build_object(
      'recipes',coalesce((select jsonb_agg(to_jsonb(t) order by t.name) from private.material_recipes t),'[]'),
      'orders',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'ref',a.order_reference,'qty',a.quantity,
        'stage',i.production_stage,'recipe',j.recipe_id,'amount',j.output_quantity,'location',j.location_id) order by a.created_at desc)
        from public.orders a join public.ops_inquiries i on i.id=a.source_inquiry_id
        left join private.material_jobs j on j.order_id=a.id
        where a.cancelled_at is null and a.status in ('paid','released') and i.production_completed_at is null
          and coalesce(i.production_stage,'queued')<>'completed'),'[]'),
      'posted',coalesce((select jsonb_agg(to_jsonb(z)) from (
        select a.order_reference,rp.name,j.output_quantity,rp.output_unit,j.material_cost,j.posted_at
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
    insert into private.material_jobs(inquiry_id,order_id,recipe_id,location_id,output_quantity,assigned_by)
      values(iq.id,o.id,r.id,loc,factor,actor);
    return 'true';
  end if;
  raise exception 'Unknown material action.';
end $$;
revoke all on function trry_api.material_workflow(jsonb) from public,anon;
grant execute on function trry_api.material_workflow(jsonb) to authenticated;

create function private.post_material_job() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,private,pg_temp as $$
declare
  j private.material_jobs;
  line jsonb;
  cost numeric:=0;
  actor uuid:=coalesce(auth.uid(),new.production_completed_by);
  ref text;
begin
  select * into j from private.material_jobs where inquiry_id=new.id and posted_at is null for update;
  if not found then return new; end if;
  if old.production_stage is distinct from 'ready' or new.qc_completed_at is null or new.production_completed_at is null
    or not exists(select from public.admin_users where user_id=actor and is_active)
    then raise exception 'Finish quality check before completing a BOM order.'; end if;
  select order_reference into strict ref from public.orders where id=j.order_id and source_inquiry_id=new.id and cancelled_at is null and status in ('paid','released','completed');
  for line in select x from private.material_recipes r cross join lateral jsonb_array_elements(r.lines) x
    where r.id=j.recipe_id order by x->>'variant' loop
    cost:=cost-private.apply_material_change(jsonb_build_object('kind','bom','variant',line->>'variant',
      'location',j.location_id,'order',j.order_id,'unit',line->>'unit','quantity',(line->>'quantity')::numeric*j.output_quantity,
      'reason','Production '||coalesce(ref,j.order_id::text),'key','bom:'||j.order_id||':'||(line->>'variant')),actor);
  end loop;
  update private.material_jobs set posted_at=now(),material_cost=cost where order_id=j.order_id;
  return new;
end $$;
revoke all on function private.post_material_job() from public,anon,authenticated;
create trigger post_material_job after update of production_stage on public.ops_inquiries for each row
  when (new.production_stage='completed' and old.production_stage is distinct from new.production_stage)
  execute function private.post_material_job();
notify pgrst,'reload schema';
