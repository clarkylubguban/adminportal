-- A shop display may serve multiple people. Each staff member may use
-- a code once, for one direction only. Server time determines the shift date.
create table private.employee_shop_codes(
 token uuid primary key default gen_random_uuid(),
 issuer uuid not null, expires timestamptz not null
);
create index employee_shop_expiry on private.employee_shop_codes(expires);
create table private.employee_scan_log(
 employee uuid not null, token uuid not null, action text not null check(action in ('clock_in','clock_out')),
 scanned_at timestamptz not null default clock_timestamp(), issuer uuid not null,
 primary key(employee,token)
);
alter table private.employee_shop_codes enable row level security;
alter table private.employee_scan_log enable row level security;
revoke all on private.employee_shop_codes,private.employee_scan_log from public,anon,authenticated;

create function public.employee_shop_qr_v1(p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare code uuid;
begin
 if auth.uid() is null or public.is_active_admin_user(array['owner','admin']) is not true then
   raise exception 'Shop display access denied';
 end if;
 delete from private.employee_shop_codes where expires<=clock_timestamp();
 insert into private.employee_shop_codes(issuer,expires)
 values(auth.uid(),clock_timestamp()+interval '45 seconds') returning token into code;
 return jsonb_build_object('code','TRRY1:'||code::text);
end $$;
revoke all on function public.employee_shop_qr_v1(jsonb) from public,anon;
grant execute on function public.employee_shop_qr_v1(jsonb) to authenticated;

-- Keep the existing payroll and clock implementations behind a staff scan check.
alter function public.employee_shift_v2(jsonb) set schema private;
revoke all on function private.employee_shift_v2(jsonb) from public,anon,authenticated;
revoke execute on function public.employee_shift_v1 from public,anon,authenticated;
revoke execute on function public.clock_employee_attendance(text,text) from public,anon,authenticated;

create function public.employee_shift_v2(p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); op text:=p->>'p_action'; code uuid; issued_by uuid;
 punch public.admin_employee_attendance; result jsonb;
begin
 if op in ('clock_in','clock_out') and public.is_active_admin_user(array['owner','admin']) is not true then
   if actor is null or public.is_active_admin_user(array['staff']) is not true or
      coalesce((p->>'p_employee')::uuid,actor)<>actor then raise exception 'Employee access denied';end if;
   perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
   select c.token,c.issuer into code,issued_by from private.employee_shop_codes c
     join public.admin_users u on u.user_id=c.issuer and u.is_active and u.role in ('admin','owner')
     where 'TRRY1:'||c.token::text=p->>'qr' and c.expires>clock_timestamp() for share of c;
   if code is null then raise exception 'Scan the current shop QR';end if;
   if exists(select from private.employee_scan_log where employee=actor and token=code) then
     raise exception 'Already scanned. Wait for the next shop QR';
   end if;
   select * into punch from public.admin_employee_attendance where user_id=actor
    and attendance_date=(now() at time zone 'Asia/Manila')::date for update;
   if punch.clock_out_at is not null or (op='clock_in' and punch.clock_in_at is not null)
      or (op='clock_out' and punch.clock_in_at is null) then raise exception 'Shift changed. Refresh attendance';end if;
   result:=private.employee_shift_v2(p-'qr');
   if result#>>array['shift',case op when 'clock_in' then 'in' else 'out' end] is null then
     raise exception 'Attendance was not recorded';
   end if;
   insert into private.employee_scan_log(employee,token,action,issuer) values(actor,code,op,issued_by);
   return result;
 end if;
 return private.employee_shift_v2(p);
end $$;
revoke all on function public.employee_shift_v2(jsonb) from public,anon;
grant execute on function public.employee_shift_v2(jsonb) to authenticated;

-- Resolve the active staff identity using the existing PIN + browser session.
create function public.employee_pin_scan_v1(p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare login jsonb;
begin
 if p->>'op' is distinct from 'shift' or coalesce(p->>'action','') not in ('clock_in','clock_out') then
   raise exception 'Invalid scan';
 end if;
 login:=public.employee_access_v1(jsonb_build_object('op','shift','session',p->>'session','device',p->>'device'));
 if login ? 'error' then return login;end if;
 if (login->>'employee')::uuid is distinct from auth.uid() then raise exception 'Employee access denied';end if;
 return public.employee_shift_v2(jsonb_build_object('p_action',p->>'action','qr',p->>'qr','p_from',p->>'start'));
end $$;
revoke all on function public.employee_pin_scan_v1(jsonb) from public,anon,authenticated;
grant execute on function public.employee_pin_scan_v1(jsonb) to service_role;
