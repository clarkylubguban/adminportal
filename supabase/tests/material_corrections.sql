begin;
do $$
declare
  v uuid;
  loc uuid;
  k text:=gen_random_uuid()::text;
  a jsonb;
  z jsonb;
  d jsonb;
begin
  perform set_config('request.jwt.claim.sub',(select user_id::text from public.admin_users where role='owner' and is_active limit 1),true);
  select id into strict loc from public.inventory_locations where active limit 1;
  v:=trry_api.create_raw_material('QA edit '||k,'m');
  perform trry_api.material_workflow(jsonb_build_object('variant',v,'location',loc,'kind','opening','unit','mm',
    'quantity',100000,'value',3000,'key',k,'reason','QA'));
  perform trry_api.receive_material_stock_total(loc,v,50,1800,p_idempotency_key=>k||'receipt');
  a:=trry_api.material_edit_rows()->(v::text);
  assert (a->>'price')::numeric=36 and (a->>'average')::numeric=32;
  d:=jsonb_build_object('variant',v,'location',loc,'quantity',150000,'price',39,'key',gen_random_uuid(),'reason','Invoice correction','token',a->>'token');
  z:=trry_api.correct_material_row(d);
  assert (z->>'average')::numeric=33 and (z->>'value')::numeric=4950;
  assert trry_api.correct_material_row(d)=z;
  assert (select count(*)=2 from public.stock_movements where variant_id=v);
  assert (select total_cost=1800 from public.material_purchase_cost_history where variant_id=v);
  begin
    perform trry_api.correct_material_row(d||jsonb_build_object('key',gen_random_uuid(),'price',42));
    raise exception 'Stale edit accepted';
  exception when others then if sqlerrm not like 'Stock or cost changed%' then raise; end if; end;
  a:=trry_api.material_edit_rows()->(v::text);
  z:=trry_api.correct_material_row(d||jsonb_build_object('quantity',140000,'key',gen_random_uuid(),'token',a->>'token'));
  assert (z->>'average')::numeric=33 and (z->>'value')::numeric=4620;
  assert (select quantity_on_hand=140000 from public.inventory_balances where variant_id=v and location_id=loc);
  assert jsonb_array_length(trry_api.material_correction_history(v))=2;
  assert (select quantity_on_hand_base=140000 and inventory_value=4620 from public.material_cost_balances where variant_id=v);
  perform set_config('request.jwt.claim.sub',(select user_id::text from public.admin_users where role='staff' and is_active limit 1),true);
  begin
    perform trry_api.correct_material_row(d);
    raise exception 'Unauthorized correction accepted';
  exception when insufficient_privilege then null; end;
end $$;
select 'passed' result;
rollback;

-- Repeat after half of the stock was used.
begin;
do $$
declare
  v uuid;
  loc uuid;
  k text:=gen_random_uuid()::text;
  a jsonb;
  z jsonb;
  d jsonb;
begin
  perform set_config('request.jwt.claim.sub',(select user_id::text from public.admin_users where role='owner' and is_active limit 1),true);
  select id into strict loc from public.inventory_locations where active limit 1;
  v:=trry_api.create_raw_material('QA edit '||k,'m');
  perform trry_api.material_workflow(jsonb_build_object('variant',v,'location',loc,'kind','opening','unit','mm',
    'quantity',100000,'value',3000,'key',k,'reason','QA'));
  perform trry_api.receive_material_stock_total(loc,v,50,1800,p_idempotency_key=>k||'receipt');
  update inventory_balances set quantity_on_hand=75000 where variant_id=v and location_id=loc;
  insert into stock_movements(location_id,variant_id,movement_type,quantity_delta,balance_before,balance_after,source_type,reason,actor_user_id,idempotency_key,created_at)
  values(loc,v,'ADJUSTMENT',-75000,150000,75000,'MATERIAL_CONSUME','QA usage',auth.uid(),k||'use',clock_timestamp());
  a:=trry_api.material_edit_rows()->(v::text);
  assert (a->>'price')::numeric=36 and (a->>'average')::numeric=32;
  d:=jsonb_build_object('variant',v,'location',loc,'quantity',75000,'price',39,'key',gen_random_uuid(),'reason','Invoice correction','token',a->>'token');
  z:=trry_api.correct_material_row(d);
  assert (z->>'average')::numeric=33 and (z->>'value')::numeric=2475;
  assert trry_api.correct_material_row(d)=z;
  assert (select count(*)=3 from public.stock_movements where variant_id=v);
  assert (select total_cost=1800 from public.material_purchase_cost_history where variant_id=v);
  begin
    perform trry_api.correct_material_row(d||jsonb_build_object('key',gen_random_uuid(),'price',42));
    raise exception 'Stale edit accepted';
  exception when others then if sqlerrm not like 'Stock or cost changed%' then raise; end if; end;
  a:=trry_api.material_edit_rows()->(v::text);
  z:=trry_api.correct_material_row(d||jsonb_build_object('quantity',70000,'key',gen_random_uuid(),'token',a->>'token'));
  assert (z->>'average')::numeric=33 and (z->>'value')::numeric=2310;
  assert (select quantity_on_hand=70000 from public.inventory_balances where variant_id=v and location_id=loc);
  assert jsonb_array_length(trry_api.material_correction_history(v))=2;
  assert (select quantity_on_hand_base=70000 and inventory_value=2310 from public.material_cost_balances where variant_id=v);
  perform set_config('request.jwt.claim.sub',(select user_id::text from public.admin_users where role='staff' and is_active limit 1),true);
  begin
    perform trry_api.correct_material_row(d);
    raise exception 'Unauthorized correction accepted';
  exception when insufficient_privilege then null; end;
end $$;
select 'passed' result;
rollback;
