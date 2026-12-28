-- Only the server may supply a verified owner identity or keyed PIN digest.
create table private.employee_devices(
 token text primary key, issued_by uuid not null, expires timestamptz not null,
 failures int not null default 0, blocked_until timestamptz
);
create table private.employee_pins(
 employee uuid primary key references public.admin_users(user_id),
 digest text unique not null, changed_by uuid not null, changed_at timestamptz default now()
);
create table private.employee_sessions(
 token text primary key, device text references private.employee_devices(token) on delete cascade not null,
 employee uuid references private.employee_pins(employee) on delete cascade not null,
 expires timestamptz not null
);
create table private.employee_memos(
 id uuid primary key default gen_random_uuid(), author uuid not null,
 title text not null check(length(title) between 1 and 80),
 body text not null check(length(body) between 1 and 1000), created timestamptz not null default now()
);
create table private.employee_receipts(
 memo uuid references private.employee_memos(id), employee uuid not null,
 acknowledged timestamptz, primary key(memo,employee)
);
create index on private.employee_receipts(employee,memo);
alter table private.employee_devices enable row level security;
alter table private.employee_pins enable row level security;
alter table private.employee_sessions enable row level security;
alter table private.employee_memos enable row level security;
alter table private.employee_receipts enable row level security;
revoke all on private.employee_devices, private.employee_pins, private.employee_sessions,
 private.employee_memos,private.employee_receipts from public,anon,authenticated;

create function public.employee_access_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 op text:=p->>'op'; actor uuid:=(p->>'actor')::uuid; staff_id uuid;
 target uuid:=(p->>'target')::uuid; device_id text:=p->>'device'; session_id text:=p->>'session';
 dev private.employee_devices; mid uuid; manager boolean:=false; result jsonb;
begin
 if op in ('manage','register','disable','pin','revoke','post') then
  if not exists(select from public.admin_users where user_id=actor and is_active and role='owner') then
    raise exception 'owner required';
  end if;
  manager:=true;
  if op='register' then
    delete from private.employee_devices where expires<=now() or token=device_id;
    insert into private.employee_devices(token,issued_by,expires) values(p->>'newDevice',actor,now()+interval '30 days');
  elsif op='disable' then
    delete from private.employee_devices where token=device_id;
  elsif op in ('pin','revoke') then
    if not exists(select from public.admin_users where user_id=target and role='staff' and is_active) then raise exception 'staff required';end if;
    delete from private.employee_pins where employee=target;
    if op='pin' then
      insert into private.employee_pins values(target,p->>'digest',actor,now());
    end if;
  elsif op='post' then
    insert into private.employee_memos(author,title,body) values(actor,btrim(p->>'title'),btrim(p->>'body')) returning id into mid;
    insert into private.employee_receipts(memo,employee)
      select mid,user_id from public.admin_users where is_active and role='staff' and (target is null or user_id=target);
    if not found then raise exception 'no recipient';end if;
  end if;
 else
  select * into dev from private.employee_devices where token=device_id and expires>now() for update;
  if not found then return '{"error":"device"}';end if;
  if op='login' then
   if dev.blocked_until>now() then return '{"error":"wait"}';end if;
   select u.user_id into staff_id from private.employee_pins k join public.admin_users u on u.user_id=k.employee
    where k.digest=p->>'digest' and u.is_active and u.role='staff';
   if staff_id is null then
    update private.employee_devices set failures=(failures+1)%5,
     blocked_until=case when failures>=4 then now()+interval '5 minutes' end where token=device_id;
    return '{"error":"invalid"}';
   end if;
   update private.employee_devices set failures=0,blocked_until=null where token=device_id;
   delete from private.employee_sessions where device=device_id or expires<=now();
   insert into private.employee_sessions values(session_id,device_id,staff_id,now()+interval '90 seconds');
   return '{"ok":true}';
  end if;
  if op='lock' then
   delete from private.employee_sessions where token=session_id and device=device_id;
   return '{"ok":true}';
  end if;
  update private.employee_sessions s set expires=case when op='shift' and p->>'passive'='true' then s.expires else now()+interval '90 seconds' end
    from public.admin_users u where s.employee=u.user_id and u.role='staff' and u.is_active
    and s.device=device_id and s.token=session_id and s.expires>now() returning s.employee into staff_id;
  if not found then return '{"error":"expired"}';end if;
  if op='shift' then
   if coalesce(p->>'action','read') not in ('read','clock_in','clock_out') then raise exception 'action denied'; end if;
   perform set_config('request.jwt.claim.sub',staff_id::text,true);
   perform set_config('request.jwt.claims',jsonb_build_object('sub',staff_id,'role','authenticated')::text,true);
   return public.employee_shift_v2(jsonb_build_object('p_action',coalesce(p->>'action','read'),'p_from',p->>'start'));
  elsif op='ack' then
   update private.employee_receipts set acknowledged=coalesce(acknowledged,now())
    where memo=(p->>'id')::uuid and employee=staff_id;
   if not found then raise exception 'invalid memo'; end if;
  elsif op<>'inbox' then raise exception 'unknown action';end if;
 end if;
 select jsonb_build_object('notes',coalesce(jsonb_agg(jsonb_build_object(
   'id',m.id,'title',m.title,'body',m.body,'at',m.created,'ack',r.acknowledged,
   'receipts',case when manager then (select jsonb_agg(jsonb_build_object('name',coalesce(u.display_name,u.email,'Former staff'),'at',x.acknowledged) order by u.display_name)
    from private.employee_receipts x left join public.admin_users u on x.employee=u.user_id where x.memo=m.id) end)
    order by m.created desc),'[]'::jsonb)) into result
 from private.employee_memos m left join private.employee_receipts r on m.id=r.memo and r.employee=staff_id
 where manager or r.memo is not null;
 if manager then
   result:=result||jsonb_build_object('enabled',exists(select from private.employee_devices where token=coalesce(p->>'newDevice',device_id) and expires>now()),
    'people',coalesce((select jsonb_agg(jsonb_build_object('id',u.user_id,'name',coalesce(u.display_name,u.email),'hasPin',k.employee is not null) order by u.display_name)
    from public.admin_users u left join private.employee_pins k on k.employee=u.user_id where u.is_active and u.role='staff'),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.employee_access_v1(jsonb) from public,anon,authenticated;
grant execute on function public.employee_access_v1(jsonb) to service_role;
