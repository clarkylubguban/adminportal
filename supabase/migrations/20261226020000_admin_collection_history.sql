-- One daily close per branch. An explicit zero distinguishes a closed date
-- from an incomplete import. Historical amounts never enter the POS ledger.
create table private.admin_collection_history (
  branch_id uuid not null references public.branches(id),
  collected_on date not null,
  receipts numeric(14,2) not null check (receipts >= 0),
  deposits numeric(14,2) not null check (deposits between 0 and receipts),
  source_rows integer not null check (source_rows >= 0),
  primary key (branch_id, collected_on)
);
alter table private.admin_collection_history enable row level security;
revoke all on private.admin_collection_history from public, anon, authenticated;

create function trry_api.admin_collections_v1(p_start date, p_end date)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  staff public.pos_staff_profiles;
  cutoff date;
begin
  if public.is_active_admin_user(array['owner','admin']) is not true
     or (public.get_pos_sales_effective_access()->>'allowed')::boolean is not true then
    raise insufficient_privilege;
  end if;
  staff := private.m4_require_pos_staff();
  if p_end is null or p_start is null or p_end-p_start not between 0 and 30 then
    raise exception 'Invalid reporting dates';
  end if;
  select max(collected_on) into cutoff from private.admin_collection_history
    where branch_id=staff.default_branch_id;
  -- Inquiries have no branch column. Do not attribute them across branches.
  if cutoff is null or (select count(*) from public.branches) <> 1 then
    raise exception 'Collection scope unavailable';
  end if;
  return (
    with confirmed as (
      select distinct i.id, e->>'id' event_id,
        ((e->>'confirmedAt')::timestamptz at time zone 'Asia/Manila')::date d,
        (e->>'amount')::numeric amount
      from public.ops_inquiries i
      cross join lateral jsonb_array_elements(case when jsonb_typeof(i.payment_history::jsonb)='array'
        then i.payment_history::jsonb else '[]'::jsonb end) e
      where e->>'type'='payment_confirmed' and e->>'id' is not null
    ), daily as (
      select collected_on d, receipts amount, deposits, true historical
      from private.admin_collection_history
      where branch_id=staff.default_branch_id and collected_on between p_start and p_end
      union all
      select d, sum(amount), null::numeric, false from confirmed
      where d > cutoff and d between p_start and p_end group by d
    )
    select coalesce(jsonb_agg(daily order by d),'[]'::jsonb) from daily
  );
end $$;
revoke all on function trry_api.admin_collections_v1(date,date) from public, anon;
grant execute on function trry_api.admin_collections_v1(date,date) to authenticated;

create function public.admin_collections_v1(p_start date, p_end date)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select trry_api.admin_collections_v1(p_start,p_end) $$;
revoke all on function public.admin_collections_v1(date,date) from public, anon;
grant execute on function public.admin_collections_v1(date,date) to authenticated;
