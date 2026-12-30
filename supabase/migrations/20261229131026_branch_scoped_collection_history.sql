CREATE OR REPLACE FUNCTION trry_api.admin_collections_v1(p_start date, p_end date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if cutoff is null then return null; end if;
  if (select count(*) from public.branches) <> 1 then
    -- Untagged inquiry events cannot safely be attributed across branches.
    -- Return only complete, branch-scoped daily history, including explicit zero days.
    if (select count(*) from private.admin_collection_history
         where branch_id=staff.default_branch_id and collected_on between p_start and p_end)
         <> p_end-p_start+1 then return null; end if;
    return (select jsonb_agg(jsonb_build_object('d', collected_on, 'amount', receipts,
                 'deposits', deposits, 'historical',true) order by collected_on)
      from private.admin_collection_history
      where branch_id=staff.default_branch_id and collected_on between p_start and p_end);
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
end $function$
;
