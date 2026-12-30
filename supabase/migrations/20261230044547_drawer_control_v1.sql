-- Staging. Capture evidence separately from sales and inventory.
create table private.drawer_reviews(
 shift_id uuid primary key references public.shifts,
 reviewer uuid not null, reviewed_at timestamptz default now(),
 snapshot jsonb not null, actual_gcash numeric(14,2) not null,
 category text not null, explanation text not null, payouts jsonb not null);
create table private.safe_handoffs(
 movement_id uuid primary key references public.cash_movements,
 shift_id uuid not null references public.shifts, deposit_ref text unique not null,
 sender uuid not null, received_by uuid, received_at timestamptz, receipt text unique,
 check (received_by is distinct from sender));
create table private.drawer_collections(
 inquiry text not null, event text not null, movement_id uuid unique not null references public.cash_movements,
 shift_id uuid not null references public.shifts, primary key(inquiry,event));
alter table private.safe_handoffs enable row level security;
alter table private.drawer_reviews enable row level security;
alter table private.drawer_collections enable row level security;
revoke all on private.drawer_reviews,private.safe_handoffs,private.drawer_collections from public,anon,authenticated;

create function private.track_safe_dispatch() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.movement_type='CASH_OUT' and new.reason like 'SAFE#%' then
   if new.reason !~ '^SAFE#[A-Z0-9_-]{4,32}$' then raise exception 'Invalid safe reference';end if;
   insert into private.safe_handoffs(movement_id,shift_id,deposit_ref,sender)
   select new.id,s.id,substr(new.reason,6),s.opened_by_user_id from public.shifts s where s.id=new.shift_id;
 end if;
 return new;
end $$;
revoke all on function private.track_safe_dispatch() from public,anon,authenticated;
create trigger cc_safe_dispatch after insert on public.cash_movements for each row execute function private.track_safe_dispatch();

create function private.drawer_snapshot(s public.shifts) returns jsonb language sql stable set search_path='' as $$
with ledger as (
 select coalesce(sum(m.amount) filter(where movement_type='CASH_SALE'),0) retail,
 coalesce(sum(m.amount) filter(where movement_type='CASH_REFUND'),0) refunds,
 coalesce(sum(m.amount) filter(where movement_type='CASH_IN'),0) additions,
 coalesce(sum(m.amount) filter(where movement_type='CASH_OUT'),0) removed,
 coalesce(sum(m.amount) filter(where i.movement is not null or d.movement_id is not null),0) manufacturing,
 coalesce(sum(m.amount) filter(where h.movement_id is not null),0) drops,
 coalesce(jsonb_agg(jsonb_build_object('ref',h.deposit_ref,'amount',m.amount,'receipt',h.receipt) order by m.id)
 filter(where h.movement_id is not null),'[]') safes,
 count(*) filter(where h.movement_id is not null and h.received_at is null) pending
 from public.cash_movements m left join private.invoice_collections i on i.movement=m.id
 left join private.drawer_collections d on d.movement_id=m.id
 left join private.safe_handoffs h on h.movement_id=m.id where m.shift_id=s.id),
 tender as (select coalesce(sum(p.amount),0) retail from public.payments p join public.sales x on x.id=p.sale_id
 where x.shift_id=s.id and p.method='GCASH' and p.status='COMPLETED'),
 orders as (select coalesce(sum(amount),0) mfg from private.invoice_collections where shift_id=s.id and method='gcash'),
 rev as (select coalesce(sum(r.amount) filter(where r.method='GCASH'),0) digital,
 coalesce(jsonb_agg(jsonb_build_object('id',r.id,'type',r.reversal_type,'sale',x.sale_reference,'ref',r.reversal_reference,
 'amount',r.amount,'approvedBy',r.actor_user_id) order by r.id) filter(where r.method='CASH'),'[]') payouts
 from public.payment_reversals r join public.sales x on x.id=r.sale_id where r.status='COMPLETED' and r.processed_shift_id=s.id)
 select jsonb_build_object('shift',s.shift_reference,'opening',s.opening_cash,'sales',l.retail,'manufacturing',l.manufacturing,
 'otherIn',l.additions-l.manufacturing,'refunds',l.refunds,'safe',l.drops,'otherOut',l.removed-l.drops,
 'expected',private.m4_expected_cash_for_shift(s.id),'gcash',t.retail+o.mfg-r.digital,'gcashRetail',t.retail,
 'gcashOrders',o.mfg,'gcashReversed',r.digital,'payouts',r.payouts,'safes',l.safes,'pending',l.pending)
 from ledger l,tender t,orders o,rev r
