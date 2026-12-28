create function private.can_read_assigned_job(ref text) returns boolean
language sql stable security definer set search_path='' as $$
 select public.has_active_employee_temporary_access('production') and exists(
 select 1 from public.orders o join public.ops_inquiries i on i.id=o.source_inquiry_id
 where i.id=ref and i.assigned_user_id=auth.uid() and i.quote_status='approved'
 and i.status not in ('lost','cancelled','canceled') and o.source_type='INQUIRY'
 and o.status='released' and o.cancelled_at is null)
$$;
revoke all on function private.can_read_assigned_job(text) from public,anon;
grant execute on function private.can_read_assigned_job(text) to authenticated;
create policy assigned_released_job_read on public.ops_inquiries for select to authenticated
 using (assigned_user_id=(select auth.uid()) and private.can_read_assigned_job(id));
create policy assigned_released_order_read on public.orders for select to authenticated
 using (status='released' and source_type='INQUIRY' and cancelled_at is null and private.can_read_assigned_job(source_inquiry_id));
