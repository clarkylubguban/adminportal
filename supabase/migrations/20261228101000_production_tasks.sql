-- One derived task per native order. No second writer for production state.
create table private.production_transfers(
 seq bigint generated always as identity primary key,
 job text not null, sender uuid not null, recipient uuid not null,
 pieces int not null check(pieces>=0), note text not null,
 requested timestamptz not null default now(), decision text check(decision in ('accept','cancel','decline')),
 decided timestamptz, check(sender<>recipient));
create unique index production_one_offer on private.production_transfers(job) where decision is null;
create index production_transfer_history on private.production_transfers(job,seq desc);
revoke all on private.production_transfers from public,anon,authenticated;
create view private.production_workers as
 select u.user_id,coalesce(nullif(u.display_name,''),u.email) label
 from public.admin_users u where u.is_active and not coalesce(u.is_test,false)
 and (u.role in ('admin','owner') or (u.role='staff' and exists(
 select from public.employee_temporary_access_grants g where g.employee_id=u.id and g.module_code='production'
 and g.revoked_at is null and g.starts_at<=now() and g.expires_at>now())));
create view private.production_jobs as
 select o.id::text job,o.order_reference code,i.id::text ref,i.assigned_user_id,
 concat(o.order_reference,' · ',coalesce(nullif(i.product_desc,''),i.product),' × ',i.quantity) title,
 case when i.production_stage in ('ready','completed') or o.status='completed' then 'DONE'
 when i.production_stage='qc' then 'FOR_REVIEW'
 when i.production_started_at is not null then 'IN_PROGRESS' else 'TO_DO' end status,
 i.qc_completed_at completed_at,i.due_date::date due,
 case when trim(i.quantity::text) ~* '^[0-9]{1,8}( *(pcs?|pieces?))?( *[(].*[)])?$'
 then substring(trim(i.quantity::text) from '^[0-9]+')::int end qty,
 i.production_stage stage,h.seq,h.pieces,h.recipient,h.decision,h.note,h.requested,h.decided
 from public.orders o join public.ops_inquiries i on i.id=o.source_inquiry_id
 left join lateral(select * from private.production_transfers p where p.job=o.id::text order by seq desc limit 1) h on true
 where o.status in ('released','completed') and lower(coalesce(i.status::text,'')) not in ('lost','cancelled','canceled');
-- Suppress only explicitly linked production records, never a title match.
create view private.production_links as
 select t.id task_id,j.job from public.tasks t join private.production_jobs j
 on t.source_type='PRODUCTION' and t.source_record_id::text in (j.job,j.code,j.ref);
create view private.shift_task_feed as
 select assigned_user_id,title,status::text,submission_deadline,scheduled_date,completed_at
 from public.tasks t where not exists(select from private.production_links l where l.task_id=t.id)
 union all
 select assigned_user_id,title,status,(due+time '23:59') at time zone 'Asia/Manila',null::date,completed_at
 from private.production_jobs;
revoke all on private.production_workers,private.production_jobs,private.production_links,private.shift_task_feed from public,anon,authenticated;

create function private.guard_production_offer() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (new.assigned_user_id,new.production_stage,new.quantity,new.status) is distinct from
    (old.assigned_user_id,old.production_stage,old.quantity,old.status)
 and exists(select from public.orders o join private.production_transfers h on h.job=o.id::text
 where o.source_inquiry_id=old.id and h.decision is null) then raise exception 'Resolve the pending handover first';end if;
 return new;
end $$;
create trigger production_offer_lock before update on public.ops_inquiries for each row execute function private.guard_production_offer();

