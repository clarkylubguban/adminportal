do $$begin if to_regclass('private.trry_v5_stage') is null or not exists(select from inventory_locations where location_code='QA-PLAIN') then raise exception 'Staging fixtures required';end if;end$$;
create table private.v5_stage_map(code text primary key references private.trry_v5_stage, pid uuid unique not null references public.products);
create table private.v5_stage_keys(code text references private.v5_stage_map,k text,vid uuid unique not null references public.product_variants,enabled boolean not null,primary key(code,k));
create table private.v5_stage_receipts(id uuid primary key,created timestamptz default clock_timestamp(),request jsonb not null,amount numeric not null);
create table private.v5_stage_lines(id uuid references private.v5_stage_receipts,vid uuid references private.v5_stage_keys(vid),q int check(q>0),price numeric check(price>0),primary key(id,vid));
revoke all on private.v5_stage_map,private.v5_stage_keys,private.v5_stage_receipts,private.v5_stage_lines from anon,authenticated,public;
insert into public.inventory_locations(branch_id,name,location_code) select branch_id,'QA only · V5 dummy checkout','QA-V5' from public.inventory_locations where location_code='QA-PLAIN';
create function private.v5_stage_sync() returns trigger language plpgsql security definer set search_path='' as $$
<<sync>> declare j jsonb:=new.doc; prod uuid; v uuid; loc uuid; a text; c text; k text; b text; prev text; combo boolean:=(j->>'multi')::boolean; channels text[]:='{}'; can_sell boolean; price numeric; cost numeric:=(j->>'cost')::numeric; brandkey uuid; catkey uuid; 
begin
 if not public.is_active_admin_user(array['owner','admin']) then raise exception 'Admin only'; end if;
 if cost is null or cost<0 or coalesce(j->>'price','')!~ '^[0-9]+(\.[0-9]{1,2})?$' or (j->>'price')::numeric<=0 or jsonb_array_length(j->'sizes')>48 or jsonb_array_length(j->'colors')>48 then raise exception 'Invalid details';end if;
 if j->'ch' @> '[1]' then channels:=array['TRRY_APPAREL'];end if;
 can_sell:=j->>'state'='Active' and cardinality(channels)>0;
 select id into strict loc from public.inventory_locations where location_code='QA-V5';
 select id into strict catkey from public.product_categories where name='Staging Plain Shirts' and active;
 brandkey:=case j->>'brand' when 'STLOLAB' then '11111111-1111-4111-8111-111111111111'::uuid else '22222222-2222-4222-8222-222222222222'::uuid end;
 select pid into prod from private.v5_stage_map where code=new.code;
 if prod is null then
 insert into public.products(category_id,name,brand,brand_id,typed_config,product_type,readiness_status,sellable,purchasable,eligible_channels)
 values(catkey,'[QA-V5] '||(j->>'name'),j->>'brand',brandkey,jsonb_build_object('qa_v5',new.code),'PHYSICAL','DRAFT',false,false,channels) returning id into prod;
 insert into private.v5_stage_map values(new.code,prod);
 end if;
 update public.products set name='[QA-V5] '||(j->>'name'),description=j->>'desc',brand=j->>'brand',brand_id=brandkey,eligible_channels=channels,sellable=can_sell,readiness_status=case when can_sell then 'READY_FOR_SALE' else 'DRAFT' end,typed_config=typed_config||jsonb_build_object('qa_category',j->>'cat','qa_status',j->>'state') where id=prod and typed_config->>'qa_v5'=new.code;
 if not found then raise exception 'Staging mapping mismatch';end if;
 update private.v5_stage_keys set enabled=false where code=new.code;
 for c in select jsonb_array_elements_text(case when combo and jsonb_array_length(j->'colors')>0 then j->'colors' else '[""]' end) loop
 for a in select jsonb_array_elements_text(case when combo and jsonb_array_length(j->'sizes')>0 then j->'sizes' else '[""]' end) loop
 k:=case when combo then c||'|'||a else 'single' end;
 if k='|' or (j->'off')?k then continue;end if;
 if k ~ '[<>"]' or a like '%|%' or c like '%|%' then raise exception 'Invalid key';end if;
 price:=coalesce((j->'prices'->>k)::numeric,(j->>'price')::numeric);
 if price<=0 or price>1000000 or price<>round(price,2) then raise exception 'Invalid price';end if;
 select vid into v from private.v5_stage_keys where code=new.code and private.v5_stage_keys.k=sync.k;
 if v is null then
 insert into public.product_variants(product_id,color,size,unit_cost,selling_price,variant_type) values(prod,nullif(c,''),nullif(a,''),cost,price,'STANDARD') returning id into v;
 insert into private.v5_stage_keys values(new.code,k,v,true);
 insert into public.inventory_balances(location_id,variant_id,quantity_on_hand) values(loc,v,0);
 else
 update public.product_variants set selling_price=price,unit_cost=cost where id=v and product_id=prod and (selling_price is distinct from price or unit_cost is distinct from cost);
 update private.v5_stage_keys set enabled=true where vid=v;
 end if;
 b:=nullif(trim(case when combo then j->'codes'->>k else j->>'barcode' end),'');
 select code into prev from public.product_variant_barcodes where variant_id=v and active and is_primary;
 if prev is not null and b is distinct from prev then raise exception 'Existing barcode is protected';end if;
 if b is not null and prev is null then
 if b !~ '^[A-Za-z0-9_-]{4,48}$' or exists(select from public.product_variant_barcodes where code=b) then raise exception 'Barcode conflict';end if;
 insert into public.product_variant_barcodes(variant_id,code,is_primary) values(v,b,true);
 end if;
 end loop;end loop;
 if not exists(select from private.v5_stage_keys where code=new.code and enabled) or exists(select from private.v5_stage_keys x join public.inventory_balances ib on ib.variant_id=x.vid where x.code=new.code and not x.enabled and ib.quantity_on_hand>0) then raise exception 'Invalid or stocked variant removal';end if;
 return new;
