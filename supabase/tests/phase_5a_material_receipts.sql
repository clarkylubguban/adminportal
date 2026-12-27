begin;
do $test$
declare
  a uuid; b uuid; c uuid; p uuid; v uuid; r jsonb;
  k text := gen_random_uuid()::text;
begin
  perform set_config('request.jwt.claim.sub',(select user_id::text from admin_users where is_active and role='owner' limit 1),true);
  select id into strict a from inventory_locations where active limit 1;
  insert into inventory_locations(branch_id,location_code,name) select branch_id,'QA5A','QA materials' from inventory_locations where id=a returning id into b;
  v:=trry_api.create_raw_material('QA-'||k,'kg');
  assert exists(select 1 from product_variants pv join products pr on pr.id=pv.product_id
    join brands br on br.id=pr.brand_id where pv.id=v and br.brand_code='GENERIC');
  r:=trry_api.receive_material_stock(a,v,1.001,100,p_idempotency_key=>k);
  assert (r->>'base_quantity')::int=1001;
  r:=trry_api.receive_material_stock(b,v,0.5,200,p_idempotency_key=>k||'b');
  assert (r->>'quantity_on_hand_base')::int=1501 and (r->>'inventory_value')::numeric=200.10 and (r->>'average_cost_per_base_unit')::numeric=round(200.10/1501,8);
  assert (select quantity_on_hand=500 from inventory_balances where location_id=b and variant_id=v);
  r:=trry_api.receive_material_stock(a,v,1.001,100,p_idempotency_key=>k);
  assert (r->>'idempotent_replay')::boolean;
  assert (select count(*)=2 from material_purchase_cost_history where variant_id=v);
  begin
    perform trry_api.receive_material_stock(a,v,1,100,p_idempotency_key=>k);
    raise exception 'duplicate accepted';
  exception when invalid_parameter_value then null; end;
  begin
    update material_unit_configs set base_unit='ml' where variant_id=v;
    raise exception 'unit change accepted';
  exception when invalid_parameter_value then null; end;
  begin
    update material_purchase_cost_history set total_cost=0 where variant_id=v;
    raise exception 'history update accepted';
  exception when raise_exception then if sqlerrm not like '%immutable%' then raise; end if; end;
  begin
    perform trry_api.receive_material_stock(a,v,1,'NaN',p_idempotency_key=>k||'nan');
    raise exception 'NaN accepted';
  exception when invalid_parameter_value then null; end;
  update inventory_balances set quantity_on_hand=0 where variant_id=v;
  insert into stock_movements(location_id,variant_id,movement_type,quantity_delta,balance_before,balance_after,source_type,reason,actor_user_id,idempotency_key)
    values(a,v,'ADJUSTMENT',-1001,1001,0,'MANUAL','QA',auth.uid(),k||'c'),(b,v,'ADJUSTMENT',-500,500,0,'MANUAL','QA',auth.uid(),k||'d');
  assert (select inventory_value=0 and quantity_on_hand_base=0 from material_cost_balances where variant_id=v);
  r:=trry_api.receive_material_stock_total(a,v,5,1850,p_idempotency_key=>k||'total');
  assert (r->>'quantity_on_hand_base')::int=5000 and (r->>'inventory_value')::numeric=1850;
  assert exists(select from material_purchase_cost_history where variant_id=v and purchase_unit_cost=370 and base_unit_cost=0.37);
  r:=trry_api.receive_material_stock_total(b,v,3,100,p_idempotency_key=>k||'mixed');
  assert (r->>'inventory_value')::numeric=1950 and (r->>'average_cost_per_base_unit')::numeric=0.24375;
  assert exists(select from material_purchase_cost_history where variant_id=v and purchase_unit_cost=33.333333 and total_cost=100);
  r:=trry_api.receive_material_stock_total(b,v,3,100,p_idempotency_key=>k||'mixed');
  assert (r->>'idempotent_replay')::boolean;
  begin
    perform trry_api.receive_material_stock_total(b,v,3,101,p_idempotency_key=>k||'mixed');
    raise exception 'changed total accepted';
  exception when invalid_parameter_value then null; end;
end;
$test$;
select 'passed' as result;
rollback;
