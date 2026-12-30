create table public.owner_daily_plans (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 plan_date date not null,
 revision integer not null default 1 check (revision>0),
 state jsonb not null check (
   jsonb_typeof(state)='object' and state ?& array['done','custom']
   and jsonb_typeof(state->'done')='object' and jsonb_typeof(state->'custom')='array'
   and octet_length(state::text)<=65536
 ),
 updated_at timestamptz not null default now(),
 primary key(owner_id,plan_date)
);
alter table public.owner_daily_plans enable row level security;
revoke all on public.owner_daily_plans from anon,public,authenticated;
grant select,insert on public.owner_daily_plans to authenticated;
grant update(state,revision,updated_at) on public.owner_daily_plans to authenticated;
create policy owner_plans on public.owner_daily_plans for all to authenticated
 using (owner_id=(select auth.uid()) and (select public.is_active_admin_user(array['owner'])))
 with check (owner_id=(select auth.uid()) and (select public.is_active_admin_user(array['owner']))
   and plan_date=(now() at time zone 'Asia/Manila')::date);
notify pgrst,'reload schema';