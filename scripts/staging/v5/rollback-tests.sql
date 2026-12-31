begin;do $$declare uid uuid;begin select user_id into strict uid from public.admin_users where is_active and is_test and role in ('owner','admin');perform set_config('request.jwt.claim.sub',uid::text,true);end$$;do $$declare
 p jsonb:='{"mode":"TEST","method":"pickup","payment":"gcash","total":525,"items":[{"code":"V5-101","key":"White|XL","price":525,"q":1}]}';
 result jsonb; item jsonb; bad jsonb; n int:=0; oldsku text;begin
 p:=p||jsonb_build_object('id',gen_random_uuid());
 if jsonb_array_length(public.trry_v5_stage_store())<>2 then raise exception 'Store filter';end if;
 item:=public.trry_v5_stage_admin('{"action":"list"}')->1;
 oldsku:=item#>>'{skus,single}';
 if item->>'barcode'<>'QA-V5-280' or oldsku is null then raise exception 'Missing barcode/sku';end if;
 result:=public.trry_v5_stage_admin(jsonb_build_object('action','save','item',item||'{"price":295,"stock":999,"qty":{"single":999}}'::jsonb));
 if (result->1->>'cost')::numeric<>125 or result#>>'{1,skus,single}'<>oldsku or result->1->>'barcode'<>'QA-V5-280' or (result->1->>'stock')::int<>73 or (public.trry_v5_stage_store()->1->>'price')::numeric<>295 then raise exception 'Sync mismatch'; end if;
 begin perform public.trry_v5_stage_admin(jsonb_build_object('action','save','item',(result->1)||'{"barcode":"CHANGED"}'::jsonb));raise exception 'bad barcode accepted';exception when others then if sqlerrm<>'Existing barcode is protected' then raise;end if;end;
 result:=public.trry_v5_stage_checkout(p);
 if not (public.trry_v5_stage_checkout(p)->>'replayed')::boolean then raise exception 'Retry';end if;
 if (select avail from private.v5_stage_available where code='V5-101' and k='White|XL')<>2 then raise exception 'Hold';end if;
 for bad in select value from jsonb_array_elements(jsonb_build_array(
 p||'{"payment":"cash"}'::jsonb,p||'{"total":1}'::jsonb,
 jsonb_set(p,'{items,0,price}','490'),jsonb_set(p,'{items,0,key}','"White|XXL"'),
 jsonb_set(p,'{items,0,q}','0'),jsonb_set(p,'{items,0,q}','3')||'{"total":1575}'::jsonb,
 p||jsonb_build_object('items',(p->'items')||(p->'items'),'total',1050),
 p||'{"method":"maxim","payment":"cash","barangay":"Buru-un","city":"Iligan"}'::jsonb,
 p||'{"total":280,"items":[{"code":"V5-103","key":"single","price":280,"q":1}]}'::jsonb,
 p||'{"total":280,"items":[{"code":"V5-104","key":"single","price":280,"q":1}]}'::jsonb)) loop
 begin perform public.trry_v5_stage_checkout(bad||jsonb_build_object('id',gen_random_uuid()));raise exception 'Bad input accepted';exception when others then if sqlerrm not in ('Invalid fulfillment','Price mismatch','Insufficient stock','Invalid line','Duplicate variant','Unavailable variant','Total mismatch') then raise;end if;n:=n+1;end;
 end loop;
 if n<>10 then raise exception 'negative tests missing'; end if;
 perform public.trry_v5_stage_checkout(p||jsonb_build_object('id',gen_random_uuid(),'method','maxim','payment','cash','barangay','Poblacion','city','Iligan City','items','[{"code":"V5-102","key":"single","price":295,"q":1}]'::jsonb,'total',295));
end $$;rollback;