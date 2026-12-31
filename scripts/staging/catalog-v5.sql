-- STAGING PROJECT ONLY fszkypwovpdthqfobxrk. Never apply to production.
create table private.trry_v5_stage(code text primary key check(code ~ '^V5-[A-Za-z0-9-]{1,50}$'), rev int not null default 1, doc jsonb not null check(jsonb_typeof(doc)='object' and doc->>'code'=code and length(doc::text)<16000000 and jsonb_array_length(doc->'photos')<=6));
alter table private.trry_v5_stage enable row level security;
revoke all on private.trry_v5_stage from public,anon,authenticated;
create function public.trry_v5_stage_admin(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb:=p->'item'; k text:=item->>'code'; expected int:=coalesce((item->>'rev')::int,0); result jsonb;
begin
 if not public.is_active_admin_user(array['owner','admin']) then raise exception 'Admin required' using errcode='42501';end if;
 if p->>'action'='save' then
 if not coalesce(length(trim(item->>'name'))>0 and (item->>'price')::numeric>0 and item->>'state' in ('Active','Draft','Archived') and jsonb_typeof(item->'photos')='array' and jsonb_typeof(item->'ch')='array',false) then raise exception 'Invalid staging product'; end if;
 if exists(select from jsonb_array_elements(item->'photos') x where coalesce(x->>'src','') !~ '^data:image/(webp|jpeg|png);base64,') then raise exception 'Unsupported image';end if;
 item:=item-'rev'-'photo'-'qty'-'stock';
 if expected=0 then
 insert into private.trry_v5_stage(code,doc) values(k,item||'{"qty":{},"stock":0}'::jsonb);
 else
 update private.trry_v5_stage set doc=item||jsonb_build_object('qty',doc->'qty','stock',doc->'stock'),rev=rev+1 where code=k and rev=expected;
 if not found then raise exception 'Stale product version';end if;
 end if;
 elsif (p->>'action') is distinct from 'list' then raise exception 'Bad request';end if;
 select coalesce(jsonb_agg(doc||jsonb_build_object('rev',rev) order by code),'[]') into result from private.trry_v5_stage;
 return result;
end $$;
revoke all on function public.trry_v5_stage_admin(jsonb) from public,anon;
grant execute on function public.trry_v5_stage_admin(jsonb) to authenticated;
create function public.trry_v5_stage_store() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('code',code,'name',doc->>'name','cat',doc->>'cat','brand',doc->>'brand','price',doc->'price','prices',doc->'prices','colors',doc->'colors','sizes',doc->'sizes','off',doc->'off','multi',doc->'multi','qty',doc->'qty','desc',doc->>'desc','guide',doc->>'guide','cover',doc->'cover','photos',(select jsonb_agg(jsonb_build_object('src',f->'src','id',f->'id','color',f->'color') order by i) from jsonb_array_elements(doc->'photos') with ordinality t(f,i))) order by code),'[]') from private.trry_v5_stage where doc->>'state'='Active' and doc->'ch' @> '[1]'::jsonb and jsonb_array_length(doc->'photos')>0
$$;
revoke all on function public.trry_v5_stage_store() from public;
grant execute on function public.trry_v5_stage_store() to anon,authenticated;
notify pgrst, 'reload schema';