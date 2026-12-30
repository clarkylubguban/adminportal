-- Private snapshot is valid only for the exact costing revision written by v2.
alter table private.inquiry_placement_costing_v1 add column if not exists shirt_snapshot jsonb;

create or replace function public.read_inquiry_placement_costing_v2(p_ref text,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb; snapshot jsonb;
begin
  result := public.read_inquiry_placement_costing_v1(p_ref,p_actor);
  if jsonb_typeof(result->'costing') = 'object' then
    select shirt_snapshot->'selection' into snapshot
      from private.inquiry_placement_costing_v1 where inquiry_id=p_ref
      and updated_at=(result#>>'{costing,updatedAt}')::timestamptz
      and updated_at=(shirt_snapshot->>'revision')::timestamptz;
    result := jsonb_set(result,'{costing,shirt}',coalesce(snapshot,'null'::jsonb));
  end if;
  return result;
end $$;

create or replace function public.save_inquiry_placement_costing_v2(
 p_ref text,p_actor uuid,p_revision timestamptz,p_amount numeric,p_breakdown text,
 p_notes text,p_valid_until date,p_costs jsonb,p_checks jsonb,p_shirt jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare result jsonb; units int; extended bigint;
begin
  result := public.save_inquiry_placement_costing_v1(p_ref,p_actor,p_revision,p_amount,p_breakdown,p_notes,p_valid_until,p_costs,p_checks);
  if p_shirt is not null then
    if coalesce(p_shirt->>'name','') not in ('Boxtee','Oversize','Premium Cotton','Softext')
       or jsonb_typeof(p_shirt->'rows') is distinct from 'array'
       or jsonb_array_length(p_shirt->'rows') not between 1 and 100
       or length(p_shirt::text)>16000
       or exists(select 1 from jsonb_array_elements(p_shirt->'rows') r
         where coalesce(r->>'qty','') !~ '^[1-9][0-9]{0,5}$'
         or coalesce(r->>'cents','') !~ '^[1-9][0-9]{0,6}$') then
      raise exception 'Invalid shirt selection';
    end if;
    select sum((r->>'qty')::int),sum((r->>'qty')::bigint*(r->>'cents')::int)
      into units,extended from jsonb_array_elements(p_shirt->'rows') r;
    if units is distinct from split_part(trim(split_part(p_breakdown,'|',2)),' ',1)::int
       or round(extended::numeric/units) is distinct from (p_costs->>0)::numeric then
      raise exception 'Shirt quantity or average mismatch';
    end if;
  end if;
  update private.inquiry_placement_costing_v1 set shirt_snapshot=case when p_shirt is not null
    then jsonb_build_object('revision',updated_at,'selection',p_shirt) end where inquiry_id=p_ref;
  return jsonb_set(result,'{costing,shirt}',coalesce(p_shirt,'null'::jsonb));
end $$;
revoke all on function public.read_inquiry_placement_costing_v2(text,uuid),public.save_inquiry_placement_costing_v2(text,uuid,timestamptz,numeric,text,text,date,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.read_inquiry_placement_costing_v2(text,uuid),public.save_inquiry_placement_costing_v2(text,uuid,timestamptz,numeric,text,text,date,jsonb,jsonb,jsonb) to service_role;
