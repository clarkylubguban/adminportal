begin;
do $$
declare seed public.sales; line public.sale_lines; sid uuid:=gen_random_uuid(); pid uuid:=gen_random_uuid();
begin
 select s.* into strict seed from public.sales s join public.branches b on b.id=s.branch_id where b.branch_code='MAIN' and s.status='COMPLETED' limit 1;
 select * into strict line from public.sale_lines where sale_id=seed.id limit 1;
 insert into public.sales(id,sale_reference,branch_id,register_id,shift_id,inventory_location_id,actor_user_id,subtotal,discount_total,total,status,idempotency_key,created_at,completed_at)
 values(sid,'QA-'||sid,seed.branch_id,seed.register_id,seed.shift_id,seed.inventory_location_id,seed.actor_user_id,530,30,500,'COMPLETED',sid::text,'2026-12-28 23:59+08','2026-12-28 23:59+08');
 insert into public.sale_lines(sale_id,product_id,product_variant_id,sku_snapshot,product_name_snapshot,unit_price,quantity,line_discount,line_total)
 values(sid,line.product_id,line.product_variant_id,line.sku_snapshot,'QA report',530,1,30,500);
 insert into public.payments(id,sale_id,method,amount,cash_tendered,change_amount,received_by_user_id)
 values(pid,sid,'CASH',500,1000,500,seed.actor_user_id);
 insert into public.payment_reversals(sale_id,payment_id,reversal_reference,reversal_type,method,amount,reason,actor_user_id,processed_shift_id,idempotency_key,created_at)
 values(sid,pid,'QA-'||sid,'RETURN','CASH',110,'Rollback report test',seed.actor_user_id,seed.shift_id,sid::text,'2026-12-29 00:01+08');
end $$;
select set_config('request.jwt.claim.sub',(select p.user_id::text from public.pos_staff_profiles p join public.admin_users a using(user_id) where p.active and a.is_active and lower(a.role::text) in ('owner','admin') and p.role in ('OWNER','ADMIN') limit 1),true);set local role authenticated; select public.pos_front_collections_v1() as front,public.sales_reconciliation_v2('2026-12-28','2026-12-30') result;rollback;
