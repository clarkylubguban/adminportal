-- One read model over the same attendance, task and payroll records as Shift.
create function public.employee_team_v1(p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  manager boolean:=public.is_active_admin_user(array['owner','admin']);
  owner_access boolean:=public.is_active_admin_user(array['owner']);
  tab text:=coalesce(p->>'tab','today');
  today date:=(now() at time zone 'Asia/Manila')::date;
  cutoff date:=coalesce((p->>'start')::date,date_trunc('month',today)::date+
    case when extract(day from today)>15 then 15 else 0 end);
  result jsonb:='[]'; person record; item jsonb; pay jsonb;
begin
  if auth.uid() is null or manager is not true or tab not in ('today','payroll','access')
    or (tab<>'today' and owner_access is not true) then
    raise exception 'Employee controls access denied';
  end if;
  if extract(day from cutoff) not in (1,16) then raise exception 'Invalid payroll cutoff'; end if;
  for person in
    select u.user_id as id, coalesce(nullif(u.display_name,''),u.email,'Employee') as name,
      a.clock_in_at,a.clock_out_at,a.late_minutes,a.status,
      s.shift_start,s.shift_end
    from public.admin_users u
    left join public.admin_employee_attendance a on a.user_id=u.user_id and a.attendance_date=today
    left join public.admin_employee_shift_defaults s on s.user_id=u.user_id
    where u.is_active and u.role='staff'
    order by u.display_name,u.user_id
  loop
    item:=jsonb_build_object('id',person.id,'name',person.name);
    if tab='today' then
      item:=item||jsonb_build_object('in',person.clock_in_at,'out',person.clock_out_at,
        'late',coalesce(person.late_minutes,0),'status',person.status,
        'tasks',coalesce((select jsonb_agg(jsonb_build_object('title',t.title,'status',t.status)
          order by t.submission_deadline,t.title) from public.tasks t
          where t.assigned_user_id=person.id and t.status in ('TO_DO','IN_PROGRESS','NEEDS_REVISION','FOR_REVIEW','DONE')
            and case when t.status='DONE' then (t.completed_at at time zone 'Asia/Manila')::date=today
                 else t.scheduled_date is null or t.scheduled_date<=today end),'[]'::jsonb));
    elsif tab='access' then
      item:=item||jsonb_build_object('hasPin',exists(select from private.employee_pins where employee=person.id),
        'start',to_char(person.shift_start,'HH24:MI'),'end',to_char(person.shift_end,'HH24:MI'),
        'pending', (select count(*) from private.employee_receipts where employee=person.id and acknowledged is null));
    else
      pay:=public.employee_shift_v2(jsonb_build_object('p_employee',person.id,'p_from',cutoff))->'payroll';
      if pay is null then raise exception 'Payroll unavailable';end if;
      item:=item||jsonb_build_object('pay',pay-'records'-'lines');
    end if;
    result:=result||jsonb_build_array(item);
  end loop;
  return jsonb_build_object('today',today,'start',cutoff,'people',result);
end $$;
revoke all on function public.employee_team_v1(jsonb) from public,anon;
grant execute on function public.employee_team_v1(jsonb) to authenticated;
