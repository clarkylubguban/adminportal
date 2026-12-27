-- Corrections are appended separately. Original receipts and completed BOM costs stay intact.
create table private.material_corrections (
  id bigint generated always as identity primary key,
  variant_id uuid not null references public.product_variants(id),
  location_id uuid not null references public.inventory_locations(id),
  receipt_id uuid references public.material_purchase_cost_history(id),
  movement_id uuid references public.stock_movements(id),
  request_key uuid unique not null,
  payload jsonb not null,
  before_state jsonb not null,
  after_state jsonb not null,
  reason text not null check (length(trim(reason)) between 1 and 240),
  actor uuid not null references public.admin_users(user_id),
  changed_at timestamptz not null default clock_timestamp()
);
create index material_corrections_variant on private.material_corrections(variant_id,id desc);
revoke all on private.material_corrections from public,anon,authenticated;

create function trry_api.material_correction_history(p_variant uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,pg_temp as $$
begin
  perform private.m2b_require_owner_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
    'before',e.before_state,'after',e.after_state,'reason',e.reason,'actor',coalesce(nullif(a.display_name,''),e.actor::text),
    'date',e.changed_at,'location',l.name,'receipt',e.receipt_id) order by e.id desc)
    from private.material_corrections e join public.inventory_locations l on l.id=e.location_id
    left join public.admin_users a on a.user_id=e.actor where e.variant_id=p_variant),'[]'::jsonb);
