-- Staging only. Synthetic register and transactions. Run the entire script in a single transaction.
begin;
do $test$
declare actor uuid; branch uuid; reg uuid; sid uuid; ord uuid; iq text:='QA-'||gen_random_uuid(); body jsonb; snap jsonb; z jsonb; payout uuid:=gen_random_uuid(); pay uuid:=gen_random_uuid(); sale uuid:=gen_random_uuid(); rev uuid:=gen_random_uuid(); cash uuid:=gen_random_uuid(); rejected bool; other uuid; total numeric;
begin
 select user_id,default_branch_id into strict other,branch from public.pos_staff_profiles where role='OWNER' and active;
 actor:=gen_random_uuid();
 insert into auth.users(id) values(actor);
 insert into public.admin_users(user_id,email,role,is_active) values(actor,actor||'@example.invalid','admin',true);
 insert into public.pos_staff_profiles(user_id,display_name,role,active,default_branch_id) values(actor,'QA rollback','ADMIN',true,branch);
 perform set_config('request.jwt.claim.sub',actor::text,true);
 insert into public.registers(branch_id,register_code,name) values(branch,'QA-'||gen_random_uuid(),'QA rollback') returning id into reg;
 insert into private.pos_register_assignments values(actor,reg);
 sid:=(trry_api.open_pos_shift(reg,1000,gen_random_uuid()::text)->>'shiftId')::uuid;
 insert into public.ops_inquiries(id,quote_status,quoted_amount,payment_status,updated_at,status,product)
 values(iq,'approved',1000,'required',now(),'new','QA DTF');
 insert into public.orders(order_reference,source_inquiry_id,quoted_amount,amount_due,updated_at)
 values('TRRY-ORD-'||upper(left(gen_random_uuid()::text,8)),iq,1000,1000,now()) returning id into ord;
 body:=jsonb_build_object('id',ord,'shift',sid,'method','cash','amount',700,'paid',0,'total',1000,'version',now(),'revision',now(),'key',gen_random_uuid());
 perform public.pos_invoice_v1('collect',body);
 perform public.pos_invoice_v1('collect',body);
 if (select count(*) from private.invoice_collections where shift_id=sid)<>1 then raise exception 'duplicate';end if;
 body:=body||jsonb_build_object('amount',300,'paid',700,'method','gcash','reference','925344139166','key',gen_random_uuid());
 perform public.pos_invoice_v1('collect',body);
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 if (snap->>'expected')::numeric<>1700 or (snap->>'gcash')::numeric<>300 then raise exception 'Unexpected snapshot %',snap;end if;
 perform trry_api.record_cash_out(sid,400,'SAFE#QA100',null,null,gen_random_uuid()::text);
 rejected:=false;
 begin perform trry_api.record_cash_out(sid,400,'SAFE#QA100',null,null,gen_random_uuid()::text);
 exception when unique_violation then rejected:=true; end;
 if not rejected then raise exception 'duplicate safe allowed';end if;
 body:='{"op":"receive","ref":"QA100","receipt":"QAREC100","amount":400}';
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=true;end;
 if not rejected then raise exception 'self receipt allowed';end if;
 perform set_config('request.jwt.claim.sub',other::text,true);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body||'{"amount":399}'::jsonb);
 exception when raise_exception then rejected:=true;end;
 if not rejected then raise exception 'wrong amount allowed';end if;
 perform public.pos_register_action_v1('drawer_control',body);
 perform set_config('request.jwt.claim.sub',actor::text,true);
 insert into public.sales(id,sale_reference,branch_id,register_id,shift_id,inventory_location_id,actor_user_id,subtotal,total,status,idempotency_key,completed_at)
 select sale,'QA-'||sale,branch,reg,sid,id,actor,200,200,'COMPLETED',sale::text,now() from public.inventory_locations where branch_id=branch and active limit 1;
 insert into public.payments(id,sale_id,method,amount,cash_tendered,change_amount,received_by_user_id)
 values(pay,sale,'CASH',200,200,0,actor);
 insert into public.cash_movements(shift_id,register_id,movement_reference,movement_type,direction,amount,actor_user_id,sale_id,idempotency_key)
 values(sid,reg,'QA-'||cash,'CASH_SALE','IN',200,actor,sale,cash::text);
 insert into public.payment_reversals(id,sale_id,payment_id,reversal_reference,reversal_type,method,amount,reason,actor_user_id,processed_shift_id,idempotency_key)
 values(rev,sale,pay,'QA-'||rev,'RETURN','CASH',100,'QA',actor,sid,rev::text);
 insert into public.cash_movements(shift_id,register_id,movement_reference,movement_type,direction,amount,actor_user_id,sale_id,idempotency_key,payment_reversal_id,reason)
 values(sid,reg,'QA-'||payout,'CASH_REFUND','OUT',100,actor,null,payout::text,rev,'QA refund');
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 if (snap->>'expected')::numeric<>1400 or (snap->>'pending')::int<>0 then raise exception 'Bad drawer %',snap;end if;
 body:=jsonb_build_object('op','close','p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),
 'p_actual_cash',1380,'wallet',290,'p_denomination_breakdown','[{"denomination":100,"quantity":13},{"denomination":20,"quantity":4}]'::jsonb,'payouts','{}'::jsonb);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Verify each payout';end;
 if not rejected then raise exception 'unverified payout';end if;
 body:=body||jsonb_build_object('payouts',jsonb_build_object(rev,'not_paid'));
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Explain discrepancy';end;
 if not rejected then raise exception 'missing category accepted';end if;
 body:=body||'{"category":"refund","note":"QA cash count and wallet differ"}'::jsonb;
 perform public.pos_register_action_v1('drawer_control',body);
 perform public.pos_register_action_v1('drawer_control',body);
 if not exists(select from private.pos_shift_alerts where shift_id=sid and owner_id=other) or not exists(select from public.shifts where id=sid and variance=-20) then raise exception 'Missing alert or wrong variance';end if;
 perform set_config('request.jwt.claim.sub',other::text,true);
 z:=public.pos_register_action_v1('drawer_control','{"op":"queue"}');
 if not exists(select from jsonb_array_elements(z->'reviews') j where j->>'shift'=snap->>'shift' and (j->>'gcash')::numeric=-10) then raise exception 'Admin queue mismatch';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 sid:=(trry_api.open_pos_shift(reg,100,gen_random_uuid()::text)->>'shiftId')::uuid;
 iq:='QA-'||gen_random_uuid();
 insert into public.ops_inquiries(id,quote_status,quoted_amount,payment_status,updated_at,status,product,payment_history)
 values(iq,'approved',250,'paid',now(),'new','QA Embroidery',jsonb_build_array(jsonb_build_object('id','pay1','source','cash','amount',250,'type','payment_confirmed','status','paid','balanceAfter',0,'confirmedAt',clock_timestamp())));
 body:=jsonb_build_object('op','candidates','p_shift_id',sid);
 z:=public.pos_register_action_v1('drawer_control',body);
 if not exists(select from jsonb_array_elements(z) j where j->>'inquiry'=iq) then raise exception 'No admin candidates';end if;
 body:=body||jsonb_build_object('op','link','inquiry',iq,'event','pay1','amount',250);
 perform public.pos_register_action_v1('drawer_control',body);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Already linked';end;
 if not rejected then raise exception 'duplicate collection';end if;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 if (snap->>'manufacturing')::numeric<>250 then raise exception 'missing linked amount';end if;
 perform trry_api.record_cash_out(sid,100,'SAFE#QA200',null,null,gen_random_uuid()::text);
 body:=jsonb_build_object('op','close','p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),
 'p_actual_cash',300,'wallet',0,'p_denomination_breakdown','[{"denomination":100,"quantity":3}]'::jsonb,'payouts','{}'::jsonb,'category','safe','note','QA awaiting receiver');
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Reload drawer review';end;
 if not rejected then raise exception 'stale review';end if;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 perform public.pos_register_action_v1('drawer_control',body||jsonb_build_object('snapshot',snap));
 if not exists(select from public.shifts where id=sid and variance=50) or (snap->>'pending')::int<>1 then raise exception 'over';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 sid:=(trry_api.open_pos_shift(reg,100,gen_random_uuid()::text)->>'shiftId')::uuid;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 body:=jsonb_build_object('op','close','p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),
 'p_actual_cash',100,'wallet',30,'p_denomination_breakdown','[{"denomination":100,"quantity":1}]'::jsonb,'payouts','{}'::jsonb,'category','gcash','note','QA wallet over');
 perform public.pos_register_action_v1('drawer_control',body);
 if not exists(select from private.pos_shift_alerts where shift_id=sid and owner_id=other) then raise exception 'Wallet-only alert absent';end if;
 sid:=(trry_api.open_pos_shift(reg,100,gen_random_uuid()::text)->>'shiftId')::uuid;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 perform public.pos_register_action_v1('drawer_control',body||jsonb_build_object('p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),'wallet',0,'note',''));
 if exists(select from private.pos_shift_alerts where shift_id=sid) then raise exception 'false alert';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control','{"op":"queue"}');exception when insufficient_privilege then rejected:=true;end;
 if not rejected then raise exception 'unauthorized review';end if;
 end $test$;
rollback;
begin;
do $test$
declare actor uuid; branch uuid; reg uuid; sid uuid; ord uuid; iq text:='QA-'||gen_random_uuid(); body jsonb; snap jsonb; z jsonb; payout uuid:=gen_random_uuid(); pay uuid:=gen_random_uuid(); sale uuid:=gen_random_uuid(); rev uuid:=gen_random_uuid(); cash uuid:=gen_random_uuid(); rejected bool; other uuid; total numeric;
begin
 select user_id,default_branch_id into strict other,branch from public.pos_staff_profiles where role='OWNER' and active;
 actor:=gen_random_uuid();
 insert into auth.users(id) values(actor);
 insert into public.admin_users(user_id,email,role,is_active) values(actor,actor||'@example.invalid','admin',true);
 insert into public.pos_staff_profiles(user_id,display_name,role,active,default_branch_id) values(actor,'QA rollback','ADMIN',true,branch);
 perform set_config('request.jwt.claim.sub',actor::text,true);
 insert into public.registers(branch_id,register_code,name) values(branch,'QA-'||gen_random_uuid(),'QA rollback') returning id into reg;
 insert into private.pos_register_assignments values(actor,reg);
 sid:=(trry_api.open_pos_shift(reg,1000,gen_random_uuid()::text)->>'shiftId')::uuid;
 insert into public.ops_inquiries(id,quote_status,quoted_amount,payment_status,updated_at,status,product)
 values(iq,'approved',1000,'required',now(),'new','QA DTF');
 insert into public.orders(order_reference,source_inquiry_id,quoted_amount,amount_due,updated_at)
 values('TRRY-ORD-'||upper(left(gen_random_uuid()::text,8)),iq,1000,1000,now()) returning id into ord;
 body:=jsonb_build_object('id',ord,'shift',sid,'method','cash','amount',700,'paid',0,'total',1000,'version',now(),'revision',now(),'key',gen_random_uuid());
 perform public.pos_invoice_v1('collect',body);
 perform public.pos_invoice_v1('collect',body);
 if (select count(*) from private.invoice_collections where shift_id=sid)<>1 then raise exception 'duplicate';end if;
 body:=body||jsonb_build_object('amount',300,'paid',700,'method','gcash','reference','925344139166','key',gen_random_uuid());
 perform public.pos_invoice_v1('collect',body);
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 if (snap->>'expected')::numeric<>1700 or (snap->>'gcash')::numeric<>300 then raise exception 'Unexpected snapshot %',snap;end if;
 perform trry_api.record_cash_out(sid,400,'SAFE#QA100',null,null,gen_random_uuid()::text);
 rejected:=false;
 begin perform trry_api.record_cash_out(sid,400,'SAFE#QA100',null,null,gen_random_uuid()::text);
 exception when unique_violation then rejected:=true; end;
 if not rejected then raise exception 'duplicate safe allowed';end if;
 body:='{"op":"receive","ref":"QA100","receipt":"QAREC100","amount":400}';
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=true;end;
 if not rejected then raise exception 'self receipt allowed';end if;
 perform set_config('request.jwt.claim.sub',other::text,true);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body||'{"amount":399}'::jsonb);
 exception when raise_exception then rejected:=true;end;
 if not rejected then raise exception 'wrong amount allowed';end if;
 perform public.pos_register_action_v1('drawer_control',body);
 perform set_config('request.jwt.claim.sub',actor::text,true);
 insert into public.sales(id,sale_reference,branch_id,register_id,shift_id,inventory_location_id,actor_user_id,subtotal,total,status,idempotency_key,completed_at)
 select sale,'QA-'||sale,branch,reg,sid,id,actor,200,200,'COMPLETED',sale::text,now() from public.inventory_locations where branch_id=branch and active limit 1;
 insert into public.payments(id,sale_id,method,amount,cash_tendered,change_amount,received_by_user_id)
 values(pay,sale,'CASH',200,200,0,actor);
 insert into public.cash_movements(shift_id,register_id,movement_reference,movement_type,direction,amount,actor_user_id,sale_id,idempotency_key)
 values(sid,reg,'QA-'||cash,'CASH_SALE','IN',200,actor,sale,cash::text);
 insert into public.payment_reversals(id,sale_id,payment_id,reversal_reference,reversal_type,method,amount,reason,actor_user_id,processed_shift_id,idempotency_key)
 values(rev,sale,pay,'QA-'||rev,'VOID','CASH',200,'QA',actor,sid,rev::text);
 insert into public.cash_movements(shift_id,register_id,movement_reference,movement_type,direction,amount,actor_user_id,sale_id,idempotency_key,payment_reversal_id,reason)
 values(sid,reg,'QA-'||payout,'CASH_REFUND','OUT',200,actor,null,payout::text,rev,'QA refund');
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 if (snap->>'expected')::numeric<>1300 or (snap->>'pending')::int<>0 then raise exception 'Bad drawer %',snap;end if;
 body:=jsonb_build_object('op','close','p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),
 'p_actual_cash',1280,'wallet',290,'p_denomination_breakdown','[{"denomination":100,"quantity":12},{"denomination":20,"quantity":4}]'::jsonb,'payouts','{}'::jsonb);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Verify each payout';end;
 if not rejected then raise exception 'unverified payout';end if;
 body:=body||jsonb_build_object('payouts',jsonb_build_object(rev,'not_paid'));
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Explain discrepancy';end;
 if not rejected then raise exception 'missing category accepted';end if;
 body:=body||'{"category":"refund","note":"QA cash count and wallet differ"}'::jsonb;
 perform public.pos_register_action_v1('drawer_control',body);
 perform public.pos_register_action_v1('drawer_control',body);
 if not exists(select from private.pos_shift_alerts where shift_id=sid and owner_id=other) or not exists(select from public.shifts where id=sid and variance=-20) then raise exception 'Missing alert or wrong variance';end if;
 perform set_config('request.jwt.claim.sub',other::text,true);
 z:=public.pos_register_action_v1('drawer_control','{"op":"queue"}');
 if not exists(select from jsonb_array_elements(z->'reviews') j where j->>'shift'=snap->>'shift' and (j->>'gcash')::numeric=-10) then raise exception 'Admin queue mismatch';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 sid:=(trry_api.open_pos_shift(reg,100,gen_random_uuid()::text)->>'shiftId')::uuid;
 iq:='QA-'||gen_random_uuid();
 insert into public.ops_inquiries(id,quote_status,quoted_amount,payment_status,updated_at,status,product,payment_history)
 values(iq,'approved',250,'paid',now(),'new','QA Embroidery',jsonb_build_array(jsonb_build_object('id','pay1','source','cash','amount',250,'type','payment_confirmed','status','paid','balanceAfter',0,'confirmedAt',clock_timestamp())));
 body:=jsonb_build_object('op','candidates','p_shift_id',sid);
 z:=public.pos_register_action_v1('drawer_control',body);
 if not exists(select from jsonb_array_elements(z) j where j->>'inquiry'=iq) then raise exception 'No admin candidates';end if;
 body:=body||jsonb_build_object('op','link','inquiry',iq,'event','pay1','amount',250);
 perform public.pos_register_action_v1('drawer_control',body);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Already linked';end;
 if not rejected then raise exception 'duplicate collection';end if;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 if (snap->>'manufacturing')::numeric<>250 then raise exception 'missing linked amount';end if;
 perform trry_api.record_cash_out(sid,100,'SAFE#QA200',null,null,gen_random_uuid()::text);
 body:=jsonb_build_object('op','close','p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),
 'p_actual_cash',300,'wallet',0,'p_denomination_breakdown','[{"denomination":100,"quantity":3}]'::jsonb,'payouts','{}'::jsonb,'category','safe','note','QA awaiting receiver');
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control',body);
 exception when raise_exception then rejected:=sqlerrm='Reload drawer review';end;
 if not rejected then raise exception 'stale review';end if;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 perform public.pos_register_action_v1('drawer_control',body||jsonb_build_object('snapshot',snap));
 if not exists(select from public.shifts where id=sid and variance=50) or (snap->>'pending')::int<>1 then raise exception 'over';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 sid:=(trry_api.open_pos_shift(reg,100,gen_random_uuid()::text)->>'shiftId')::uuid;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 body:=jsonb_build_object('op','close','p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),
 'p_actual_cash',100,'wallet',30,'p_denomination_breakdown','[{"denomination":100,"quantity":1}]'::jsonb,'payouts','{}'::jsonb,'category','gcash','note','QA wallet over');
 perform public.pos_register_action_v1('drawer_control',body);
 if not exists(select from private.pos_shift_alerts where shift_id=sid and owner_id=other) then raise exception 'Wallet-only alert absent';end if;
 sid:=(trry_api.open_pos_shift(reg,100,gen_random_uuid()::text)->>'shiftId')::uuid;
 snap:=public.pos_register_action_v1('drawer_control',jsonb_build_object('op','review','p_shift_id',sid));
 perform public.pos_register_action_v1('drawer_control',body||jsonb_build_object('p_shift_id',sid,'snapshot',snap,'p_idempotency_key',gen_random_uuid(),'wallet',0,'note',''));
 if exists(select from private.pos_shift_alerts where shift_id=sid) then raise exception 'false alert';end if;
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 rejected:=false;
 begin perform public.pos_register_action_v1('drawer_control','{"op":"queue"}');exception when insufficient_privilege then rejected:=true;end;
 if not rejected then raise exception 'unauthorized review';end if;
 end $test$;
rollback;
