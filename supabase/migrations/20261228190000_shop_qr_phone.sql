-- Device enrollment never writes attendance. Only the server supplies keyed digests.
create table private.employee_pair_attempts (
 issuer uuid not null, attempted_at timestamptz not null default clock_timestamp()
);
create index on private.employee_pair_attempts(attempted_at);
create table private.employee_pair_uses (
 code uuid references private.employee_shop_codes(token) on delete cascade,
 employee uuid not null, primary key(code,employee)
);
alter table private.employee_pair_attempts enable row level security;
alter table private.employee_pair_uses enable row level security;
revoke all on private.employee_pair_attempts,private.employee_pair_uses from public,anon,authenticated;
create function public.employee_pair_phone_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  shop private.employee_shop_codes;
  staff uuid; result jsonb;
begin
  if p->>'op' is distinct from 'pair' or exists(
    select from unnest(array[p->>'newDevice',p->>'session',p->>'digest']) val
    where val is null or val !~ '^[a-f0-9]{64}$'
  ) then raise exception 'Invalid request'; end if;
  if exists(select from private.employee_devices where token=p->>'device' and expires>clock_timestamp())
    then return '{"error":"alreadyLinked"}'; end if;
  select c.* into shop from private.employee_shop_codes c
    join public.admin_users u on u.user_id=c.issuer and u.is_active and u.role in ('owner','admin')
    where 'TRRY1:'||c.token::text=p->>'qr' and c.expires>clock_timestamp() for share of c;
  if not found then return '{"error":"qrInvalid"}'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pair:'||shop.issuer::text,0));
  if shop.expires<=clock_timestamp() then return '{"error":"qrInvalid"}'; end if;
  delete from private.employee_pair_attempts where attempted_at<=clock_timestamp()-interval '5 minutes';
  if (select count(*) from private.employee_pair_attempts where issuer=shop.issuer)>=5
    then return '{"error":"wait"}'; end if;
  select k.employee into staff from private.employee_pins k
    join public.admin_users u on u.user_id=k.employee and u.is_active and u.role='staff'
    where k.digest=p->>'digest' for share of k,u;
  if not found then
    insert into private.employee_pair_attempts(issuer) values(shop.issuer);
    return '{"error":"invalid"}';
  end if;
  insert into private.employee_pair_uses(code,employee) values(shop.token,staff) on conflict do nothing;
  if not found then return '{"error":"pairUsed"}'; end if;
  delete from private.employee_devices where linked_employee=staff and (pending or expires<=clock_timestamp());
  insert into private.employee_devices(token,issued_by,expires,linked_employee)
    values(p->>'newDevice',shop.issuer,clock_timestamp()+interval '30 days',staff);
  result:=public.employee_access_v1(jsonb_build_object('op','login','device',p->>'newDevice',
    'session',p->>'session','digest',p->>'digest'));
  if result->>'ok' is distinct from 'true' then raise exception 'Registration failed'; end if;
  return result;
end $$;
revoke all on function public.employee_pair_phone_v1(jsonb) from public,anon,authenticated;
grant execute on function public.employee_pair_phone_v1(jsonb) to service_role;