end $$;
revoke all on function trry_api.material_correction_history(uuid) from public,anon;
grant execute on function trry_api.material_correction_history(uuid) to authenticated;
create function private.material_edit_state(v uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private,pg_temp as $$
declare
  c public.material_cost_balances;
  u public.material_unit_configs;
  h public.material_purchase_cost_history;
  adj private.material_corrections;
  factor int;
  unit text;
  loc uuid;
  price numeric;
  total numeric;
  stock numeric;
  retained numeric;
  m record;
begin
  select * into strict c from public.material_cost_balances where variant_id=v;
  select * into strict u from public.material_unit_configs where variant_id=v;
  factor:=case u.base_unit when 'mm' then 1000 when 'g' then 1000 when 'ml' then 1000 else 1 end;
  unit:=case u.base_unit when 'mm' then 'm' when 'g' then 'kg' when 'ml' then 'L' else 'pcs' end;
  select * into h from public.material_purchase_cost_history where variant_id=v order by received_at desc,id desc limit 1;
  select * into adj from private.material_corrections where variant_id=v order by id desc limit 1;
  loc:=coalesce(h.location_id,(select location_id from public.inventory_balances where variant_id=v order by quantity_on_hand desc limit 1));
  if h.id is not null then
    total:=case when adj.receipt_id=h.id then (adj.after_state->>'total')::numeric else h.total_cost end;
    price:=round(total*factor/h.base_quantity,6);
    -- Reverse later movements to determine how much of a price correction
    -- remains in current inventory. Never revalue already consumed units.
    stock:=c.quantity_on_hand_base;
    retained:=1;
    for m in select quantity_delta,source_type from public.stock_movements where variant_id=v
      and created_at>h.received_at order by created_at desc,id desc loop
      if stock=0 then retained:=0; exit; end if;
      if m.source_type='MATERIAL_RECEIPT' then retained:=null; exit; end if;
      if m.source_type is distinct from 'MATERIAL_OPENING' then
        if stock-m.quantity_delta<=0 then retained:=null; exit; end if;
        retained:=retained*stock/(stock-m.quantity_delta);
      end if;
      stock:=stock-m.quantity_delta;
    end loop;
  end if;
  return jsonb_build_object('variant',v,'location',loc,'receipt',h.id,'date',h.received_at,
    'unit',unit,'factor',factor,'price',price,'total',total,'received',h.base_quantity,
    'qty',c.quantity_on_hand_base,'value',c.inventory_value,'retained',round(retained,14),
    'average',case when c.quantity_on_hand_base>0 then round(c.inventory_value*factor/c.quantity_on_hand_base,8) end,
    'revision',coalesce(adj.id,0),'version',c.updated_at,
    'balances',(select jsonb_object_agg(location_id,quantity_on_hand) from public.inventory_balances where variant_id=v));
end $$;
revoke all on function private.material_edit_state(uuid) from public,anon,authenticated;

create function trry_api.material_edit_rows()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private,pg_temp as $$
begin
  perform private.m2b_require_owner_admin();
  return coalesce((select jsonb_object_agg(c.variant_id,s.row_data||jsonb_build_object('token',md5(s.row_data::text)))
    from public.material_cost_balances c join public.material_unit_configs u using(variant_id) cross join lateral (select private.material_edit_state(c.variant_id) as row_data offset 0) s
    where c.cost_status='CURRENT'),'{}'::jsonb);
end $$;
revoke all on function trry_api.material_edit_rows() from public,anon;
grant execute on function trry_api.material_edit_rows() to authenticated;
create function trry_api.correct_material_row(d jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private,pg_temp as $$
declare
  v uuid:=(d->>'variant')::uuid;
  loc uuid:=(d->>'location')::uuid;
  k uuid:=(d->>'key')::uuid;
  prev private.material_corrections;
  b public.inventory_balances;
  c public.material_cost_balances;
  a jsonb;
  z jsonb;
  price numeric:=(d->>'price')::numeric;
  qty numeric:=(d->>'quantity')::numeric;
  reason_text text:=trim(d->>'reason');
  new_qty numeric;
  new_value numeric;
  new_total numeric;
  delta integer;
  mid uuid;
begin
  perform private.m2b_require_owner_admin();
  if k is null or coalesce(length(reason_text),0) not between 1 and 240 then raise exception 'Enter a reason for this correction.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(k::text,5011));
  select * into prev from private.material_corrections where request_key=k;
  if found then
    if prev.payload<>d or prev.actor<>auth.uid() then raise exception 'Correction already saved. Refresh first.'; end if;
    return prev.after_state;
  end if;
  perform 1 from public.products p join public.product_variants pv on pv.product_id=p.id
    where pv.id=v and p.product_type='MATERIAL_SUPPLY' and p.purchasable and p.active and pv.active
    and p.readiness_status='READY_FOR_USE' and p.archived_at is null and pv.archived_at is null for share of p,pv;
  if not found or not exists(select from public.inventory_locations l join public.branches br on br.id=l.branch_id where l.id=loc and l.active and br.active)
    then raise exception 'Choose a ready material and active location.'; end if;
  perform 1 from public.material_unit_configs where variant_id=v for share;
  select * into strict b from public.inventory_balances where variant_id=v and location_id=loc for update;
  select * into strict c from public.material_cost_balances where variant_id=v for update;
  a:=private.material_edit_state(v);
  if c.cost_status<>'CURRENT' or c.quantity_on_hand_base<>(select sum(quantity_on_hand) from public.inventory_balances where variant_id=v)
    or (d->>'token') is distinct from md5(a::text) then raise exception 'Stock or cost changed. Refresh before editing.'; end if;
  if qty is null or qty<coalesce(b.reserved_quantity,0) or qty>2147483647 or qty<>trunc(qty)
    then raise exception 'Use whole base units and keep reserved stock available.'; end if;
  if c.quantity_on_hand_base=0 then raise exception 'Receive valued stock before editing.'; end if;
  delta:=qty-b.quantity_on_hand;
  new_qty:=c.quantity_on_hand_base::numeric+delta;
  if new_qty>2147483647 then raise exception 'Stock limit exceeded.'; end if;
  new_value:=c.inventory_value;
  new_total:=(a->>'total')::numeric;
  if price is distinct from (a->>'price')::numeric then
    if price is null or price<0 or price>=1e12 or price<>round(price,6)
      or new_total is null or coalesce((a->>'retained')::numeric,0)<=0 or loc<>(a->>'location')::uuid then
      raise exception 'Check the latest purchase price and receipt location.'; end if;
    new_total:=round(price*(a->>'received')::numeric/(a->>'factor')::numeric,6);
    new_value:=new_value+(new_total-(a->>'total')::numeric)*(a->>'retained')::numeric;
  elsif delta=0 then raise exception 'No changes to save.'; end if;
  new_value:=round(new_value*new_qty/c.quantity_on_hand_base,6);
  if new_value<0 or new_value>=1e12 or new_total>=1e12 then raise exception 'Check the corrected inventory value.'; end if;
  if delta<>0 then
    update public.inventory_balances set quantity_on_hand=qty,updated_at=now() where id=b.id;
    insert into public.stock_movements(location_id,variant_id,movement_type,quantity_delta,balance_before,balance_after,
      source_type,reason,actor_user_id,idempotency_key)
    values(loc,v,'ADJUSTMENT',delta,b.quantity_on_hand,qty,'MATERIAL_CORRECTION',reason_text,auth.uid(),'correction:'||k)
      returning id into mid;
  end if;
  update public.material_cost_balances set inventory_value=new_value,
    average_cost_per_base_unit=case when new_qty=0 then 0 else round(new_value/new_qty,8) end,updated_at=clock_timestamp()
    where variant_id=v and quantity_on_hand_base=new_qty;
  if not found then raise exception 'Stock synchronization failed.'; end if;
  z:=a||jsonb_build_object('qty',new_qty,'price',price,'total',new_total,'value',new_value,
    'average',case when new_qty>0 then round(new_value*(a->>'factor')::numeric/new_qty,8) end,
    'balances',(a->'balances')||jsonb_build_object(loc::text,qty));
  insert into private.material_corrections(variant_id,location_id,receipt_id,movement_id,request_key,payload,before_state,after_state,reason,actor)
    values(v,loc,(a->>'receipt')::uuid,mid,k,d,a,z,reason_text,auth.uid());
  return z;
end $$;
revoke all on function trry_api.correct_material_row(jsonb) from public,anon;
grant execute on function trry_api.correct_material_row(jsonb) to authenticated;
notify pgrst,'reload schema';
