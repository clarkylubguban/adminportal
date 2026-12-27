create or replace function private.post_material_job() returns trigger language plpgsql security definer
set search_path=pg_catalog,public,private,pg_temp as $$
declare
  j private.material_jobs;
  line jsonb;
  cost numeric:=0;
  actor uuid:=coalesce(auth.uid(),new.production_completed_by);
  ref text;
begin
  select * into j from private.material_jobs where inquiry_id=new.id and posted_at is null for update;
  if not found then return new; end if;
  if lower(coalesce(old.production_stage,'')) not in ('ready','ready_for_fulfillment') or new.qc_completed_at is null or new.production_completed_at is null
    or not exists(select from public.admin_users where user_id=actor and is_active)
    then raise exception 'Finish quality check before completing a BOM order.'; end if;
  select order_reference into strict ref from public.orders where id=j.order_id and source_inquiry_id=new.id and cancelled_at is null and status in ('paid','released','completed');
  for line in select x from private.material_recipes r cross join lateral jsonb_array_elements(r.lines) x
    where r.id=j.recipe_id order by x->>'variant' loop
    cost:=cost-private.apply_material_change(jsonb_build_object('kind','bom','variant',line->>'variant',
      'location',j.location_id,'order',j.order_id,'unit',line->>'unit','quantity',(line->>'quantity')::numeric*j.output_quantity,
      'reason','Production '||coalesce(ref,j.order_id::text),'key','bom:'||j.order_id||':'||(line->>'variant')),actor);
  end loop;
  update private.material_jobs set posted_at=now(),material_cost=cost where order_id=j.order_id;
  return new;
end $$;
revoke all on function private.post_material_job() from public,anon,authenticated;
drop trigger post_material_job on public.ops_inquiries;
create trigger post_material_job after update of production_stage on public.ops_inquiries for each row
  when (lower(new.production_stage)='completed' and lower(old.production_stage) is distinct from 'completed')
  execute function private.post_material_job();
notify pgrst,'reload schema';
