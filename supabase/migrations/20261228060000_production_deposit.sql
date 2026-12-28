-- A production release is different from handing the finished goods to the customer.
create function public.trry_payment_cleared(i public.ops_inquiries, final_payment boolean)
returns boolean language sql stable set search_path='' as $$
 select coalesce(i.quoted_amount>0 and
   (i.payment_verified_amount is null or i.payment_confirmed_amount is null
    or i.payment_verified_amount=i.payment_confirmed_amount) and
   case when lower(i.payment_status) in ('confirmed','paid','full_payment_confirmed') then
       coalesce(i.payment_verified_amount,i.payment_confirmed_amount)=i.quoted_amount
   when not final_payment and lower(i.payment_status) in ('partially_paid','down_payment_confirmed') then
       coalesce(i.payment_verified_amount,i.payment_confirmed_amount)>=ceil(i.quoted_amount*70)/100
       and coalesce(i.payment_verified_amount,i.payment_confirmed_amount)<i.quoted_amount
   else false end,false)
$$;

-- Modify just the historical predicate. Abort on drift rather than replacing a newer guard.
do $migration$
declare
 f text:=pg_get_functiondef('public.enforce_ops_inquiry_mvp_workflow()'::regprocedure);
 oldgate text:=$s$(coalesce(new.amount_due, 0) > 0 and lower(coalesce(new.payment_status, '')) not in ('confirmed', 'paid'))$s$;
 payment record;
begin
 if strpos(f,oldgate)=0 then raise exception 'Review workflow guard before migration'; end if;
 -- A queued job may start in one click only after the distinct order release.
 if position('if new.production_started_at is not null or new.production_started_by is not null then' in f)=0 then
   raise exception 'Review production start guard before migration';
 end if;
 f:=replace(f,'if new.production_started_at is not null or new.production_started_by is not null then',
   $s$if (new.production_started_at is not null or new.production_started_by is not null)
     and not exists(select from public.orders o where o.source_inquiry_id=new.id and o.status='released') then$s$);
 execute replace(f,oldgate,'not public.trry_payment_cleared(new,false)');
 for payment in select pg_get_functiondef(oid) body from pg_proc where pronamespace='public'::regnamespace
  and proname in ('confirm_inquiry_shop_payment','review_online_payment') loop
  if strpos(payment.body,'round(v_quote_total * 0.5, 2)')=0 then raise exception 'Review payment function before migration';end if;
  execute replace(replace(payment.body,'round(v_quote_total * 0.5, 2)','ceil(v_quote_total * 70) / 100'),'v_quote_total >= 1000','v_quote_total > 0');
 end loop;
end $migration$;

create function private.guard_customer_release() returns trigger language plpgsql set search_path='' as $$
declare i public.ops_inquiries; final boolean;
begin
 if tg_table_name='orders' then
   if new.source_inquiry_id is null or new.status is not distinct from old.status or new.status not in ('released','completed') then return new;end if;
   select * into strict i from public.ops_inquiries where id=new.source_inquiry_id for share;
   if new.quoted_amount is distinct from i.quoted_amount then raise exception 'Quote changed';end if;
   final:=new.status='completed';
 else
   i:=new;
   final:=new.tracking_substatus='completed' and old.tracking_substatus is distinct from new.tracking_substatus;
   if final is not true then return new;end if;
 end if;
 if i.quote_status is distinct from 'approved' or i.status in ('lost','cancelled','canceled')
    or not public.trry_payment_cleared(i,final) then
   raise exception 'Insufficient confirmed payment for release' using errcode='23514';
 end if;
 if final and (i.production_stage is distinct from 'completed' or i.qc_completed_at is null
   or i.production_completed_at is null or nullif(btrim(i.blocked_reason),'') is not null)
 then raise exception 'Production and QC must be complete before handover' using errcode='23514';end if;
 return new;
end $$;
create trigger trry_payment_release before update of status on public.orders
for each row execute function private.guard_customer_release();
create trigger trry_customer_release before update of tracking_substatus on public.ops_inquiries
for each row execute function private.guard_customer_release();

