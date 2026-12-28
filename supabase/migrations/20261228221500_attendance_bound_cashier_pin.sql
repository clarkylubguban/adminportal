create function private.cashier_duty_v1(uid uuid) returns uuid language sql stable security definer set search_path='' as $$
 select a.id from public.admin_employee_attendance a
 join public.admin_users u on u.user_id=a.user_id and u.is_active and u.role='staff'
 join public.pos_staff_profiles s on s.user_id=u.user_id and s.active and s.role='CASHIER'
 where a.user_id=uid and a.attendance_date=(now() at time zone 'Asia/Manila')::date
 and a.clock_in_at<=now() and a.clock_out_at is null and a.status in ('present','late','incomplete')
 and exists(select from public.employee_temporary_access_grants g where g.employee_id=u.id and g.module_code='pos_sales' and g.revoked_at is null and g.starts_at<=now() and g.expires_at>now())
 limit 1
$$;
revoke all on function private.cashier_duty_v1(uuid) from public,anon,authenticated;
create table private.cashier_pin_sessions(
 device text primary key references private.employee_devices(token) on delete cascade,
 ticket text unique not null check(ticket ~ '^[a-f0-9]{64}$'),
 employee uuid not null, attendance uuid not null references public.admin_employee_attendance(id) on delete cascade,
 started timestamptz not null default clock_timestamp()
);
alter table private.cashier_pin_sessions enable row level security;
revoke all on private.cashier_pin_sessions from public,anon,authenticated;
create function private.end_cashier_pin_v1() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from private.cashier_pin_sessions where attendance=old.id;
 return new;
end $$;
revoke all on function private.end_cashier_pin_v1() from public,anon,authenticated;
create trigger end_cashier_pin after update of clock_out_at,clock_in_at,user_id on public.admin_employee_attendance
for each row when (new.clock_out_at is not null or new.clock_in_at is distinct from old.clock_in_at or new.user_id is distinct from old.user_id)
execute function private.end_cashier_pin_v1();
CREATE OR REPLACE FUNCTION public.get_pos_sales_effective_access()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_now timestamptz := now();
  v_employee public.admin_users%rowtype;
  v_grant public.employee_temporary_access_grants%rowtype;