end $$;
revoke all on function private.v5_stage_sync() from public,anon,authenticated;
create trigger v5_sync after insert or update on private.trry_v5_stage for each row execute function private.v5_stage_sync();
do $$declare uid uuid;begin select user_id into strict uid from public.admin_users where is_active and is_test and role in ('owner','admin');perform set_config('request.jwt.claim.sub',uid::text,true);end$$;
update private.trry_v5_stage set doc=case when code='V5-102' then doc||'{"cost":125,"barcode":"QA-V5-280"}'::jsonb when code='V5-101' then doc||'{"codes":{"Black|M":"QA-V5-BM"}}'::jsonb else doc end,rev=rev+1;
update public.inventory_balances b set quantity_on_hand=coalesce((s.doc->'qty'->>x.k)::int,0) from private.v5_stage_keys x join private.trry_v5_stage s using(code) where b.variant_id=x.vid and b.location_id=(select id from public.inventory_locations where location_code='QA-V5');
create view private.v5_stage_available as
 select x.code,x.k,x.vid,v.sku,v.selling_price,bc.code barcode,v.unit_cost,greatest(0,b.quantity_on_hand-b.reserved_quantity-coalesce((select sum(l.q) from private.v5_stage_lines l join private.v5_stage_receipts t using(id) where l.vid=x.vid and t.created>clock_timestamp()-interval '10 minutes'),0)) avail,
 (p.active and p.sellable and p.readiness_status='READY_FOR_SALE' and 'TRRY_APPAREL'=any(p.eligible_channels) and v.active and v.selling_price>0 and s.doc->>'state'='Active' and s.doc->'ch' @> '[1]' and jsonb_array_length(s.doc->'photos')>0) visible
 from private.v5_stage_keys x join private.v5_stage_map m using(code) join private.trry_v5_stage s using(code)
 join public.product_variants v on v.id=x.vid and v.product_id=m.pid join public.products p on p.id=m.pid and p.typed_config->>'qa_v5'=x.code
 join public.inventory_balances b on b.variant_id=x.vid join public.inventory_locations loc on loc.id=b.location_id and loc.location_code='QA-V5'
 left join public.product_variant_barcodes bc on bc.variant_id=x.vid and bc.active and bc.is_primary where x.enabled;
revoke all on private.v5_stage_available from public,anon,authenticated;
create view private.v5_stage_docs as
 select s.code,s.rev,s.doc||jsonb_build_object('qty',a.qty,'stock',a.total,'skus',a.skus,'codes',a.codes,'barcode',coalesce(a.codes->>'single',''),'prices',a.prices,'cost',a.cost) doc,a.visible
 from private.trry_v5_stage s cross join lateral (
 select bool_and(visible) visible,jsonb_object_agg(k,avail) qty,sum(avail) total,jsonb_object_agg(k,sku) skus,coalesce(jsonb_object_agg(k,barcode) filter(where barcode is not null),'{}') codes,coalesce(jsonb_object_agg(k,selling_price) filter(where selling_price<>(s.doc->>'price')::numeric),'{}') prices,min(unit_cost) cost from private.v5_stage_available where code=s.code
 )a;