-- Only database administrators assign a different register. A stale assignment fails closed.
create table if not exists private.pos_register_assignments(
 user_id uuid primary key, register_id uuid not null references public.registers(id)
);
alter table private.pos_register_assignments enable row level security;
revoke all on private.pos_register_assignments from public, anon, authenticated;
create or replace function public.pos_assigned_register_v1() returns uuid
language sql stable security definer set search_path='' as $$
 select (select r.id from public.pos_staff_profiles s
 left join private.pos_register_assignments a on a.user_id=s.user_id
 join public.registers r on r.branch_id=s.default_branch_id and r.active
 and case when a.user_id is null then r.register_code='POS-01' else r.id=a.register_id end
 where s.active and s.user_id=auth.uid())
$$;
revoke all on function public.pos_assigned_register_v1() from public,anon;
grant execute on function public.pos_assigned_register_v1() to authenticated;

create or replace function trry_api.invoice_v1(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 staff public.pos_staff_profiles; sh public.shifts; a private.invoice_collections;
 i public.ops_inquiries; o public.orders; paid numeric; total numeric; result jsonb;
begin
 if (public.get_pos_sales_effective_access()->>'allowed')::boolean is not true then raise insufficient_privilege;end if;
 staff:=private.m4_require_pos_staff();
 if not exists(select from public.branches where id=staff.default_branch_id and branch_code='MAIN')
 or not exists(select from public.admin_users where user_id=staff.user_id and is_active and role in ('staff','owner','admin'))
 then raise insufficient_privilege;end if;
 if op='list' then
 select coalesce(jsonb_agg(z order by z.created desc),'[]') into result from (
 select ord.id,ord.order_reference code,ord.customer_name customer,ord.created_at created,
 ord.updated_at version,inq.updated_at revision,ord.status,ord.quoted_amount total,
 inq.tracking_substatus='completed' as picked,
 (inq.production_stage='completed' and inq.qc_completed_at is not null and inq.production_completed_at is not null
 and nullif(trim(inq.blocked_reason),'') is null and lower(ord.fulfillment_method)='pickup') as ready,
 case when inq.payment_status in ('paid','confirmed','full_payment_confirmed') and coalesce(inq.payment_confirmed_amount,inq.payment_verified_amount) is distinct from ord.quoted_amount then null
 when inq.payment_status in ('down_payment_confirmed','partially_paid') and coalesce(inq.payment_confirmed_amount,inq.payment_verified_amount,0)<=0 then null
 when (inq.payment_confirmed_amount is not null and inq.payment_verified_amount is not null and inq.payment_confirmed_amount<>inq.payment_verified_amount) or inq.quoted_amount is distinct from ord.quoted_amount then null
 when inq.payment_status in ('paid','confirmed','full_payment_confirmed','partially_paid','down_payment_confirmed')
 then coalesce(inq.payment_confirmed_amount,inq.payment_verified_amount)
 when inq.payment_status in ('required','pay_at_shop','payment_pending_at_shop') and coalesce(inq.payment_confirmed_amount,0)=0 and coalesce(inq.payment_verified_amount,0)=0 then 0 end paid,
 ord.product service,ord.product_desc item,ord.quantity qty,ord.due_date due,
 inq.size_breakdown sizes,inq.artwork_status artwork,inq.artwork_approved_at approved,
 ord.fulfillment_method fulfillment,
 case when inq.channel='POS' then substring(inq.message from '(?n)^Placement — ([^\n\r]+)') end placement,
 case when inq.channel='POS' then substring(inq.message from '(?n)^Item supplied by — ([^\n\r]+)') end supplied,
 case when inq.channel='POS' then substring(inq.message from '(?n)^Color / fabric — ([^\n\r]+)') end fabric,
 (select jsonb_agg(jsonb_build_object('item',l.product_name,'qty',l.quantity,'price',l.unit_price,'amount',l.line_total,'size',l.size,'color',l.color) order by l.created_at,l.id) from public.order_items l where l.order_id=ord.id) lines,
 (select jsonb_agg(jsonb_build_object('amount',c.amount,'method',c.method,'date',c.recorded_at) order by c.recorded_at) from private.invoice_collections c where c.order_id=ord.id) history
 from public.orders ord join public.ops_inquiries inq on inq.id=ord.source_inquiry_id
 where ord.source_type='INQUIRY' and ord.cancelled_at is null and ord.status not in ('cancelled','expired')
 and inq.status not in ('lost','cancelled','canceled') and inq.quote_status='approved' and ord.quoted_amount>0) z;
 return result;
 end if;
 if op='print' then
 select * into o from public.orders where id=(p->>'id')::uuid and source_type='INQUIRY' and cancelled_at is null
 and status not in ('cancelled','expired') for share;
 if not found or o.updated_at is distinct from (p->>'version')::timestamptz then raise exception 'Order changed';end if;
 select * into i from public.ops_inquiries where id=o.source_inquiry_id and quote_status='approved' for share;
 if not found or i.updated_at is distinct from (p->>'revision')::timestamptz
 or coalesce(p->>'copies','') not in ('customer','production','both') then raise exception 'Revision changed';end if;
 insert into public.audit_logs(actor_user_id,event_type,branch_id,context)
 values(staff.user_id,'POS_PRINT_REQUEST',staff.default_branch_id,jsonb_build_object('order',o.order_reference,'copies',p->>'copies','revision',i.updated_at,'version',o.updated_at));
 return '{"ok":true}'::jsonb;
 end if;
 if op not in ('collect','pickup') or op is null then raise invalid_parameter_value;end if;
 a.token:=(p->>'key')::uuid;a.order_id:=(p->>'id')::uuid;a.actor:=staff.user_id;a.shift_id:=(p->>'shift')::uuid;
 a.method:=p->>'method';a.amount:=(p->>'amount')::numeric;
 a.reference:=nullif(upper(trim(p->>'reference')),'');
 if op='collect' and (a.amount is null or a.method is null or a.token is null or a.amount<=0 or a.amount is distinct from (p->>'amount')::numeric or a.method not in ('cash','gcash') or (a.method='cash' and a.reference is not null)
 or (a.method='gcash' and coalesce(a.reference,'') !~ '^[0-9]{6,32}$')) then raise exception 'Check amount or reference';end if;
 select s.* into sh from public.shifts s join public.registers r on r.id=s.register_id
 where s.id=a.shift_id and r.active and r.id=public.pos_assigned_register_v1() and s.branch_id=staff.default_branch_id
 and r.branch_id=s.branch_id and s.status='OPEN' and s.archived_at is null and s.opened_by_user_id=a.actor
 and (s.opened_at at time zone 'Asia/Manila')::date=(now() at time zone 'Asia/Manila')::date for update of s;
 if not found then raise exception 'Open your own shift first';end if;
 if op='pickup' then
 select * into o from public.orders where id=a.order_id and source_type='INQUIRY' and cancelled_at is null
 and status not in ('cancelled','completed','expired') and lower(fulfillment_method)='pickup' for update;
 if not found or o.updated_at is distinct from (p->>'version')::timestamptz then raise exception 'Order changed'; end if;
 select * into i from public.ops_inquiries where id=o.source_inquiry_id for update;
 if not found or i.updated_at is distinct from (p->>'revision')::timestamptz or i.tracking_substatus='completed'
 or i.quoted_amount is distinct from o.quoted_amount or i.quote_status is distinct from 'approved'
 or i.production_stage is distinct from 'completed' or i.production_completed_at is null or i.qc_completed_at is null
 or nullif(trim(i.blocked_reason),'') is not null or not public.trry_payment_cleared(i,true)
 then raise exception 'Complete production and settle the full balance before pickup';end if;
 update public.ops_inquiries set tracking_substatus='completed',updated_at=clock_timestamp() where id=i.id;
 update public.orders set amount_due=0,status='completed',updated_at=clock_timestamp() where id=o.id;
 insert into public.audit_logs(actor_user_id,event_type,branch_id,register_id,shift_id,context)
 values(a.actor,'POS_ORDER_PICKUP',sh.branch_id,sh.register_id,sh.id,jsonb_build_object('order',o.order_reference,'balance',0));
 return '{"ok":true}'::jsonb;
 end if;
 if exists(select from private.invoice_collections c where c.token=a.token and c.actor=a.actor and c.shift_id=a.shift_id
 and c.order_id=a.order_id and c.amount=a.amount and c.method=a.method and c.reference is not distinct from a.reference)
 then return '{"ok":true}'::jsonb;end if;
 select * into o from public.orders where id=a.order_id and source_type='INQUIRY' and cancelled_at is null
 and status not in ('cancelled','completed','expired') for update;
 if not found or o.updated_at is distinct from (p->>'version')::timestamptz then raise exception 'Order changed';end if;
 select * into i from public.ops_inquiries where id=o.source_inquiry_id and quote_status='approved' for update;
 if not found or i.updated_at is distinct from (p->>'revision')::timestamptz or i.quoted_amount is distinct from o.quoted_amount
 or i.status in ('lost','cancelled','canceled') or i.tracking_substatus='completed' or coalesce(i.payment_status,'') not in ('required','payment_pending_at_shop','pay_at_shop','down_payment_confirmed','partially_paid')
 then raise exception 'Review order in Admin';end if;
 total:=o.quoted_amount;paid:=coalesce(i.payment_confirmed_amount,i.payment_verified_amount,0);
 if (i.payment_status in ('partially_paid','down_payment_confirmed') and i.amount_due is not null and i.amount_due<>total-paid) or (i.payment_confirmed_amount is not null and i.payment_verified_amount is not null and i.payment_confirmed_amount<>i.payment_verified_amount) or total is null or paid<0 or paid is distinct from (p->>'paid')::numeric or total is distinct from (p->>'total')::numeric
 or (paid>0) is distinct from (i.payment_status in ('down_payment_confirmed','partially_paid'))
 or a.amount>total-paid or (a.amount<>total-paid and (paid+a.amount<>ceil(total*70)/100))
 then raise exception 'Review balance before paying';end if;
 if a.method='cash' then
 insert into public.cash_movements(shift_id,register_id,movement_reference,movement_type,direction,amount,actor_user_id,reason,idempotency_key)
 values(sh.id,sh.register_id,private.m3b_next_reference('CASH_MOVEMENT','CSH'),'CASH_IN','IN',a.amount,a.actor,
 'Order payment · '||o.order_reference,'pos-invoice:'||a.token) returning id into a.movement;
 update public.shifts set expected_cash=private.m4_expected_cash_for_shift(sh.id),updated_at=now() where id=sh.id;
 elsif exists(select from public.payments where payment_reference=a.reference) then raise exception 'Reference already used';end if;
 a.cumulative:=paid+a.amount;
 insert into private.invoice_collections(token,order_id,actor,shift_id,amount,method,reference,movement,cumulative)
 values(a.token,o.id,a.actor,sh.id,a.amount,a.method,a.reference,a.movement,a.cumulative);
 update public.ops_inquiries set payment_status=case when a.cumulative=total then 'full_payment_confirmed' else 'down_payment_confirmed' end,
 payment_type=case when a.cumulative=total then 'shop' else 'down_payment' end,payment_method=a.method,
 payment_selected_amount=a.amount,payment_verified_amount=a.cumulative,payment_confirmed_amount=a.cumulative,
 payment_confirmed_by=a.actor,payment_verified_by=a.actor,payment_verified_at=now(),payment_confirmed_at=now(),
 amount_due=total-a.cumulative,updated_at=now() where id=i.id;
 update public.orders set amount_due=total-a.cumulative,updated_at=now(),status=case when status='awaiting_payment' and i.artwork_status='approved' and i.due_date is not null
 and nullif(trim(i.assigned_staff),'') is not null and nullif(trim(i.blocked_reason),'') is null
 and nullif(trim(coalesce(i.product_desc,i.product)),'') is not null and nullif(trim(i.quantity::text),'') is not null
 and a.cumulative>=ceil(total*70)/100 then 'ready_to_release'
 when status='awaiting_payment' and a.cumulative=total then 'paid' else status end where id=o.id;
 insert into public.audit_logs(actor_user_id,event_type,branch_id,register_id,shift_id,cash_movement_id,context)
 values(a.actor,'POS_ORDER_PAYMENT',sh.branch_id,sh.register_id,sh.id,a.movement,
 jsonb_build_object('order',o.order_reference,'amount',a.amount,'method',a.method,'token',a.token,'balance',total-a.cumulative));
 return '{"ok":true}'::jsonb;
end $$;
create or replace function public.pos_invoice_v1(op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$select trry_api.invoice_v1(op,p)$$;
revoke all on function trry_api.invoice_v1(text,jsonb), public.pos_invoice_v1(text,jsonb) from public,anon;
grant execute on function trry_api.invoice_v1(text,jsonb), public.pos_invoice_v1(text,jsonb) to authenticated;
notify pgrst,'reload schema';
