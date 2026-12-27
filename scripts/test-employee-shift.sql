begin;
do $$
declare s uuid; o uuid; a uuid; r jsonb;
begin
 select user_id into s from public.admin_users where role='staff' and is_active and user_id not in(select user_id from public.admin_employee_attendance where attendance_date=(now() at time zone 'Asia/Manila')::date) limit 1;
 select user_id into o from public.admin_users where role='owner' and is_active limit 1;
 select user_id into a from public.admin_users where role='admin' and is_active limit 1;
 perform set_config('request.jwt.claim.sub',o::text,true);
 r:=public.employee_shift_v1(s,p_action=>'rate',p_rate=>543,p_basis=>'daily',p_effective=>current_date);
 assert public.employee_shift_v1(p_from=>'2028-02-16')->>'end'='2028-02-29';
 assert public.employee_shift_v1(p_from=>'2026-12-01')->>'end'='2026-12-15';
 assert public.employee_shift_v1(p_from=>'2026-12-16')->>'end'='2026-12-31';
 assert r->'rates'->0->>'amount'='543.00';
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert public.employee_shift_v1(s)->>'rates' is null;
 perform set_config('request.jwt.claim.sub',s::text,true);
 begin perform public.employee_shift_v1(o); raise exception 'leak'; exception when others then if sqlerrm <> 'Employee access denied' then raise; end if; end;
 begin perform public.employee_shift_v1(p_action=>'rate'); raise exception 'leak'; exception when others then if sqlerrm <> 'Owner access required' then raise; end if; end;
 r:=public.employee_shift_v1(p_action=>'clock_in');
 assert r->'shift'->>'in' is not null and jsonb_array_length(r->'people')=1;
 begin perform public.employee_shift_v1(p_action=>'clock_in'); raise exception 'duplicate'; exception when others then if sqlerrm not like '%already clocked%' then raise; end if; end;
 r:=public.employee_shift_v1(p_action=>'clock_out');
 assert r->'shift'->>'out' is not null;
end $$;
select 'passed' as tests;
rollback;
