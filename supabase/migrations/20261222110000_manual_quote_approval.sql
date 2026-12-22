create table private.manual_quote_approvals (
 inquiry_id text not null, revision timestamptz not null, actor uuid not null,
 approved_at timestamptz not null, channel text not null, evidence text not null,
 note text not null, artwork_confirmed boolean not null, snapshot jsonb not null,
 primary key(inquiry_id,revision)
);
revoke all on private.manual_quote_approvals from public,anon,authenticated;
alter table private.manual_quote_approvals enable row level security;
create function public.record_manual_quote_v1(ref text, actor_id uuid, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare i public.ops_inquiries; role_name text; stamp timestamptz:=clock_timestamp();
  ch text:=payload->>'channel'; proof text:=payload->>'evidence'; memo text:=trim(payload->>'note');
  art boolean:=coalesce(payload->'artwork'='true'::jsonb,false); ready boolean;
  deadline date; order_ref text; today date:=(now() at time zone 'Asia/Manila')::date;
begin
 select role into role_name from public.admin_users where user_id=actor_id and is_active;
 if role_name is null or role_name not in ('owner','admin','staff') or (art and role_name='staff') then raise exception 'Unauthorized approval' using errcode='42501'; end if;
 if payload->'consent' is distinct from 'true'::jsonb or coalesce(ch,'') not in ('Walk-in','Messenger','Phone')
 or coalesce(proof,'') not in ('Verbal','Message','Signed') or coalesce(length(memo),0) not between 3 and 500 then raise exception 'Record customer consent and evidence'; end if;
 select * into i from public.ops_inquiries where id=ref for update;
 if not found or i.updated_at is distinct from (payload->>'revision')::timestamptz or i.quoted_amount is distinct from (payload->>'amount')::numeric
 or coalesce(i.quote_status,'') not in ('pending','ready') or i.status not in ('new','sent','followup','contacted','qualified')
 or i.quote_approved_at is not null or exists(select from public.orders where source_inquiry_id=ref) then raise exception 'Refresh and review the current quote'; end if;
 if not coalesce(i.quoted_amount>0,false) or i.quote_valid_until<today or nullif(trim(i.quantity),'') is null or coalesce(nullif(trim(i.product_desc),''),nullif(trim(i.product),'')) is null
 or nullif(trim(i.blocked_reason),'') is not null or nullif(trim(i.artwork_revision_request),'') is not null or i.artwork_status='revision_requested'
 or coalesce(i.payment_status,'') not in ('','not_required') or coalesce(i.payment_confirmed_amount,0)<>0 or coalesce(i.payment_verified_amount,0)<>0
 then raise exception 'Review quote validity, specifications, blockers or prior payments'; end if;
 deadline:=coalesce(nullif(payload->>'due','')::date,i.due_date);
 if deadline is null or deadline<today then raise exception 'Confirm a current due date'; end if;
 ready:=art or coalesce(i.artwork_status='approved',false);
 insert into private.manual_quote_approvals values(ref,i.updated_at,actor_id,stamp,ch,proof,memo,art,
 jsonb_build_object('amount',i.quoted_amount,'breakdown',i.quote_breakdown,'notes',i.quote_notes,'valid_until',i.quote_valid_until,'product',i.product,'description',i.product_desc,'quantity',i.quantity,'due',deadline,'artwork',i.artwork_url));
 update public.ops_inquiries set quote_status='approved',quote_approved_at=stamp,quote_change_request=null,
 due_date=deadline,amount_due=i.quoted_amount,updated_at=stamp,
 artwork_status=case when art then 'approved' else i.artwork_status end,
 artwork_approved_at=case when art then stamp else i.artwork_approved_at end,
 payment_status=case when ready then 'required' else i.payment_status end,
 next_action=case when ready then 'Collect payment in POS' else 'Review final artwork' end
 where id=ref;
 if ready then
 order_ref:='TRRY-ORD-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into public.orders(order_reference,source_inquiry_id,status,quoted_amount,amount_due,quote_breakdown,quote_note,quote_valid_until,quote_approved_at,customer_id,customer_name,customer_contact,product,product_desc,quantity,fulfillment_method,due_date)
 values(order_ref,ref,'awaiting_payment',i.quoted_amount,i.quoted_amount,i.quote_breakdown,i.quote_notes,i.quote_valid_until,stamp,i.customer_id,i.customer_name,i.contact,i.product,i.product_desc,i.quantity,i.fulfillment_method,deadline);
 end if;
 return jsonb_build_object('orderReference',order_ref,'approved',true);
end $$;
revoke all on function public.record_manual_quote_v1(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.record_manual_quote_v1(text,uuid,jsonb) to service_role;
create function private.guard_manual_quote_v1() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.quote_status='approved' and exists(select 1 from private.manual_quote_approvals a where a.inquiry_id=old.id and a.approved_at=old.quote_approved_at) then
   if new.quote_status is distinct from old.quote_status or row(new.quoted_amount,new.quote_breakdown,new.quote_notes,new.quote_valid_until,new.product,new.product_desc,new.quantity) is distinct from row(old.quoted_amount,old.quote_breakdown,old.quote_notes,old.quote_valid_until,old.product,old.product_desc,old.quantity) then
     if exists(select 1 from public.orders where source_inquiry_id=old.id) then raise exception 'Order already created. Review order before revising.'; end if;
     if new.quote_status='approved' then raise exception 'Save a fresh quotation for approval'; end if;
     new.quote_approved_at:=null;
     new.artwork_approved_at:=null;
     if new.artwork_status='approved' then new.artwork_status:='under_review';end if;
   elsif new.quote_approved_at is distinct from old.quote_approved_at then raise exception 'Quote already approved';
   end if;
 end if;
 return new;
end $$;
revoke all on function private.guard_manual_quote_v1() from public,anon,authenticated;
create trigger manual_approval_revision_guard before update of quote_status,quote_approved_at,quoted_amount,quote_breakdown,quote_notes,quote_valid_until,product,product_desc,quantity on public.ops_inquiries for each row execute function private.guard_manual_quote_v1();
create function private.manual_order_payment_v1() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from private.manual_quote_approvals where inquiry_id=new.source_inquiry_id and approved_at=new.quote_approved_at) then
 update public.ops_inquiries set payment_status='required',amount_due=new.quoted_amount,updated_at=clock_timestamp(),next_action='Collect payment in POS'
 where id=new.source_inquiry_id and quote_approved_at=new.quote_approved_at and quote_status='approved' and artwork_status='approved' and quoted_amount=new.quoted_amount and coalesce(payment_status,'') in ('','not_required');
 end if;
 return new;
end $$;
revoke all on function private.manual_order_payment_v1() from public,anon,authenticated;
create trigger manual_order_payment_setup after insert on public.orders for each row when (new.source_inquiry_id is not null) execute function private.manual_order_payment_v1();