$$;
revoke all on function private.drawer_snapshot(public.shifts) from public,anon,authenticated;

create function trry_api.drawer_control_v1(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u public.pos_staff_profiles; s public.shifts; a text:=p->>'op'; snap jsonb; z jsonb; item jsonb;
 actual numeric; wallet numeric; flag boolean; cat text:=coalesce(p->>'category',''); note text:=btrim(coalesce(p->>'note',''));
 owner_view boolean; ref text:=upper(trim(p->>'receipt')); result jsonb; amt numeric; k text; source_id text;
begin
 if (public.get_pos_sales_effective_access()->>'allowed')::boolean is not true then raise insufficient_privilege;end if;
 u:=private.m4_require_pos_staff();
 owner_view:=u.role in ('ADMIN','OWNER') and public.is_active_admin_user(array['owner','admin']) is true;
 if u.default_branch_id is null then raise insufficient_privilege;end if;
 if a='queue' and owner_view then
 return jsonb_build_object('safe',(select coalesce(jsonb_agg(jsonb_build_object('ref',h.deposit_ref,'shift',sh.shift_reference,
 'amount',m.amount,'sent',m.created_at,'canReceive',h.sender<>u.user_id,'receipt',h.receipt,'received',h.received_at) order by m.created_at desc),'[]')
 from private.safe_handoffs h join public.shifts sh on sh.id=h.shift_id join public.cash_movements m on m.id=h.movement_id
 where sh.branch_id=u.default_branch_id and (h.received_at is null or h.received_at>now()-interval '31 days')),
 'reviews',(select coalesce(jsonb_agg(jsonb_build_object('shift',sh.shift_reference,'cash',sh.variance,'gcash',v.actual_gcash-(v.snapshot->>'gcash')::numeric,
 'category',v.category,'note',v.explanation,'payouts',v.payouts,'snapshot',v.snapshot,'at',v.reviewed_at) order by v.reviewed_at desc),'[]')
 from private.drawer_reviews v join public.shifts sh on sh.id=v.shift_id where sh.branch_id=u.default_branch_id and v.reviewed_at>now()-interval '31 days'));
 end if;
 if a='receive' and owner_view then
 if coalesce(ref,'') !~ '^[A-Z0-9_-]{4,40}$' then raise exception 'Receipt required';end if;
 perform 1 from public.shifts sh join private.safe_handoffs h on h.shift_id=sh.id
 where h.deposit_ref=p->>'ref' and sh.branch_id=u.default_branch_id for update of sh;
 if not found then raise insufficient_privilege;end if;
 update private.safe_handoffs h set receipt=ref,received_by=u.user_id,received_at=clock_timestamp()
 from public.cash_movements m where h.deposit_ref=p->>'ref' and h.sender<>u.user_id and h.received_at is null
 and m.id=h.movement_id and m.amount=(p->>'amount')::numeric;
 if not found then raise exception 'Check recipient, amount or receipt';end if;
 return '{"success":true}';
 end if;
 select * into s from public.shifts where id=(p->>'p_shift_id')::uuid and archived_at is null for update;
 if s.id is null or s.branch_id is distinct from u.default_branch_id or s.register_id is distinct from public.pos_assigned_register_v1()
 or s.opened_by_user_id is distinct from u.user_id then raise insufficient_privilege;end if;
 if s.status<>'OPEN' then
 if a='close' and s.close_idempotency_key=p->>'p_idempotency_key' and exists(select from private.drawer_reviews where shift_id=s.id)
 then return '{"success":true,"replay":true}';end if;
 raise exception 'Open shift required';end if;
 if a in ('candidates','link') and (s.opened_at at time zone 'Asia/Manila')::date<>(now() at time zone 'Asia/Manila')::date then raise exception 'Current shift required';end if;
 -- Assigned operator confirms physical custody of an already recorded MAIN shop cash event.
 if a='candidates' and (owner_view or u.role='CASHIER') and exists(select from public.branches where id=s.branch_id and active and branch_code='MAIN') then
 return (select coalesce(jsonb_agg(jsonb_build_object('inquiry',i.id,'event',h->>'id','amount',(h->>'amount')::numeric,'time',h->>'confirmedAt')),'[]')
 from public.ops_inquiries i cross join lateral jsonb_array_elements(case when jsonb_typeof(i.payment_history)='array' then i.payment_history else '[]' end) h
 where h->>'id' is not null and h->>'type'='payment_confirmed' and lower(h->>'source')='cash'
 and h->>'status' in ('paid','confirmed','partially_paid','down_payment_confirmed','full_payment_confirmed')
 and (h->>'confirmedAt')::timestamptz between s.opened_at and clock_timestamp()
 and h->>'balanceAfter' is not null and i.quoted_amount is not null
 and not exists(select from private.drawer_collections l where l.inquiry=i.id and l.event=h->>'id')
 and not exists(select from public.orders o join private.invoice_collections c on c.order_id=o.id
 where o.source_inquiry_id=i.id and c.cumulative=i.quoted_amount-(h->>'balanceAfter')::numeric));
 end if;
 if a='link' and (owner_view or u.role='CASHIER') and exists(select from public.branches where id=s.branch_id and active and branch_code='MAIN') then
 source_id:=trim(p->>'inquiry');
 select h into strict item from public.ops_inquiries i cross join lateral jsonb_array_elements(i.payment_history) h
 where i.id=source_id and h->>'id'=p->>'event' and h->>'type'='payment_confirmed' and lower(h->>'source')='cash'
 and h->>'status' in ('paid','confirmed','partially_paid','down_payment_confirmed','full_payment_confirmed')
 and (h->>'confirmedAt')::timestamptz between s.opened_at and clock_timestamp()
 and h->>'balanceAfter' is not null and i.quoted_amount is not null
 and not exists(select from public.orders o join private.invoice_collections c on c.order_id=o.id
 where o.source_inquiry_id=i.id and c.cumulative=i.quoted_amount-(h->>'balanceAfter')::numeric);
 amt:=(item->>'amount')::numeric;
 if amt is null or amt<=0 or amt<>round(amt,2) or amt is distinct from (p->>'amount')::numeric then raise exception 'Check collection amount';end if;
 k:='cc-event:'||jsonb_build_array(source_id,item->>'id')::text;
 if exists(select from private.drawer_collections where inquiry=source_id and event=item->>'id') then raise exception 'Already linked';end if;
 result:=trry_api.record_cash_in(s.id,amt,'Admin collection · '||source_id,null,item->>'id',k);
 if result->>'cashMovementId' is null or result->>'idempotentReplay'='true' then raise exception 'Check movement';end if;
 insert into private.drawer_collections values(source_id,item->>'id',(result->>'cashMovementId')::uuid,s.id);
 return '{"success":true}';
 end if;
 snap:=private.drawer_snapshot(s);
 if a='review' then return snap;end if;
 if a is distinct from 'close' or snap is distinct from p->'snapshot' then raise exception 'Reload drawer review';end if;
 actual:=(p->>'p_actual_cash')::numeric; wallet:=(p->>'wallet')::numeric;
 if actual is null or actual<0 or actual>999999999 or actual<>round(actual,2)
 or wallet is null or abs(wallet)>999999999 or wallet<>round(wallet,2)
 or coalesce(p->>'p_idempotency_key','')='' then raise exception 'Invalid totals';end if;
 flag:=actual<>(snap->>'expected')::numeric or wallet<>(snap->>'gcash')::numeric or (snap->>'pending')::int>0;
 z:=p->'payouts';
 if jsonb_typeof(z) is distinct from 'object' then raise exception 'Check refunds';end if;
 for item in select * from jsonb_array_elements(snap->'payouts') loop
 if coalesce(z->>(item->>'id'),'') not in ('paid','not_paid','uncertain') then raise exception 'Verify each payout';end if;
 flag:=flag or z->>(item->>'id')<>'paid';
 end loop;
 if (select count(*) from jsonb_object_keys(z))<>jsonb_array_length(snap->'payouts') then raise exception 'Invalid payout';end if;
 if length(note)>400 or (flag and (cat not in ('count','gcash','refund','safe','manufacturing','float','other') or length(note)<5)) then raise exception 'Explain discrepancy';end if;
 if not flag then cat:='balanced';end if;
 result:=trry_api.close_pos_shift(s.id,actual,case when flag then cat||' · '||note end,
 'GCash net '||wallet||' / '||(snap->>'gcash')||' · '||cat,p->>'p_idempotency_key',p->'p_denomination_breakdown');
 if result->>'success'='false' then raise exception 'Close rejected';end if;
 insert into private.drawer_reviews(shift_id,reviewer,snapshot,actual_gcash,category,explanation,payouts)
 values(s.id,u.user_id,snap,wallet,cat,note,z);
 if flag then
 insert into private.pos_shift_alerts(owner_id,shift_id)
 select user_id,s.id from public.pos_staff_profiles where active and role='OWNER' and default_branch_id=s.branch_id on conflict do nothing;
 end if;
 return result;
end $$;
revoke all on function trry_api.drawer_control_v1(jsonb) from public,anon;
grant execute on function trry_api.drawer_control_v1(jsonb) to authenticated;
CREATE OR REPLACE FUNCTION public.pos_register_action_v1(action text, args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  key_value text := args->>'p_idempotency_key';
  shift_value uuid := (args->>'p_shift_id')::uuid;
begin
  if (public.get_pos_sales_effective_access()->>'allowed')::boolean is not true then
    raise exception 'POS access required' using errcode='42501';
  end if;
  case action
    when 'drawer_control' then return trry_api.drawer_control_v1(args);
    when 'pending_online' then return trry_api.pos_pending_online_v1();
    when 'get_shift_history' then return trry_api.get_shift_history();
    when 'open_pos_shift' then return trry_api.open_pos_shift(
      (args->>'p_register_id')::uuid,(args->>'p_opening_cash')::numeric,key_value);
    when 'close_pos_shift' then return trry_api.close_pos_shift(
      shift_value,(args->>'p_actual_cash')::numeric,args->>'p_variance_reason',
      args->>'p_closing_note',key_value,args->'p_denomination_breakdown');
    when 'record_cash_in' then return trry_api.record_cash_in(
      shift_value,(args->>'p_amount')::numeric,args->>'p_reason',args->>'p_note',args->>'p_reference',key_value);
    when 'record_cash_out' then return trry_api.record_cash_out(
      shift_value,(args->>'p_amount')::numeric,args->>'p_reason',args->>'p_note',args->>'p_reference',key_value);
    when 'checkout_at_shift' then return trry_api.checkout_at_shift(
      (args->>'p_register_id')::uuid,(args->>'p_inventory_location_id')::uuid,shift_value,
      args->'p_cart_lines',args->>'p_payment_method',(args->>'p_cash_tendered')::numeric,
      args->>'p_gcash_reference',args->'p_customer_snapshot',key_value);
    else raise exception 'Unsupported register operation' using errcode='22023';
  end case;
end;
$function$
;
