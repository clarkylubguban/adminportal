-- Shared internal placement costing. Never include these fields in customer inquiry/public quote data.
create table private.inquiry_placement_costing_v1 (
  inquiry_id text primary key references public.ops_inquiries(id) on delete cascade,
  quote_breakdown text not null,
  spec_message text not null,
  costs_cents jsonb not null check (jsonb_typeof(costs_cents) = 'array'),
  placement_checks jsonb not null check (jsonb_typeof(placement_checks) = 'array'),
  updated_by uuid not null,
  updated_at timestamptz not null
);
alter table private.inquiry_placement_costing_v1 enable row level security;
revoke all on private.inquiry_placement_costing_v1 from public, anon, authenticated;
grant select,insert,update on private.inquiry_placement_costing_v1 to service_role;

create function public.read_inquiry_placement_costing_v1(p_ref text,p_actor uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.ops_inquiries; c private.inquiry_placement_costing_v1;
begin
  if not exists(select 1 from public.admin_users where user_id=p_actor and is_active and role in ('owner','admin')) then
    raise exception 'Admin costing access required' using errcode='42501';
  end if;
  select * into i from public.ops_inquiries where id=p_ref;
  if not found or p_ref not like 'TRY-POS-%' then raise exception 'Walk-in inquiry not found'; end if;
  select * into c from private.inquiry_placement_costing_v1 where inquiry_id=p_ref and quote_breakdown=i.quote_breakdown and spec_message=i.message;
  return jsonb_build_object('inquiry',to_jsonb(i),'costing',case when c.inquiry_id is not null then jsonb_build_object('costsCents',c.costs_cents,'checks',c.placement_checks,'updatedAt',c.updated_at) else null end);
end $$;

create function public.save_inquiry_placement_costing_v1(p_ref text,p_actor uuid,p_revision timestamptz,p_amount numeric,p_breakdown text,p_notes text,p_valid_until date,p_costs jsonb,p_checks jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare i public.ops_inquiries; stamp timestamptz; n int; line text; fields text[]; line_cents numeric; total_cents numeric:=0;
begin
  if not exists(select 1 from public.admin_users where user_id=p_actor and is_active and role in ('owner','admin')) then
    raise exception 'Admin costing access required' using errcode='42501';
  end if;
  select * into i from public.ops_inquiries where id=p_ref for update;
  if not found or p_ref not like 'TRY-POS-%' or i.message is null then raise exception 'Walk-in inquiry not found'; end if;
  if i.updated_at is distinct from p_revision or i.quote_published_at is not null or i.quote_sent_at is not null or i.quote_approved_at is not null
     or coalesce(i.quote_status,'') not in ('','draft','pending') or coalesce(i.status,'') not in ('new','contacted','qualified','followup')
     or coalesce(i.production_stage,'queued') <> 'queued' or exists(select 1 from public.orders where source_inquiry_id=p_ref) then
    raise exception 'Quote changed or no longer editable. Refresh before saving.';
  end if;
  if p_breakdown is null or length(p_breakdown)>5000 or p_amount is null or p_amount<=0 or p_amount<>round(p_amount,2)
    or p_valid_until < (now() at time zone 'Asia/Manila')::date then raise exception 'Invalid quote'; end if;
  n:=array_length(string_to_array(p_breakdown,E'\n'),1);
  if n not between 3 and 32 or jsonb_typeof(p_costs) is distinct from 'array' or jsonb_typeof(p_checks) is distinct from 'array'
     or jsonb_array_length(p_costs)<>n or jsonb_array_length(p_checks)<>n-2 then raise exception 'Invalid costing or placement checklist'; end if;
  if exists(select 1 from jsonb_array_elements(p_costs) v where jsonb_typeof(v)<>'number' or v::text !~ '^[0-9]{1,7}$')
     or exists(select 1 from jsonb_array_elements(p_checks) v where jsonb_typeof(v)<>'boolean') then raise exception 'Invalid internal costs or checklist'; end if;
  foreach line in array string_to_array(p_breakdown,E'\n') loop
    fields:=regexp_match(line,'^([^|]+)\|[[:space:]]*([0-9]+)[[:space:]]+(pcs?|service)[[:space:]]*\|[[:space:]]*PHP[[:space:]]+([0-9]+(\.[0-9]{1,2})?)[[:space:]]*\|[[:space:]]*PHP[[:space:]]+([0-9]+(\.[0-9]{1,2})?)[[:space:]]*$','i');
    if fields is null or fields[2]::numeric<=0 or fields[2]::numeric*fields[4]::numeric<>fields[6]::numeric then raise exception 'Quote line total mismatch'; end if;
    line_cents:=fields[6]::numeric*100; total_cents:=total_cents+line_cents;
  end loop;
  if total_cents<>p_amount*100 then raise exception 'Quote total mismatch'; end if;
  stamp:=clock_timestamp();
  update public.ops_inquiries set quoted_amount=p_amount,amount_due=p_amount,quote_breakdown=p_breakdown,quote_notes=p_notes,quote_valid_until=p_valid_until,quote_status='pending',quote_published_at=null,updated_at=stamp where id=p_ref returning * into i;
  insert into private.inquiry_placement_costing_v1(inquiry_id,quote_breakdown,spec_message,costs_cents,placement_checks,updated_by,updated_at)
  values(p_ref,p_breakdown,i.message,p_costs,p_checks,p_actor,stamp)
  on conflict(inquiry_id) do update set quote_breakdown=excluded.quote_breakdown,spec_message=excluded.spec_message,costs_cents=excluded.costs_cents,placement_checks=excluded.placement_checks,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
  return jsonb_build_object('inquiry',to_jsonb(i),'costing',jsonb_build_object('costsCents',p_costs,'checks',p_checks,'updatedAt',stamp));
end $$;
revoke all on function public.read_inquiry_placement_costing_v1(text,uuid) from public,anon,authenticated;
revoke all on function public.save_inquiry_placement_costing_v1(text,uuid,timestamptz,numeric,text,text,date,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.read_inquiry_placement_costing_v1(text,uuid) to service_role;
grant execute on function public.save_inquiry_placement_costing_v1(text,uuid,timestamptz,numeric,text,text,date,jsonb,jsonb) to service_role;
