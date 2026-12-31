do $guard$ begin
 if pg_get_functiondef('private.employee_shift_v2(jsonb)'::regprocedure) is distinct from $expected$CREATE OR REPLACE FUNCTION private.employee_shift_v2(p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid();
 target uuid:=coalesce((p->>'p_employee')::uuid,actor);
 op text:=coalesce(p->>'p_action','read');
 dt date:=(p->>'p_from')::date;
 finish date; cutoff date;
 d jsonb; dayrow jsonb; summary jsonb; saved jsonb; item jsonb;
 st time; en time; bs time; be time; rec record; decision record;
 shift_a timestamp; shift_b timestamp; pause_a timestamp; pause_b timestamp; arrived timestamp; departed timestamp;
 enriched jsonb:='[]'; ot_min int; ot_total numeric:=0; ot_count int:=0; late_total int:=0; early_total int:=0;
 gross numeric:=0; pay numeric; pending int:=0; closed int:=0;
 amt numeric; total numeric:=0; due numeric:=0;
 lines jsonb:='[]'; adv record; owner_name text;
begin
 if actor is null or not public.is_active_admin_user() or
   (target<>actor and not public.is_active_admin_user(array['admin','owner'])) then
   raise exception 'Employee access denied';
 end if;
 if op='release_payroll' and not public.is_active_admin_user(array['owner']) then
   raise exception 'Owner access required';
 end if;
 if op<>'read' then perform pg_advisory_xact_lock(hashtextextended(target::text,0)); end if;
 if op in ('schedule','ot') and not public.is_active_admin_user(array['owner']) then raise exception 'Owner access required'; end if;
 if op='schedule' then
   st:=(p->>'start')::time; en:=(p->>'end')::time;
   bs:=nullif(p->>'breakStart','')::time; be:=nullif(p->>'breakEnd','')::time;
   if st is null or en is null or st>=en or (bs is null)<>(be is null)
     or (bs is not null and (bs<=st or be>=en or bs>=be)) then raise exception 'Check shift and break times'; end if;
   insert into public.admin_employee_shift_defaults(user_id,shift_start,shift_end,break_start,break_end,timezone,updated_by)
   values(target,st,en,bs,be,'Asia/Manila',actor)
   on conflict(user_id) do update set shift_start=st,shift_end=en,break_start=bs,break_end=be,timezone='Asia/Manila',updated_by=actor,updated_at=now();
 end if;
 d:=public.employee_shift_v1(target,dt,null,case when op in ('schedule','ot','release_payroll') then 'read' else op end,
    (p->>'p_rate')::numeric,p->>'p_basis',(p->>'p_effective')::date);
 d:=d||jsonb_build_object('schedule',(select jsonb_build_object('start',to_char(shift_start,'HH24:MI'),'end',to_char(shift_end,'HH24:MI'),
   'breakStart',to_char(break_start,'HH24:MI'),'breakEnd',to_char(break_end,'HH24:MI')) from public.admin_employee_shift_defaults where user_id=target));
 cutoff:=(d->>'start')::date;
 finish:=(d->>'end')::date;
 if extract(day from cutoff) not in (1,16) then raise exception 'Invalid cutoff'; end if;
 select snapshot into saved from private.employee_payroll_releases where employee=target and private.employee_payroll_releases.cutoff=(d->>'start')::date;
 if saved is not null then
   if op in ('review','ot') then raise exception 'Payroll already confirmed'; end if;
   if (d->>'canPay')::boolean then return d||jsonb_build_object('payroll',saved); end if;
 end if;
 for dayrow in select value from jsonb_array_elements(nullif(d->'days','null')) loop
   select * into strict rec from public.admin_employee_attendance where user_id=target and attendance_date=(dayrow->>'date')::date;
   shift_a:=rec.attendance_date+rec.shift_start; shift_b:=rec.attendance_date+rec.shift_end;
   pause_a:=rec.attendance_date+rec.break_start; pause_b:=rec.attendance_date+rec.break_end;
   arrived:=rec.clock_in_at at time zone 'Asia/Manila'; departed:=rec.clock_out_at at time zone 'Asia/Manila';
   ot_min:=case when arrived is not null and shift_b is not null then private.shift_minutes(greatest(shift_b,arrived),departed,null,null) else 0 end;
   dayrow:=dayrow||jsonb_build_object(
     'late',case when shift_b is null or arrived is null then 0 else private.shift_minutes(shift_a,least(shift_b,arrived),pause_a,pause_b) end,
     'early',case when shift_a is null or departed is null then 0 else private.shift_minutes(greatest(shift_a,departed),shift_b,pause_a,pause_b) end,
     'ot',ot_min,'worked',private.shift_minutes(arrived,departed,pause_a,pause_b));
   if op='ot' and dayrow->>'date'=p->>'date' then
     if ot_min=0 or (dayrow->>'reviewKey') is distinct from (p->>'key') or p->>'key' is null
       or (p->>'minutes')::int>ot_min then raise exception 'Refresh and verify overtime'; end if;
     insert into private.shift_ot_reviews(attendance_id,punch_in,punch_out,minutes,amount,reviewed_by)
     values(rec.id,rec.clock_in_at,rec.clock_out_at,(p->>'minutes')::int,(p->>'amount')::numeric,actor);
     op:='ot_saved';
   end if;
   if ot_min>0 and (d->>'canPay')::boolean then
     select minutes,amount into decision from private.shift_ot_reviews where attendance_id=rec.id
       and punch_in=rec.clock_in_at and punch_out=rec.clock_out_at and minutes<=ot_min order by revision desc limit 1;
     if not found then ot_count:=ot_count+1;
     else
       ot_total:=ot_total+decision.amount;
       dayrow:=dayrow||jsonb_build_object('otApproved',decision.minutes,'otPay',decision.amount);
     end if;
   end if;
   enriched:=enriched||jsonb_build_array(dayrow);
   late_total:=late_total+(dayrow->>'late')::int;
   early_total:=early_total+(dayrow->>'early')::int;
 end loop;
 if op='ot' then raise exception 'Overtime record not found'; end if;
 d:=d||jsonb_build_object('days',enriched);
 if not (d->>'canPay')::boolean then return d; end if;
 for dayrow in select value from jsonb_array_elements(nullif(d->'days','null')) loop
   if dayrow->>'in' is null then continue; end if;
   if (dayrow->>'out') is null or (dayrow->>'out')::timestamptz <= (dayrow->>'in')::timestamptz then
      pending:=pending+1; continue;
   end if;
   pay:=(dayrow->>'approved')::numeric;
   if pay is null and (dayrow->>'fullDay')::boolean then
     select amount into pay from private.employee_pay_rates where employee=target
       and effective<=(dayrow->>'date')::date order by effective desc,revision desc limit 1;
   end if;
   if pay is null then pending:=pending+1;
   else gross:=gross+pay; closed:=closed+1; end if;
 end loop;
 gross:=gross+ot_total;
 pending:=pending+ot_count;
 if op='release_payroll' then
   if finish>(d->>'today')::date or pending>0 or closed=0 then raise exception 'Complete the cutoff and review all shifts first'; end if;
   perform 1 from private.cash_advances where employee_id=target and status='Released' order by id for update;
 end if;
 for adv in
   select c.id,c.reference,c.amount-c.repaid as balance,c.version,min(e.happened_at) as released
   from private.cash_advances c join private.cash_advance_events e on e.advance_id=c.id and e.action in ('release','historical_release')
   where c.employee_id=target and c.status='Released' and c.amount>c.repaid
     and e.happened_at<((finish+1)::timestamp at time zone 'Asia/Manila') and e.happened_at<=now()
   group by c.id order by released,c.id
 loop
   due:=due+adv.balance;
   amt:=least(gross-total,adv.balance);
   if amt>0 then
     lines:=lines||jsonb_build_array(jsonb_build_object('ref',adv.reference,'amount',amt,'version',adv.version));
     total:=total+amt;
   end if;
 end loop;
 summary:=jsonb_build_object('start',cutoff,'end',finish,'gross',gross,'base',gross-ot_total,'overtime',ot_total,'otPending',ot_count,
  'late',late_total,'early',early_total,'records',(select coalesce(jsonb_agg(value-'reviewKey' order by value->>'date'),'[]') from jsonb_array_elements(enriched)),'employee',target,
  'name',(select coalesce(display_name,email) from public.admin_users where user_id=target),'deduction',total,'net',gross-total,
  'due',due,'remaining',due-total,'lines',lines,'pending',pending,'days',closed,'confirmed',false);
 if op='release_payroll' then
   if p->'snapshot' is distinct from summary then raise exception 'Pay or CA changed. Refresh and confirm again.'; end if;
   if total>0 then
     select display_name into owner_name from public.pos_staff_profiles where user_id=actor and active and role='OWNER';
     if owner_name is null then raise exception 'Active owner POS profile required for CA settlement'; end if;
   end if;
   for item in select value from jsonb_array_elements(lines) loop
     amt:=(item->>'amount')::numeric;
     update private.cash_advances set repaid=repaid+amt,version=version+1,
       status=case when repaid+amt=amount then 'Paid' else 'Released' end
       where reference=item->>'ref' and employee_id=target and status='Released' and version=(item->>'version')::int
       returning id into adv;
     if not found then raise exception 'CA changed. Refresh and confirm again.'; end if;
     insert into private.cash_advance_events(request_key,advance_id,actor_id,actor_name,action,note,amount)
       values(gen_random_uuid(),adv.id,actor,owner_name,'payroll','Payroll deduction '||cutoff||' to '||finish,amt);
   end loop;
   summary:=summary||jsonb_build_object('confirmed',true,'confirmedAt',now());
   insert into private.employee_payroll_releases(employee,cutoff,confirmed_by,snapshot)
     values(target,cutoff,actor,summary);
 end if;
 return d||jsonb_build_object('payroll',summary);
end $function$
$expected$ then raise exception 'Payroll definition changed'; end if;
end $guard$;
create table private.employee_early_payroll (
 employee uuid not null references public.admin_users(user_id),
 cutoff date not null, recorded_by uuid not null references public.admin_users(user_id),
 recorded_at timestamptz not null default now(), snapshot jsonb not null,
 primary key(employee,cutoff), check ((snapshot#>>'{earlyOffer,amount}')::numeric>0)
);
alter table private.employee_early_payroll enable row level security;
revoke all on private.employee_early_payroll from public,anon,authenticated;
CREATE OR REPLACE FUNCTION private.employee_shift_v2(p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid();
 target uuid:=coalesce((p->>'p_employee')::uuid,actor);
 op text:=coalesce(p->>'p_action','read');
 dt date:=(p->>'p_from')::date;
 finish date; cutoff date;
 d jsonb; dayrow jsonb; summary jsonb; saved jsonb; item jsonb;
 st time; en time; bs time; be time; rec record; decision record;
 shift_a timestamp; shift_b timestamp; pause_a timestamp; pause_b timestamp; arrived timestamp; departed timestamp;
 enriched jsonb:='[]'; ot_min int; ot_total numeric:=0; ot_count int:=0; late_total int:=0; early_total int:=0;
 gross numeric:=0; pay numeric; pending int:=0; closed int:=0;
 amt numeric; total numeric:=0; due numeric:=0;
 early_receipt jsonb; early_rate numeric; early_net numeric; paid numeric:=0;
 lines jsonb:='[]'; adv record; owner_name text;
begin
 if actor is null or not public.is_active_admin_user() or
   (target<>actor and not public.is_active_admin_user(array['admin','owner'])) then
   raise exception 'Employee access denied';
 end if;
 if op in ('early_payroll','release_payroll') and not public.is_active_admin_user(array['owner']) then
   raise exception 'Owner access required';
 end if;
 if op<>'read' then perform pg_advisory_xact_lock(hashtextextended(target::text,0)); end if;
 if op in ('schedule','ot') and not public.is_active_admin_user(array['owner']) then raise exception 'Owner access required'; end if;
 if op='schedule' then
   st:=(p->>'start')::time; en:=(p->>'end')::time;
   bs:=nullif(p->>'breakStart','')::time; be:=nullif(p->>'breakEnd','')::time;
   if st is null or en is null or st>=en or (bs is null)<>(be is null)
     or (bs is not null and (bs<=st or be>=en or bs>=be)) then raise exception 'Check shift and break times'; end if;
   insert into public.admin_employee_shift_defaults(user_id,shift_start,shift_end,break_start,break_end,timezone,updated_by)
   values(target,st,en,bs,be,'Asia/Manila',actor)
   on conflict(user_id) do update set shift_start=st,shift_end=en,break_start=bs,break_end=be,timezone='Asia/Manila',updated_by=actor,updated_at=now();
 end if;
 d:=public.employee_shift_v1(target,dt,null,case when op in ('schedule','ot','release_payroll','early_payroll') then 'read' else op end,
    (p->>'p_rate')::numeric,p->>'p_basis',(p->>'p_effective')::date);
 d:=d||jsonb_build_object('schedule',(select jsonb_build_object('start',to_char(shift_start,'HH24:MI'),'end',to_char(shift_end,'HH24:MI'),
   'breakStart',to_char(break_start,'HH24:MI'),'breakEnd',to_char(break_end,'HH24:MI')) from public.admin_employee_shift_defaults where user_id=target));
 cutoff:=(d->>'start')::date;
 finish:=(d->>'end')::date;
 if extract(day from cutoff) not in (1,16) then raise exception 'Invalid cutoff'; end if;
 select snapshot into saved from private.employee_payroll_releases where employee=target and private.employee_payroll_releases.cutoff=(d->>'start')::date;
 if op='early_payroll' and saved is not null then raise exception 'Payroll already confirmed'; end if;
 if saved is not null then
   if op in ('review','ot') then raise exception 'Payroll already confirmed'; end if;
   if (d->>'canPay')::boolean then return d||jsonb_build_object('payroll',saved); end if;
 end if;
 if op in ('early_payroll','release_payroll') then
   perform 1 from public.admin_employee_attendance where user_id=target and attendance_date between cutoff and finish order by attendance_date for update;
 end if;
 for dayrow in select value from jsonb_array_elements(nullif(d->'days','null')) loop
   select * into strict rec from public.admin_employee_attendance where user_id=target and attendance_date=(dayrow->>'date')::date;
   shift_a:=rec.attendance_date+rec.shift_start; shift_b:=rec.attendance_date+rec.shift_end;
   pause_a:=rec.attendance_date+rec.break_start; pause_b:=rec.attendance_date+rec.break_end;
   arrived:=rec.clock_in_at at time zone 'Asia/Manila'; departed:=rec.clock_out_at at time zone 'Asia/Manila';
   ot_min:=case when arrived is not null and shift_b is not null then private.shift_minutes(greatest(shift_b,arrived),departed,null,null) else 0 end;
   dayrow:=dayrow||jsonb_build_object(
     'late',case when shift_b is null or arrived is null then 0 else private.shift_minutes(shift_a,least(shift_b,arrived),pause_a,pause_b) end,
     'early',case when shift_a is null or departed is null then 0 else private.shift_minutes(greatest(shift_a,departed),shift_b,pause_a,pause_b) end,
     'ot',ot_min,'worked',private.shift_minutes(arrived,departed,pause_a,pause_b));
   if op='ot' and dayrow->>'date'=p->>'date' then
     if ot_min=0 or (dayrow->>'reviewKey') is distinct from (p->>'key') or p->>'key' is null
       or (p->>'minutes')::int>ot_min then raise exception 'Refresh and verify overtime'; end if;
     insert into private.shift_ot_reviews(attendance_id,punch_in,punch_out,minutes,amount,reviewed_by)
     values(rec.id,rec.clock_in_at,rec.clock_out_at,(p->>'minutes')::int,(p->>'amount')::numeric,actor);
     op:='ot_saved';
   end if;
   if ot_min>0 and (d->>'canPay')::boolean then
     select minutes,amount into decision from private.shift_ot_reviews where attendance_id=rec.id
       and punch_in=rec.clock_in_at and punch_out=rec.clock_out_at and minutes<=ot_min order by revision desc limit 1;
     if not found then ot_count:=ot_count+1;
     else
       ot_total:=ot_total+decision.amount;
       dayrow:=dayrow||jsonb_build_object('otApproved',decision.minutes,'otPay',decision.amount);
     end if;
   end if;
   enriched:=enriched||jsonb_build_array(dayrow);
   late_total:=late_total+(dayrow->>'late')::int;
   early_total:=early_total+(dayrow->>'early')::int;
 end loop;
 if op='ot' then raise exception 'Overtime record not found'; end if;
 d:=d||jsonb_build_object('days',enriched);
 if not (d->>'canPay')::boolean then return d; end if;
 for dayrow in select value from jsonb_array_elements(nullif(d->'days','null')) loop
   if dayrow->>'in' is null then continue; end if;
   if (dayrow->>'out') is null or (dayrow->>'out')::timestamptz <= (dayrow->>'in')::timestamptz then
      pending:=pending+1; continue;
   end if;
   pay:=(dayrow->>'approved')::numeric;
   if pay is null and (dayrow->>'fullDay')::boolean then
     select amount into pay from private.employee_pay_rates where employee=target
       and effective<=(dayrow->>'date')::date order by effective desc,revision desc limit 1;
   end if;
   if pay is null then pending:=pending+1;
   else gross:=gross+pay; closed:=closed+1; end if;
 end loop;
 gross:=gross+ot_total;
 pending:=pending+ot_count;
 if op='release_payroll' then
   if finish>(d->>'today')::date or pending>0 or closed=0 then raise exception 'Complete the cutoff and review all shifts first'; end if;
 end if;
 if op in ('early_payroll','release_payroll') then
   perform 1 from private.cash_advances where employee_id=target and status='Released' order by id for update;
 end if;
 for adv in
   select c.id,c.reference,c.amount-c.repaid as balance,c.version,min(e.happened_at) as released
   from private.cash_advances c join private.cash_advance_events e on e.advance_id=c.id and e.action in ('release','historical_release')
   where c.employee_id=target and c.status='Released' and c.amount>c.repaid
     and e.happened_at<((finish+1)::timestamp at time zone 'Asia/Manila') and e.happened_at<=now()
   group by c.id order by released,c.id
 loop
   due:=due+adv.balance;
   amt:=least(gross-total,adv.balance);
   if amt>0 then
     lines:=lines||jsonb_build_array(jsonb_build_object('ref',adv.reference,'amount',amt,'version',adv.version));
     total:=total+amt;
   end if;
 end loop;
 summary:=jsonb_build_object('start',cutoff,'end',finish,'gross',gross,'base',gross-ot_total,'overtime',ot_total,'otPending',ot_count,
  'late',late_total,'early',early_total,'records',(select coalesce(jsonb_agg(value-'reviewKey' order by value->>'date'),'[]') from jsonb_array_elements(enriched)),'employee',target,
  'name',(select coalesce(display_name,email) from public.admin_users where user_id=target),'deduction',total,'net',gross-total,
  'due',due,'remaining',due-total,'lines',lines,'pending',pending,'days',closed,'confirmed',false);
 select e.snapshot into early_receipt from private.employee_early_payroll e
 where e.employee=target and e.cutoff=(d->>'start')::date;
 if early_receipt is null and finish=(d->>'today')::date and (d->>'owner')::boolean
    and d#>>'{shift,in}' is not null and d#>>'{shift,out}' is null
    and d#>>'{shift,status}'='present' and (d#>>'{shift,in}')::timestamptz<=now()
    and pending>=1 then
   select amount into early_rate from private.employee_pay_rates
     where employee=target and effective<=finish and basis='daily' order by effective desc,revision desc limit 1;
   early_net:=gross+early_rate-due;
   if early_net>0 then
     summary:=summary||jsonb_build_object('earlyOffer',jsonb_build_object(
       'rate',early_rate,'amount',early_net,'excluded',pending-1,'ca',due));
   end if;
 end if;
 if op='early_payroll' then
   if early_receipt is not null or not (summary ? 'earlyOffer') or p->'snapshot' is distinct from summary then
     raise exception 'Early release unavailable or changed. Refresh payroll before paying.';
   end if;
   early_receipt:=summary||jsonb_build_object('recordedAt',now());
   insert into private.employee_early_payroll(employee,cutoff,recorded_by,snapshot)
     values(target,cutoff,actor,early_receipt);
   summary:=summary-'earlyOffer';
 end if;
 if early_receipt is not null then
   paid:=(early_receipt#>>'{earlyOffer,amount}')::numeric;
   summary:=summary||jsonb_build_object('paidEarly',paid,'paidAt',early_receipt->'recordedAt',
     'balanceDue',case when pending=0 then gross-total-paid end);
 end if;
 if op='release_payroll' then
   if paid>0 and (p->>'ackEarly')::numeric is distinct from paid then raise exception 'Review early payment before closing payroll'; end if;
   if paid>gross-total and p->>'creditReview' is distinct from 'manual' then raise exception 'Review excess payment first'; end if;
   if p->'snapshot' is distinct from summary then raise exception 'Pay or CA changed. Refresh and confirm again.'; end if;
   if total>0 then
     select display_name into owner_name from public.pos_staff_profiles where user_id=actor and active and role='OWNER';
     if owner_name is null then raise exception 'Active owner POS profile required for CA settlement'; end if;
   end if;
   for item in select value from jsonb_array_elements(lines) loop
     amt:=(item->>'amount')::numeric;
     update private.cash_advances set repaid=repaid+amt,version=version+1,
       status=case when repaid+amt=amount then 'Paid' else 'Released' end
       where reference=item->>'ref' and employee_id=target and status='Released' and version=(item->>'version')::int
       returning id into adv;
     if not found then raise exception 'CA changed. Refresh and confirm again.'; end if;
     insert into private.cash_advance_events(request_key,advance_id,actor_id,actor_name,action,note,amount)
       values(gen_random_uuid(),adv.id,actor,owner_name,'payroll','Payroll deduction '||cutoff||' to '||finish,amt);
   end loop;
   summary:=summary||jsonb_build_object('confirmed',true,'confirmedAt',now());
   insert into private.employee_payroll_releases(employee,cutoff,confirmed_by,snapshot)
     values(target,cutoff,actor,summary);
 end if;
 return d||jsonb_build_object('payroll',summary);
end $function$
;