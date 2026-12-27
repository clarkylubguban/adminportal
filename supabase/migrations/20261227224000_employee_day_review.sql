create table private.employee_day_reviews (
 revision bigint generated always as identity primary key,
 attendance_id uuid not null references public.admin_employee_attendance(id),
 punch_in timestamptz not null,
 punch_out timestamptz not null,
 amount numeric(12,2) not null check(amount>=0 and amount<10000000),
 reviewed_by uuid not null,
 reviewed_at timestamptz not null default now()
);
alter table private.employee_day_reviews enable row level security;
revoke all on private.employee_day_reviews from public,anon,authenticated;
create index on private.employee_day_reviews(attendance_id,revision desc);

create or replace function public.employee_shift_v1(
 p_employee uuid default null, p_from date default null, p_to date default null,
 p_action text default 'read', p_rate numeric default null,
 p_basis text default null, p_effective date default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 target uuid := coalesce(p_employee,actor);
 manager boolean := public.is_active_admin_user(array['owner','admin']);
 owner_access boolean := public.is_active_admin_user(array['owner']);
 today date := (now() at time zone 'Asia/Manila')::date;
 first_day date := coalesce(p_from,date_trunc('month',today)::date + case when extract(day from today)>15 then 15 else 0 end);
 last_day date := coalesce(p_to,case when extract(day from first_day)<=15 then date_trunc('month',first_day)::date+14 else (date_trunc('month',first_day)+interval '1 month - 1 day')::date end);
begin
 if actor is null or not public.is_active_admin_user() or (target<>actor and not manager)
   or not exists(select from public.admin_users where user_id=target and is_active) then
   raise exception 'Employee access denied';
 end if;
 if last_day<first_day or last_day-first_day>61 then raise exception 'Select 1 to 62 days'; end if;
 if p_action='review' then
   if not owner_access then raise exception 'Owner access required'; end if;
   insert into private.employee_day_reviews(attendance_id,punch_in,punch_out,amount,reviewed_by)
   select id,clock_in_at,clock_out_at,p_rate,actor from public.admin_employee_attendance
   where user_id=target and attendance_date=p_effective and clock_out_at>clock_in_at
     and attendance_date between first_day and last_day
     and p_basis = id::text || '/' || extract(epoch from updated_at)::text
   for update;
   if not found then raise exception 'Attendance changed. Refresh and review again.'; end if;
 elsif p_action='rate' then
   if not owner_access then raise exception 'Owner access required'; end if;
   if p_basis is distinct from 'daily' then raise exception 'Daily rate required'; end if;
   insert into private.employee_pay_rates(employee,effective,basis,amount,entered_by)
   values(target,p_effective,p_basis,p_rate,actor);
 elsif p_action in ('clock_in','clock_out') then
   if target<>actor then raise exception 'Use your own shift'; end if;
   perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
   if exists(select from public.admin_employee_attendance where user_id=actor and attendance_date=today
     and (status in ('absent','leave') or (p_action='clock_in' and manual_adjusted))) then
     raise exception 'Ask your manager to review today’s attendance';
   end if;
   perform public.clock_employee_attendance(p_action,'app');
 elsif p_action is distinct from 'read' then raise exception 'Invalid action'; end if;
 return jsonb_build_object(
  'today',today,'start',first_day,'end',last_day,'self',actor=target,'owner',owner_access,
  'employee',target,'canPay',owner_access or actor=target,
  'people',(select jsonb_agg(jsonb_build_object('id',u.user_id,'name',coalesce(nullif(u.display_name,''),u.email),
   'state',case when a.clock_out_at is not null then 'Out' when a.clock_in_at is not null then 'In' else coalesce(a.status,'No punch') end,
   'pending',(select count(*) from public.tasks t where t.assigned_user_id=u.user_id and t.status in ('TO_DO','IN_PROGRESS','NEEDS_REVISION') and (scheduled_date is null or scheduled_date<=today))) order by u.display_name)
   from public.admin_users u left join public.admin_employee_attendance a on a.user_id=u.user_id and a.attendance_date=today
   where u.is_active and (manager or u.user_id=actor)),
  'shift',(select jsonb_build_object('in',clock_in_at,'out',clock_out_at,'late',late_minutes,'status',status)
    from public.admin_employee_attendance where user_id=target and attendance_date=today),
  'tasks',(select jsonb_agg(jsonb_build_object('title',title,'status',status) order by submission_deadline)
    from public.tasks where assigned_user_id=target and status in ('TO_DO','IN_PROGRESS','NEEDS_REVISION','FOR_REVIEW','DONE')
    and case when status='DONE' then (completed_at at time zone 'Asia/Manila')::date=today else scheduled_date is null or scheduled_date<=today end),
  'rates',case when owner_access or actor=target then
   (select jsonb_agg(r) from (select distinct on (effective) effective,basis,amount from private.employee_pay_rates
     where employee=target order by effective desc,revision desc) r) end,
  'days',(select jsonb_agg(jsonb_build_object('date',a.attendance_date,'in',a.clock_in_at,'out',a.clock_out_at,
   'status',a.status,'late',a.late_minutes,'ot',a.overtime_minutes,
   'fullDay', coalesce(a.shift_end>a.shift_start and
     a.clock_in_at < ((a.attendance_date+a.shift_start) at time zone 'Asia/Manila')+interval '1 minute'
     and a.clock_out_at >= ((a.attendance_date+a.shift_end) at time zone 'Asia/Manila'),false),
   'reviewKey',case when owner_access then a.id::text || '/' || extract(epoch from a.updated_at)::text end,
   'approved',case when owner_access or actor=target then (
     select r.amount from private.employee_day_reviews r where r.attendance_id=a.id
     and r.punch_in=a.clock_in_at and r.punch_out=a.clock_out_at
     order by r.revision desc limit 1) end) order by a.attendance_date desc)
   from public.admin_employee_attendance a where a.user_id=target and a.attendance_date between first_day and last_day)
 );
end $$;
revoke all on function public.employee_shift_v1 from public,anon;
grant execute on function public.employee_shift_v1 to authenticated;
