-- Additive report only. No writes to source ledgers.
create or replace function trry_api.sales_reconciliation_v2(p_start date,p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare staff public.pos_staff_profiles; today date:=(now() at time zone 'Asia/Manila')::date;
owner_view boolean; cutoff date; single_branch boolean;
begin
 if (public.get_pos_sales_effective_access()->>'allowed')::boolean is not true then raise insufficient_privilege; end if;
 staff:=private.m4_require_pos_staff();
 owner_view:=public.is_active_admin_user(array['owner','admin']) is true;
 if p_start is null or p_end is null or p_end-p_start not between 0 and 30 or p_end>today
 or (not owner_view and p_start<today-6) then raise exception 'Invalid date range'; end if;
 select max(collected_on) into cutoff from private.admin_collection_history where branch_id=staff.default_branch_id;
 select count(*)=1 into single_branch from public.branches;
 return (
 with days as (select p_start+i d from generate_series(0,p_end-p_start) i),
 sales as (select s.id,s.total,(coalesce(s.completed_at,s.created_at) at time zone 'Asia/Manila')::date d
 from public.sales s where s.branch_id=staff.default_branch_id and s.status='COMPLETED' and s.archived_at is null
 and coalesce(s.completed_at,s.created_at) >= (p_start::timestamp at time zone 'Asia/Manila')
 and coalesce(s.completed_at,s.created_at) < ((p_end+1)::timestamp at time zone 'Asia/Manila')),
 paid as (select s.d,s.total,p.cash,p.gcash,p.paid,l.lines from sales s
 left join lateral (select sum(amount) paid,sum(amount) filter(where method='CASH') cash,
 sum(amount) filter(where method='GCASH') gcash from public.payments where sale_id=s.id and status='COMPLETED') p on true
 left join lateral (select sum(line_total) lines from public.sale_lines where sale_id=s.id) l on true),
 daily as (select d,sum(total) gross,sum(cash) cash,sum(gcash) gcash,
 count(*) filter(where paid is distinct from total or lines is distinct from total) errors from paid group by d),
 refunds as (select (r.created_at at time zone 'Asia/Manila')::date d,sum(r.amount) amount,
 sum(r.amount) filter(where method='CASH') cash,sum(r.amount) filter(where method='GCASH') gcash
 from public.payment_reversals r join public.sales s on s.id=r.sale_id where s.branch_id=staff.default_branch_id
 and s.archived_at is null and s.status='COMPLETED' and r.status='COMPLETED' and r.reversal_type='RETURN'
 and r.created_at >= (p_start::timestamp at time zone 'Asia/Manila') and r.created_at < ((p_end+1)::timestamp at time zone 'Asia/Manila') group by 1),
 hist as (select sold_on d,sum(price) amount from private.retail_history where branch_id=staff.default_branch_id and sold_on between p_start and p_end group by 1),
 invoices as (select c.order_id,c.cumulative,c.amount,(c.recorded_at at time zone 'Asia/Manila')::date d
 from private.invoice_collections c join public.shifts s on s.id=c.shift_id where s.branch_id=staff.default_branch_id),
 confirmations as (select distinct i.id,h->>'id' event_id,o.id order_id,o.quoted_amount-(h->>'balanceAfter')::numeric cumulative,
 (h->>'amount')::numeric amount,((h->>'confirmedAt')::timestamptz at time zone 'Asia/Manila')::date d
 from public.ops_inquiries i left join public.orders o on o.source_inquiry_id=i.id and o.source_type='INQUIRY'
 cross join lateral jsonb_array_elements(case when jsonb_typeof(i.payment_history::jsonb)='array' then i.payment_history::jsonb else '[]'::jsonb end) h
 where single_branch and h->>'type'='payment_confirmed' and h->>'id' is not null),
 receipts as (select d,amount from invoices union all select c.d,c.amount from confirmations c where not exists
 (select from invoices i where i.order_id=c.order_id and i.cumulative=c.cumulative)),
 mfg as (select d,sum(amount) amount from receipts where d between p_start and p_end group by d),
 drawer as (select (s.closed_at at time zone 'Asia/Manila')::date d,
 jsonb_agg(jsonb_build_object('ref',s.shift_reference,'expected',s.expected_cash,'counted',s.actual_cash,
 'variance',s.actual_cash-s.expected_cash,'ledgerDelta',s.expected_cash-s.opening_cash-coalesce(m.net,0)) order by s.closed_at) shifts
 from public.shifts s left join lateral (select sum(case direction when 'IN' then amount when 'OUT' then -amount end) net from public.cash_movements where shift_id=s.id) m on true
 where owner_view and s.branch_id=staff.default_branch_id and s.archived_at is null and s.status='CLOSED'
 and s.closed_at >= (p_start::timestamp at time zone 'Asia/Manila') and s.closed_at < ((p_end+1)::timestamp at time zone 'Asia/Manila') group by 1)
 select jsonb_agg(jsonb_build_object('d',d.d,'retail',coalesce(a.gross,0)-coalesce(r.amount,0)+coalesce(h.amount,0),
 'legacy',coalesce(h.amount,0),'refund',coalesce(r.amount,0),'cash',coalesce(a.cash,0)-coalesce(r.cash,0),
 'gcash',coalesce(a.gcash,0)-coalesce(r.gcash,0),'errors',coalesce(a.errors,0),'shifts',coalesce(b.shifts,'[]'::jsonb),
 'amount',case when ch.collected_on is not null then ch.receipts when single_branch and d.d>cutoff then coalesce(m.amount,0) end,
 'deposits',ch.deposits) order by d.d) from days d left join daily a using(d) left join refunds r using(d)
 left join hist h using(d) left join drawer b using(d) left join mfg m using(d)
 left join private.admin_collection_history ch on ch.collected_on=d.d and ch.branch_id=staff.default_branch_id);
end $$;
revoke all on function trry_api.sales_reconciliation_v2(date,date) from public,anon;
grant execute on function trry_api.sales_reconciliation_v2(date,date) to authenticated;
create or replace function public.sales_reconciliation_v2(p_start date,p_end date)
returns jsonb language sql stable security invoker set search_path='' as $$
 select trry_api.sales_reconciliation_v2(p_start,p_end)
$$;
revoke all on function public.sales_reconciliation_v2(date,date) from public,anon;
grant execute on function public.sales_reconciliation_v2(date,date) to authenticated;
-- Staging lacks the existing live IPC endpoint. Use the same approved PIN dispatch.
create or replace function public.pos_front_collections_v1()
returns jsonb language sql stable security invoker set search_path='' as $$
 select public.sales_reconciliation_v2((now() at time zone 'Asia/Manila')::date-6,(now() at time zone 'Asia/Manila')::date)
$$;
revoke all on function public.pos_front_collections_v1() from public,anon;
grant execute on function public.pos_front_collections_v1() to authenticated;