create function public.my_production_v1(p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); op text:=coalesce(p->>'op','read'); j record; who uuid; n int; target text;
begin
 if not exists(select from public.admin_users where user_id=actor and is_active and role in ('owner','admin','staff') and not coalesce(is_test,false)) then raise exception 'Access denied';end if;
 if op<>'read' then
  if op not in ('request','accept','decline','cancel') then raise exception 'Unknown action';end if;
  perform 1 from public.ops_inquiries i join public.orders o on o.source_inquiry_id=i.id
    where o.id::text=p->>'job' and (i.assigned_user_id=actor or exists(select from private.production_transfers h where h.job=o.id::text and h.recipient=actor and h.decision is null))
    for update of i,o;
  if not found then raise exception 'Unavailable job';end if;
  select * into strict j from private.production_jobs where job=p->>'job';
  if j.status<>'IN_PROGRESS' or j.qty is null or coalesce(j.seq,0) is distinct from (p->>'version')::bigint then raise exception 'Refresh the job';end if;
  if op='request' then
   who:=(p->>'to')::uuid;n:=(p->>'pieces')::int;
   if j.assigned_user_id is distinct from actor or actor=who or n<coalesce(j.pieces,0) or n>=j.qty or n is null or
      (j.seq is not null and j.decision is null) or not exists(select from private.production_workers where user_id=actor)
      or not exists(select from private.production_workers where user_id=who) then raise exception 'Invalid handover';end if;
   insert into private.production_transfers(job,sender,recipient,pieces,note) values(j.job,actor,who,n,left(coalesce(p->>'note',''),300));
  else
   if j.seq is null or j.decision is not null or actor is distinct from (case when op='cancel' then j.assigned_user_id else j.recipient end)
    then raise exception 'Offer unavailable';end if;
   update private.production_transfers set decision=op,decided=now() where seq=j.seq and decision is null;
   if op='accept' then
    select label into strict target from private.production_workers where user_id=actor;
    update public.ops_inquiries set assigned_user_id=actor,assigned_staff=target,production_updated_at=now(),updated_at=now()
    where id::text=j.ref and assigned_user_id=j.assigned_user_id;
    if not found then raise exception 'Assignment changed';end if;
   end if;
  end if;
 end if;
 return jsonb_build_object(
 'workers',(select jsonb_agg(jsonb_build_object('id',user_id,'name',label)) from private.production_workers where user_id<>actor and exists(select from private.production_workers where user_id=actor)),
 'linked',(select jsonb_agg(l.task_id) from private.production_links l join public.tasks t on t.id=l.task_id where t.assigned_user_id=actor),
 'jobs',(select jsonb_agg(jsonb_build_object('job',v.job,'ref',v.ref,'code',v.code,'title',v.title,'status',v.status,
 'due',v.due,'completedAt',v.completed_at,'version',coalesce(v.seq,0),'pieces',coalesce(v.pieces,0),'qty',v.qty,'note',v.note,
 'pending',v.seq is not null and v.decision is null,'incoming',v.assigned_user_id<>actor,
 'history',(select jsonb_agg(jsonb_build_object('from',a.display_name,'to',b.display_name,'pieces',h.pieces,'at',h.requested,'decision',h.decision,'decided',h.decided) order by h.seq)
 from private.production_transfers h left join public.admin_users a on a.user_id=h.sender left join public.admin_users b on b.user_id=h.recipient where h.job=v.job))
 order by v.due) from private.production_jobs v where v.assigned_user_id=actor or (v.recipient=actor and v.decision is null))
 );
end $$;
revoke all on function public.my_production_v1(jsonb) from public,anon;
grant execute on function public.my_production_v1(jsonb) to authenticated;
-- Preserve installed attendance and payroll logic, change only the two task reads.
do $$
declare original text:=pg_get_functiondef('public.employee_shift_v1(uuid,date,date,text,numeric,text,date)'::regprocedure);
begin
 if array_length(string_to_array(original,'from public.tasks '),1)<>3 then raise exception 'Unexpected employee shift definition'; end if;
 execute replace(original,'from public.tasks ','from private.shift_task_feed ');
end $$;
-- Count the same assigned jobs on the admin roster as on the employee shift.
do $$
declare original text:=pg_get_functiondef('public.employee_team_v1(jsonb)'::regprocedure);
begin
 if array_length(string_to_array(original,'from public.tasks t'),1)<>2 then raise exception 'Unexpected employee team definition'; end if;
 execute replace(original,'from public.tasks t','from private.shift_task_feed t');
end $$;
