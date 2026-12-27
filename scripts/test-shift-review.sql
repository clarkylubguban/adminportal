-- Staging only. Roll back all records and role changes.
begin;
do $$
declare
 s uuid; a uuid; o uuid; t uuid; d date := (now() at time zone 'Asia/Manila')::date;
 r jsonb; k text; v bigint; token text:=gen_random_uuid()::text;
begin
 select user_id into s from admin_users where role='staff' and is_active and not is_test and not exists (select from admin_employee_attendance where user_id=admin_users.user_id and attendance_date=d) limit 1;
 select user_id into a from admin_users where role='admin' and is_active and not is_test limit 1;
 select user_id into o from admin_users where role='owner' and is_active and not is_test limit 1;
 assert s is not null and a is not null and o is not null;
 perform set_config('request.jwt.claim.sub',o::text,true);
 perform employee_shift_v1(s,p_action=>'rate',p_basis=>'daily',p_rate=>545,p_effective=>d);
 perform set_config('request.jwt.claim.sub',s::text,true);
 perform employee_shift_v1(p_action=>'clock_in');
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform task_create('QA Shift check','Check print','MANUAL',null,null,'MEDIUM',s,a,false,d,null,now()+interval '1 day',null,null,null,token);
 select id,version into t,v from tasks where idempotency_key=token;
 perform task_approve_and_assign(t,v,s,a,null,now()+interval '1 day',null,token||'-assign');
 perform set_config('request.jwt.claim.sub',s::text,true);
 perform task_start_work(t,(select version from tasks where id=t),token||'-start');
 assert (select status from tasks where id=t)='IN_PROGRESS';
 perform task_submit_for_review(t,(select version from tasks where id=t),'Checked',null,token||'-submit');
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform task_approve_work(t,(select version from tasks where id=t),'OK',token||'-approve');
 assert (select status from tasks where id=t)='DONE';
 perform set_config('request.jwt.claim.sub',s::text,true);
 -- now() is constant inside a transaction.
 update admin_employee_attendance set clock_in_at=now()-interval '3 minutes',shift_start=null,shift_end=null where user_id=s and attendance_date=d;
 r:=employee_shift_v1(p_action=>'clock_out');
 assert (r->'days'->0->>'fullDay')::boolean=false;
 assert r->'days'->0->>'approved' is null;
 perform set_config('request.jwt.claim.sub',o::text,true);
 k:=employee_shift_v1(s)->'days'->0->>'reviewKey';
 assert k is not null;
 perform employee_shift_v1(s,p_action=>'review',p_rate=>100.25,p_basis=>k,p_effective=>d);
 perform set_config('request.jwt.claim.sub',s::text,true);
 assert (employee_shift_v1()->'days'->0->>'approved')::numeric=100.25;
 perform set_config('request.jwt.claim.sub',a::text,true);
 assert employee_shift_v1(s)->'days'->0->>'approved' is null;
 begin
  perform employee_shift_v1(s,p_action=>'review',p_rate=>100,p_basis=>k,p_effective=>d);
  raise exception 'admin could review';
 exception when others then if sqlerrm<>'Owner access required' then raise; end if; end;
 update admin_employee_attendance set clock_in_at=(d+time '09:00') at time zone 'Asia/Manila',clock_out_at=(d+time '17:00') at time zone 'Asia/Manila',shift_start='09:00',shift_end='17:00' where user_id=s and attendance_date=d;
 perform set_config('request.jwt.claim.sub',s::text,true);
 r:=employee_shift_v1();
 assert (r->'days'->0->>'fullDay')::boolean;
 assert r->'days'->0->>'approved' is null;
end $$;
select 'passed' as flow;
rollback;
