-- A single store display. Only the server can submit browser identities.
create table private.attendance_displays(
 singleton boolean primary key default true check(singleton),
 pairing text not null check(pairing ~ '^[a-f0-9]{16}$'),
 device text check(device ~ '^[a-f0-9]{64}$'),
 issuer uuid not null, approved_at timestamptz not null default clock_timestamp(),
 last_code uuid, issued_at timestamptz
);
alter table private.attendance_displays enable row level security;
revoke all on private.attendance_displays from public,anon,authenticated;
create function public.attendance_display_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 op text:=p->>'op'; actor uuid:=(p->>'actor')::uuid;
 d private.attendance_displays; t timestamptz; c uuid;
begin
 if op in ('displayApprove','displayRevoke','displayStatus') then
   if not exists(select from public.admin_users where user_id=actor and is_active and role='owner') then
     raise exception 'Owner required';
   end if;
   if op='displayStatus' then
     return jsonb_build_object('enabled',exists(select from private.attendance_displays));
   end if;
   perform pg_advisory_xact_lock(hashtextextended('attendance_display_v1',0));
   delete from private.attendance_displays returning * into d;
   delete from private.employee_shop_codes where token=d.last_code;
   if op='displayApprove' then
     insert into private.attendance_displays(pairing,issuer) values(p->>'pairing',actor);
   end if;
   return jsonb_build_object('enabled',op='displayApprove');
 end if;
 if op is distinct from 'displayRead' or coalesce(p->>'device','') !~ '^[a-f0-9]{64}$' then
   raise exception 'Invalid display';
 end if;
 select * into d from private.attendance_displays where pairing=p->>'pairing' for update;
 if not found or (d.device is not null and d.device<>p->>'device') or
    not exists(select from public.admin_users where user_id=d.issuer and is_active and role='owner') then
   return '{"paired":false}';
 end if;
 t:=clock_timestamp();
 if d.last_code is not null and d.issued_at>t-interval '30 seconds' then
   return jsonb_build_object('code','TRRY1:'||d.last_code::text,'ms',ceil(30000-extract(epoch from t-d.issued_at)*1000));
 end if;
 delete from private.employee_shop_codes where expires<=t or token=d.last_code;
 insert into private.employee_shop_codes(issuer,expires) values(d.issuer,t+interval '35 seconds') returning token into c;
 update private.attendance_displays set device=p->>'device',last_code=c,issued_at=t where singleton;
 return jsonb_build_object('code','TRRY1:'||c::text,'ms',30000);
end $$;
revoke all on function public.attendance_display_v1(jsonb) from public,anon,authenticated;
grant execute on function public.attendance_display_v1(jsonb) to service_role;
