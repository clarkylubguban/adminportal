-- PIN-only punches are available only from the existing owner-approved shop display.
alter table private.attendance_displays
 add column pin_failures integer not null default 0,
 add column pin_blocked_until timestamptz,
 add column pin_session text,
 add column pin_employee uuid,
 add column pin_issued_at timestamptz,
 add column pin_expires timestamptz;

alter table private.employee_scan_log
 add column method text not null default 'qr' check(method in ('qr','shop_pc_pin')),
 add column display_device text;

create function public.attendance_display_pin_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 op text:=p->>'op'; d private.attendance_displays; uid uuid; employee_name text;
 punch_token uuid; result jsonb; punch_action text:=p->>'action'; now_at timestamptz:=clock_timestamp();
begin
 if op is null or op not in ('displayPinLogin','displayPinPunch','displayPinLock') or
    coalesce(p->>'device','') !~ '^[a-f0-9]{64}$' or
    coalesce(p->>'session','') !~ '^[a-f0-9]{64}$' then return '{"error":"denied"}'; end if;
 select * into d from private.attendance_displays
 where pairing=p->>'pairing' and device=p->>'device' for update;
 if not found or not exists(select from public.admin_users where user_id=d.issuer and is_active and role='owner')
 then return '{"error":"displayDevice"}';end if;

 if op='displayPinLogin' then
   if d.pin_blocked_until>now_at then return '{"error":"wait"}';end if;
   if coalesce(p->>'digest','') !~ '^[a-f0-9]{64}$' then return '{"error":"invalid"}';end if;
   select k.employee,coalesce(u.display_name,u.email) into uid,employee_name
   from private.employee_pins k join public.admin_users u on u.user_id=k.employee
   where k.digest=p->>'digest' and u.is_active and u.role='staff' for share of k,u;
   if uid is null then
     update private.attendance_displays set
       pin_failures=(pin_failures+1)%5,
       pin_blocked_until=case when pin_failures>=4 then now_at+interval '5 minutes' else null end,
       pin_session=null,pin_employee=null,pin_issued_at=null,pin_expires=null where singleton;
     return '{"error":"invalid"}';
   end if;
   update private.attendance_displays set pin_failures=0,pin_blocked_until=null,
     pin_session=p->>'session',pin_employee=uid,pin_issued_at=now_at,
     pin_expires=now_at+interval '90 seconds' where singleton;
 else
   if d.pin_session is distinct from p->>'session' then return '{"error":"expired"}';end if;
   if op='displayPinLock' then
     update private.attendance_displays set pin_session=null,pin_employee=null,pin_issued_at=null,pin_expires=null where singleton;
     return '{"ok":true}';
   end if;
   if d.pin_expires is null or d.pin_expires<=now_at then return '{"error":"expired"}';end if;
   if punch_action not in ('clock_in','clock_out') or punch_action is null then return '{"error":"denied"}';end if;
   select k.employee,coalesce(u.display_name,u.email) into uid,employee_name
     from private.employee_pins k join public.admin_users u on u.user_id=k.employee
     where k.employee=d.pin_employee and k.changed_at<=d.pin_issued_at and u.is_active and u.role='staff'
     for share of k,u;
   if uid is null then return '{"error":"expired"}';end if;
 end if;
 perform set_config('request.jwt.claim.sub',uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 if op='displayPinLogin' then
   result:=public.employee_shift_v2('{"p_action":"read"}');
   return jsonb_build_object('ok',true,'name',employee_name,'shift',result->'shift','tasks',coalesce(result->'tasks','[]'::jsonb));
 end if;
 -- Same QR punch guard and attendance/payroll/POS time-out trigger.
 -- Validation code is private to this transaction, never sent to the browser.
 insert into private.employee_shop_codes(issuer,expires)
 values(d.issuer,clock_timestamp()+interval '35 seconds') returning token into punch_token;
 result:=public.employee_shift_v2(jsonb_build_object('p_action',punch_action,'qr','TRRY1:'||punch_token::text));
 update private.employee_scan_log l set method='shop_pc_pin',display_device=d.device
   where l.employee=uid and l.token=punch_token;
 if not found then raise exception 'Attendance was not recorded';end if;
 delete from private.employee_shop_codes c where c.token=punch_token;
 update private.attendance_displays set pin_session=null,pin_employee=null,pin_issued_at=null,pin_expires=null where singleton;
 return jsonb_build_object('ok',true,'shift',result->'shift');
end $$;
revoke all on function public.attendance_display_pin_v1(jsonb) from public,anon,authenticated;
grant execute on function public.attendance_display_pin_v1(jsonb) to service_role;
