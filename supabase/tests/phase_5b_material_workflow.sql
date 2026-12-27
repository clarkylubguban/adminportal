begin;
do $$
declare actor uuid; loc uuid; oid uuid; iq text; v uuid; w uuid; recipe uuid; k text:=gen_random_uuid()::text; d jsonb; s jsonb;
begin
  select user_id into strict actor from admin_users where role='owner' and is_active limit 1;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  select id into strict loc from inventory_locations where active limit 1;
  select o.id,i.id into strict oid,iq from orders o join ops_inquiries i on i.id=o.source_inquiry_id where o.status='released'
    and i.production_stage='printing' and i.production_started_at is not null and o.cancelled_at is null and not exists(select from private.material_jobs where order_id=o.id) limit 1;
  v:=(trry_api.material_workflow(jsonb_build_object('kind','roll','name','QA film '||k,'meters',100))#>>'{}')::uuid;
  w:=trry_api.create_raw_material('QA powder '||k,'kg');
  d:=jsonb_build_object('kind','opening','location',loc,'variant',v,'unit','mm','quantity',200000,'value',6000,'key',k,'reason','Opening');
  perform trry_api.material_workflow(d);
  perform trry_api.material_workflow(d);
  assert (select inventory_value=6000 and quantity_on_hand_base=200000 from material_cost_balances where variant_id=v);
  assert not exists(select from material_purchase_cost_history where variant_id=v);
  begin
    perform trry_api.material_workflow(d||jsonb_build_object('key',k||'dup'));
    raise exception 'duplicate accepted';
  exception when others then if sqlerrm not like 'Opening balance%' then raise; end if; end;
  perform trry_api.material_workflow(d||jsonb_build_object('kind','consume','quantity',1000,'key',k||'used'));
  perform trry_api.material_workflow(d||jsonb_build_object('kind','count','quantity',198000,'expected',199000,'key',k||'count'));
  assert (select inventory_value=5940 from material_cost_balances where variant_id=v);
  assert jsonb_array_length(trry_api.material_workflow(jsonb_build_object('kind','log','variant',v)))=3;
  recipe:=(trry_api.material_workflow(jsonb_build_object('kind','recipe','name','QA '||k,'output','m','lines',jsonb_build_array(
    jsonb_build_object('variant',v,'quantity',1000,'unit','mm'),jsonb_build_object('variant',w,'quantity',10,'unit','g'))))#>>'{}')::uuid;
  s:=jsonb_build_object('kind','assign','recipe',recipe,'location',loc,'order',oid,'quantity',2);
  perform trry_api.material_workflow(s);
  perform trry_api.material_workflow(s||'{"kind":"detach"}');
  perform trry_api.material_workflow(s);
  perform trry_api.material_workflow('{"kind":"list"}');
  update ops_inquiries set production_stage='qc',qc_started_at=now(),qc_started_by=actor where id=iq;
  update ops_inquiries set production_stage='ready',qc_completed_by=actor,qc_completed_at=now() where id=iq;
  begin
    update ops_inquiries set production_stage='completed',production_completed_at=now(),production_completed_by=actor where id=iq;
    raise exception 'short stock accepted';
  exception when others then if sqlerrm not like 'Insufficient available stock%' then raise; end if; end;
  assert (select quantity_on_hand_base=198000 from material_cost_balances where variant_id=v);
  perform trry_api.receive_material_stock_total(loc,w,5,1850,p_idempotency_key=>k||'powder');
  perform set_config('request.jwt.claim.sub','',true);
  update ops_inquiries set production_stage='completed',production_completed_at=now(),production_completed_by=actor where id=iq;
  update ops_inquiries set production_stage='completed' where id=iq;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  assert (select material_cost=67.40 and posted_at is not null from private.material_jobs where order_id=oid);
  assert (select quantity_on_hand_base=196000 from material_cost_balances where variant_id=v);
  assert (select quantity_on_hand_base=4980 from material_cost_balances where variant_id=w);
  assert (select count(*)=2 from stock_movements where source_type='MATERIAL_BOM' and source_id=oid);
end $$;
select 'passed' result;
rollback;
