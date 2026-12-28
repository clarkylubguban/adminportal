do $vault$
begin
 if not exists(select from vault.secrets where name='trry_employee_pin_v1') then
   perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'trry_employee_pin_v1');
 end if;
end $vault$;
create function public.trry_employee_pin_key_v1() returns text language sql security definer set search_path='' as $$
 select decrypted_secret from vault.decrypted_secrets where name='trry_employee_pin_v1' and auth.role()='service_role'
$$;
revoke all on function public.trry_employee_pin_key_v1() from public,anon,authenticated;
grant execute on function public.trry_employee_pin_key_v1() to service_role;