revoke all on private.v5_stage_docs from public,anon,authenticated;
create or replace function public.trry_v5_stage_admin(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$

declare item jsonb:=p->'item'; k text:=item->>'code'; expected int:=coalesce((item->>'rev')::int,0); result jsonb;
begin
 if not public.is_active_admin_user(array['owner','admin']) then raise exception 'Admin required' using errcode='42501';end if;
 if p->>'action'='save' then
 if not coalesce(length(trim(item->>'name'))>0 and (item->>'price')::numeric>0 and item->>'state' in ('Active','Draft','Archived') and jsonb_typeof(item->'photos')='array' and jsonb_typeof(item->'ch')='array',false) then raise exception 'Invalid staging product'; end if;
 if exists(select from jsonb_array_elements(item->'photos') x where coalesce(x->>'src','') !~ '^data:image/(webp|jpeg|png);base64,') then raise exception 'Unsupported image';end if;
 item:=item-'skus'-'rev'-'photo'-'qty'-'stock';
 if expected=0 then
 insert into private.trry_v5_stage(code,doc) values(k,item||'{"qty":{},"stock":0}'::jsonb);
 else
 update private.trry_v5_stage set doc=item||jsonb_build_object('qty',doc->'qty','stock',doc->'stock'),rev=rev+1 where code=k and rev=expected;
 if not found then raise exception 'Stale product version';end if;
 end if;
 elsif (p->>'action') is distinct from 'list' then raise exception 'Bad request';end if;
 select coalesce(jsonb_agg(doc||jsonb_build_object('rev',rev) order by code),'[]') into result from private.v5_stage_docs;
 return result;
end 
$$;
create or replace function public.trry_v5_stage_store() returns jsonb language sql stable security definer set search_path='' as $$

 select coalesce(jsonb_agg(jsonb_build_object('code',code,'name',doc->>'name','cat',doc->>'cat','brand',doc->>'brand','price',doc->'price','prices',doc->'prices','colors',doc->'colors','sizes',doc->'sizes','off',doc->'off','multi',doc->'multi','qty',doc->'qty','desc',doc->>'desc','guide',doc->>'guide','cover',doc->'cover','photos',(select jsonb_agg(jsonb_build_object('src',f->'src','id',f->'id','color',f->'color') order by i) from jsonb_array_elements(doc->'photos') with ordinality t(f,i))) order by code),'[]') from private.v5_stage_docs where visible and doc->>'state'='Active' and doc->'ch' @> '[1]'::jsonb and jsonb_array_length(doc->'photos')>0

$$;
create function public.trry_v5_stage_checkout(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare ticket uuid:=(p->>'id')::uuid; saved private.v5_stage_receipts; total numeric:=0; line jsonb; n integer; v record; method text:=p->>'method'; payment text:=p->>'payment';
begin
 if ticket is null or p->>'mode' is distinct from 'TEST' or (p-array['id','mode','method','payment','items','total','barangay','city'])<>'{}' or coalesce(jsonb_array_length(p->'items'),0) not between 1 and 30 then raise exception 'Invalid test checkout';end if;
 if not coalesce((method='pickup' and payment='gcash') or (method='maxim' and payment='cash' and lower(trim(p->>'city')) in ('iligan','iligan city') and lower(trim(p->>'barangay'))=any(array['abuno','acmac','bagong silang','bonbonon','bunawan','del carmen','digkilaan','ditucalan','dulag','hinaplanon','hindang','kabacsanan','kalilangan','kiwalan','lanipao','luinab','mahayahay','mainit','mandulog','maria cristina','palao','panoroganan','poblacion','rogongon','san miguel','san roque','santa filomena','santiago','santo rosario','saray','tambacan','tibanga','tipanoy','tomas l. cabili','tubod','ubaldo laya','upper hinaplanon','upper tominobo','villa verde'])),false) then raise exception 'Invalid fulfillment';end if;
 if method='pickup' and (p?'city' or p?'barangay') then raise exception 'Unexpected address';end if;
 if pg_column_size(p)>12000 then raise exception 'Oversized test checkout';end if;
 perform pg_advisory_xact_lock(50931,511);
 select * into saved from private.v5_stage_receipts where id=ticket;
 if found then
 if saved.request<>p then raise exception 'Duplicate request conflict';end if;
 return jsonb_build_object('id',ticket,'total',saved.amount,'test',true,'replayed',true);end if;
 if exists(select from jsonb_array_elements(p->'items') i group by i->>'code',i->>'key' having count(*)>1) then raise exception 'Duplicate variant'; end if;
 insert into private.v5_stage_receipts(id,request,amount) values(ticket,p,0);
 for line in select value from jsonb_array_elements(p->'items') order by value->>'code',value->>'key' loop
 if coalesce(line->>'q','') !~ '^[1-9][0-9]?$' or (line-array['code','key','q','price'])<>'{}' then raise exception 'Invalid line';end if;
 n:=(line->>'q')::int;
 perform 1 from private.trry_v5_stage where code=line->>'code' for share;
 select * into v from private.v5_stage_available where code=line->>'code' and k=line->>'key' and visible;
 if not found then raise exception 'Unavailable variant';end if;
 if v.avail<n then raise exception 'Insufficient stock';end if;
 if (line->>'price')::numeric is distinct from v.selling_price then raise exception 'Price mismatch';end if;
 total:=total+n*v.selling_price;
 insert into private.v5_stage_lines values(ticket,v.vid,n,v.selling_price);
 end loop;
 if (p->>'total')::numeric is distinct from total then raise exception 'Total mismatch';end if;
 update private.v5_stage_receipts set amount=total where id=ticket;
 return jsonb_build_object('id',ticket,'total',total,'test',true,'replayed',false);
end$$;
revoke all on function public.trry_v5_stage_checkout(jsonb) from public;
grant execute on function public.trry_v5_stage_checkout(jsonb) to anon,authenticated;
notify pgrst,'reload schema';