begin
  if (select auth.uid()) is null then
    return jsonb_build_object(
      'allowed', false,
      'source', 'none',
      'expires_at', null,
      'grant_id', null
    );
  end if;

  select *
    into v_employee
  from public.admin_users
  where user_id = (select auth.uid())
    and is_active is true
  limit 1;

  if v_employee.id is null then
    return jsonb_build_object(
      'allowed', false,
      'source', 'none',
      'expires_at', null,
      'grant_id', null
    );
  end if;

  if lower(v_employee.role::text) in ('owner', 'admin') then
    return jsonb_build_object(
      'allowed', true,
      'source', 'permanent',
      'expires_at', null,
      'grant_id', null
    );
  end if;

  if lower(v_employee.role::text) <> 'staff' then
    return jsonb_build_object(
      'allowed', false,
      'source', 'none',
      'expires_at', null,
      'grant_id', null
    );
  end if;

  select *
    into v_grant
  from public.employee_temporary_access_grants
  where employee_id = v_employee.id
    and module_code = 'pos_sales'
    and starts_at <= v_now
    and v_now < expires_at
    and revoked_at is null
  order by (expires_at = 'infinity'::timestamptz) desc, expires_at asc
  limit 1;

  if v_grant.id is null or private.cashier_duty_v1(auth.uid()) is null then
    return jsonb_build_object(
      'allowed', false,
      'source', 'none',
      'expires_at', null,
      'grant_id', null
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'source', case when isfinite(v_grant.expires_at) then 'temporary' else 'assigned' end,
    'expires_at', case when isfinite(v_grant.expires_at) then v_grant.expires_at end,
    'grant_id', v_grant.id
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION private.m3b_current_pos_staff()
 RETURNS pos_staff_profiles
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
  select staff.*
  from public.pos_staff_profiles staff
  where staff.user_id = auth.uid()
    and staff.active is true and (staff.role <> 'CASHIER' or private.cashier_duty_v1(auth.uid()) is not null)
  limit 1
$function$
;
CREATE OR REPLACE FUNCTION private.m3b_is_active_pos_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
  select exists (
    select 1
    from public.pos_staff_profiles staff
    where staff.user_id = auth.uid()
      and staff.active is true and (staff.role <> 'CASHIER' or private.cashier_duty_v1(auth.uid()) is not null)
      and staff.role in ('OWNER', 'ADMIN', 'CASHIER')
  )
$function$
;
CREATE OR REPLACE FUNCTION private.m4_require_pos_staff()
 RETURNS pos_staff_profiles
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
declare
  staff public.pos_staff_profiles;
begin
  if auth.uid() is null then
    raise exception 'Authenticated POS actor is required' using errcode = '42501';
  end if;

  select * into staff
  from public.pos_staff_profiles
  where user_id = auth.uid()
    and active is true
  limit 1;

  if staff.id is null or (staff.role='CASHIER' and private.cashier_duty_v1(auth.uid()) is null) then
    raise exception 'Active POS staff profile is required' using errcode = '42501';
  end if;

  if staff.role not in ('OWNER', 'ADMIN', 'CASHIER') then
    raise exception 'POS shift role is not authorized' using errcode = '42501';
  end if;

  return staff;
end;
$function$
;
create function public.cashier_pin_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 dev text:=p->>'device'; tk text:=p->>'ticket'; uid uuid; duty uuid; br uuid; reg uuid;
 cmd text:=p->>'op'; arg jsonb:=coalesce(p->'args','{}'); fn text:=p->>'fn';
 lim int; offn int; x jsonb; who text;
begin
 if cmd in ('posCheck','posLaunch') then
   select employee into uid from private.employee_sessions where device=dev and token=p->>'session' and expires>now();
   duty:=private.cashier_duty_v1(uid);
 elsif cmd='posRun' then
   select employee,attendance into uid,duty from private.cashier_pin_sessions where device=dev and ticket=tk;
 else raise exception 'unsupported';end if;
 if uid is null or duty is null then return '{"error":"offDuty"}';end if;
 perform 1 from public.admin_employee_attendance where id=duty and user_id=uid and clock_out_at is null for share;
 if not found or private.cashier_duty_v1(uid) is distinct from duty then return '{"error":"offDuty"}';end if;
 select s.default_branch_id,u.display_name into br,who from public.pos_staff_profiles s join public.admin_users u using(user_id)
 join private.employee_devices d on d.token=dev and not d.pending and d.expires>now() and (d.linked_employee is null or d.linked_employee=uid)
 join private.employee_pins k on k.employee=s.user_id
 where s.user_id=uid and s.active and s.role='CASHIER' and u.role='staff' and u.is_active
 and (cmd<>'posRun' or exists(select from private.cashier_pin_sessions t where t.device=dev and t.ticket=tk and t.started>=k.changed_at and t.employee=uid));
 if br is null then return '{"error":"offDuty"}';end if;
 perform set_config('request.jwt.claim.sub',uid::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated')::text,true);
 if to_regprocedure('public.pos_assigned_register_v1()') is not null then reg:=public.pos_assigned_register_v1();
 else select id into reg from public.registers where active and branch_id=br and register_code='POS-01';end if;
 if reg is null then return '{"error":"offDuty"}';end if;
 if cmd='posCheck' then return '{"allowed":true}';end if;
 if cmd='posLaunch' then
   insert into private.cashier_pin_sessions(device,ticket,employee,attendance) values(dev,tk,uid,duty)
   on conflict(device) do update set ticket=excluded.ticket,employee=excluded.employee,attendance=excluded.attendance,started=clock_timestamp();
   return '{"allowed":true}';
 end if;
 lim:=least(250,greatest(1,coalesce((arg->>'limit')::int,250)));
 offn:=greatest(0,coalesce((arg->>'offset')::int,0));
 case fn
 when 'logout' then delete from private.cashier_pin_sessions where device=dev and ticket=tk;return '{"ok":true}';
 when 'identity' then return jsonb_build_object('id',uid,'name',who,'role','staff','isLoggedIn',true,'sharedAuth',true,'accessSource','attendance');
 when 'read:pos_staff_profiles' then return jsonb_build_object('default_branch_id',br,'role','CASHIER');
 when 'pos_assigned_register_v1' then return to_jsonb(reg);
 when 'read:customers' then
   return (select coalesce(jsonb_agg(to_jsonb(f)),'[]'::jsonb) from
    (select id,customer_reference,full_name,mobile_normalized from public.customers
     where active and archived_at is null and (
       mobile_normalized=arg->>'mobile_normalized' or
       ((arg->>'mobileSuffix')~'^[0-9]{4}$' and right(mobile_normalized,4)=arg->>'mobileSuffix') or
       (length(trim(arg->>'name')) between 2 and 120 and strpos(lower(full_name),lower(trim(arg->>'name')))>0))
     order by full_name,id limit 21) f);
 when 'read:registers' then return (select jsonb_build_object('id',id,'register_code',register_code) from public.registers where id=reg);
 when 'read:inventory_locations' then return (select jsonb_build_object('id',id) from public.inventory_locations where branch_id=br and location_code='RETAIL' and active);
 when 'pos_register_action_v1' then
   x:=arg->'args';
   if arg->>'action' in ('open_pos_shift','checkout_at_shift') and (x->>'p_register_id')::uuid is distinct from reg then raise insufficient_privilege;end if;
   if arg->>'action' in ('close_pos_shift','checkout_at_shift','record_cash_in','record_cash_out') and not exists(select from public.shifts sh where sh.id=(x->>'p_shift_id')::uuid and sh.register_id=reg and sh.opened_by_user_id=uid) then raise insufficient_privilege;end if;
   return public.pos_register_action_v1(arg->>'action',x);
 when 'pos_invoice_v1' then return public.pos_invoice_v1(arg->>'op',arg->'p');
 when 'pos_intake_v1' then return public.pos_intake_v1(arg->>'op',arg->'p');
 when 'pos_store_expenses_v1' then return public.pos_store_expenses_v1(arg->>'op',arg->'payload');
 when 'pos_cash_advance_v1' then return public.pos_cash_advance_v1(arg->>'op',arg->'payload');
 when 'pos_approvals_v1' then return public.pos_approvals_v1(arg->>'op',arg->'p');
 when 'pos_front_collections_v1' then return public.pos_front_collections_v1();
 when 'pos_retail_history_v1' then return public.pos_retail_history_v1();
 when 'file' then
   if (arg->>'bucket'='pos-designs' and arg->>'action'='upload' and trry_api.pos_design_access_v1(arg->>'path',true))
    or (arg->>'bucket'='pos-expense-receipts' and arg->>'action' in ('upload','download') and trry_api.pos_expense_file_v1(arg->>'path',arg->>'action'='upload'))
   then return '{"file":true}';end if;
   raise insufficient_privilege;
 when 'read:brands' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select id,name,brand_code,status from public.brands where status='active' order by id limit lim offset offn) z);
 when 'read:product_categories' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select id,name,code,active,archived_at from public.product_categories where active order by id limit lim offset offn) z);
 when 'read:products' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select id,name,product_code,brand_id,category_id,active,archived_at,sellable,readiness_status,product_type,eligible_channels from public.products where active and sellable and readiness_status='READY_FOR_SALE' and product_type='PHYSICAL' and 'POS'=any(eligible_channels) order by id limit lim offset offn) z);
 when 'read:product_variants' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select id,product_id,sku,global_sku,size,color,selling_price,active,archived_at from public.product_variants where active order by id limit lim offset offn) z);
 when 'read:product_variant_barcodes' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select id,variant_id,code,active,is_primary from public.product_variant_barcodes where active order by id limit lim offset offn) z);
 when 'read:product_images' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select id,product_id,public_url,is_primary,position from public.product_images where active and archived_at is null order by id limit lim offset offn) z);
 when 'read:v_inventory_sellable' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select variant_id,quantity_on_hand,reserved_quantity,sellable_quantity from public.v_inventory_sellable where location_code='RETAIL' and branch_id=br order by variant_id limit lim offset offn) z);
 when 'read:cash_movements' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select m.id,m.shift_id,m.movement_reference,m.amount,m.movement_type,m.direction,m.actor_user_id,m.created_at,m.reason,m.idempotency_key from public.cash_movements m join public.shifts sh on sh.id=m.shift_id where sh.opened_by_user_id=uid and sh.branch_id=br and m.shift_id=(arg->>'shift_id')::uuid order by m.created_at desc,m.id limit lim offset offn) z);
 when 'read:sales' then return (select coalesce(jsonb_agg(to_jsonb(z)),'[]'::jsonb) from
 (select s.id,s.sale_reference,s.actor_user_id,s.completed_at,s.customer_name_snapshot,s.status,s.total,s.shift_id,
 (select jsonb_agg(to_jsonb(r)) from (select receipt_number from public.receipts where sale_id=s.id) r) receipts,
 (select jsonb_agg(to_jsonb(r)) from (select method,cash_tendered,change_amount,payment_reference from public.payments where sale_id=s.id) r) payments,
 (select jsonb_agg(to_jsonb(r)) from (select reversal_reference,reversal_type,external_reference,reason,amount,method,processed_shift_id,created_at from public.payment_reversals where sale_id=s.id) r) payment_reversals,
 (select jsonb_agg(to_jsonb(l)) from (select sl.id,sl.product_id,sl.product_name_snapshot,sl.color_snapshot,sl.size_snapshot,sl.quantity,sl.sku_snapshot,sl.unit_price,sl.line_total,
 (select jsonb_agg(to_jsonb(ret)) from (select quantity,line_refund_total from public.sale_return_lines where original_sale_line_id=sl.id) ret) sale_return_lines
 from public.sale_lines sl where sl.sale_id=s.id) l) sale_lines
 from public.sales s where s.archived_at is null and s.branch_id=br and (not(arg?'idempotency_key') or (s.idempotency_key=arg->>'idempotency_key' and s.actor_user_id=uid))
 and (not(arg?'gte') or s.completed_at>=(arg->>'gte')::timestamptz) and (not(arg?'lt') or s.completed_at<(arg->>'lt')::timestamptz)
 and (not(arg?'status') or s.status='COMPLETED') order by s.completed_at desc,s.id limit lim offset offn) z);
 else raise insufficient_privilege;
 end case;
end $$;
revoke all on function public.cashier_pin_v1(jsonb) from public,anon,authenticated;
grant execute on function public.cashier_pin_v1(jsonb) to service_role;
create function private.cashier_login_switch_v1() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from private.cashier_pin_sessions where device=new.device and employee<>new.employee;
 return new;
end $$;
revoke all on function private.cashier_login_switch_v1() from public,anon,authenticated;
create trigger cashier_login_switch after insert on private.employee_sessions for each row execute function private.cashier_login_switch_v1();