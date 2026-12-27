create table private.employee_payroll_releases (
 employee uuid not null references public.admin_users(user_id),
 cutoff date not null,
 confirmed_by uuid not null references public.admin_users(user_id),
 confirmed_at timestamptz not null default now(),
 snapshot jsonb not null,
 primary key(employee,cutoff)
);
alter table private.employee_payroll_releases enable row level security;
revoke all on private.employee_payroll_releases from public,anon,authenticated;

-- Estimate from canonical punches and rate revisions, never from a client amount.
create function public.employee_shift_v2(p jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 target uuid:=coalesce((p->>'p_employee')::uuid,actor);
 op text:=coalesce(p->>'p_action','read');
 dt date:=(p->>'p_from')::date;
 finish date; cutoff date;
 d jsonb; dayrow jsonb; summary jsonb; saved jsonb; item jsonb;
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
 d:=public.employee_shift_v1(target,dt,null,case when op='release_payroll' then 'read' else op end,
    (p->>'p_rate')::numeric,p->>'p_basis',(p->>'p_effective')::date);
 if not (d->>'canPay')::boolean then return d; end if;
 cutoff:=(d->>'start')::date;
 finish:=(d->>'end')::date;
 if extract(day from cutoff) not in (1,16) then raise exception 'Invalid cutoff'; end if;
 select snapshot into saved from private.employee_payroll_releases where employee=target and private.employee_payroll_releases.cutoff=(d->>'start')::date;
 if saved is not null then
   if op='review' then raise exception 'Payroll already confirmed'; end if;
   return d||jsonb_build_object('payroll',saved);
 end if;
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
 if op='release_payroll' then
   if finish>(d->>'today')::date or pending>0 or closed=0 then raise exception 'Complete the cutoff and review all shifts first'; end if;
   perform 1 from private.cash_advances where employee_id=target and status='Released' order by id for update;
 end if;
 for adv in
   select c.id,c.reference,c.amount-c.repaid as balance,c.version,min(e.happened_at) as released
   from private.cash_advances c join private.cash_advance_events e on e.advance_id=c.id and e.action='release'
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
 summary:=jsonb_build_object('start',cutoff,'end',finish,'gross',gross,'deduction',total,'net',gross-total,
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
end $$;
revoke all on function public.employee_shift_v2(jsonb) from public,anon;
grant execute on function public.employee_shift_v2(jsonb) to authenticated;
