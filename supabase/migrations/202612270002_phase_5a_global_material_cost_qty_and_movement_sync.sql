create or replace function trry_api.receive_material_stock(
  p_location_id uuid,
  p_variant_id uuid,
  p_purchase_quantity numeric,
  p_purchase_unit_cost numeric,
  p_supplier_id uuid default null,
  p_reference text default null,
  p_note text default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, trry_api, pg_temp
as $$
declare
  v_admin public.admin_users;
  v_config public.material_unit_configs%rowtype;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_balance public.inventory_balances%rowtype;
  v_cost public.material_cost_balances%rowtype;
  v_history public.material_purchase_cost_history%rowtype;
  v_existing public.material_purchase_cost_history%rowtype;
  v_base_qty numeric;
  v_base_qty_int integer;
  v_total_cost numeric(18,6);
  v_old_value numeric(18,6);
  v_new_qty integer;
  v_total_on_hand integer;
  v_new_value numeric(18,6);
  v_new_average numeric(18,8);
  v_movement public.stock_movements%rowtype;
  v_supplier uuid;
begin
  v_admin := private.m2b_require_owner_admin();

  if p_location_id is null or p_variant_id is null then
    raise exception 'Inventory location and material variant are required.' using errcode = '22023';
  end if;
  if p_purchase_quantity is null or p_purchase_quantity <= 0 then
    raise exception 'Purchase quantity must be greater than zero.' using errcode = '22023';
  end if;
  if p_purchase_unit_cost is null or p_purchase_unit_cost < 0 then
    raise exception 'Purchase unit cost cannot be negative.' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_idempotency_key,''))) < 16 then
    raise exception 'A valid receipt idempotency key is required.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key, 26052027));

  select * into v_existing from public.material_purchase_cost_history
  where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object(
      'history_id', v_existing.id,
      'stock_movement_id', v_existing.stock_movement_id,
      'base_quantity', v_existing.base_quantity,
      'base_unit', v_existing.base_unit,
      'average_cost_per_base_unit', (select average_cost_per_base_unit from public.material_cost_balances where variant_id = v_existing.variant_id),
      'idempotent_replay', true
    );
  end if;

  select p.* into v_product
  from public.products p
  join public.product_variants pv on pv.product_id = p.id
  where pv.id = p_variant_id
    and p.product_type = 'MATERIAL_SUPPLY'
    and p.purchasable is true
    and p.active is true and p.archived_at is null
    and p.readiness_status = 'READY_FOR_USE'
    and pv.active is true and pv.archived_at is null
  for share of p, pv;
  if not found then
    raise exception 'Choose an active, purchasable Material Supply product marked Ready for Use.' using errcode = '22023';
  end if;

  select * into v_variant from public.product_variants where id = p_variant_id;
  select * into v_config from public.material_unit_configs where variant_id = p_variant_id;
  if not found then
    raise exception 'Set the material base unit and purchase-unit conversion before receiving stock.' using errcode = '22023';
  end if;

  v_base_qty := p_purchase_quantity * v_config.units_per_purchase_unit;
  if v_base_qty <> trunc(v_base_qty) or v_base_qty > 2147483647 then
    raise exception 'Quantity cannot be represented in the configured base unit. Increase conversion precision or adjust quantity.' using errcode = '22023';
  end if;
  v_base_qty_int := v_base_qty::integer;
  v_total_cost := round(p_purchase_quantity * p_purchase_unit_cost, 6);

  if p_supplier_id is not null then
    select id into v_supplier from public.suppliers
    where id = p_supplier_id and active is true and archived_at is null;
    if not found then raise exception 'Choose an active supplier.' using errcode = '22023'; end if;
  end if;

  if not exists (
    select 1 from public.inventory_locations il
    join public.branches b on b.id = il.branch_id
    where il.id = p_location_id and il.active is true and b.active is true
  ) then raise exception 'Choose an active inventory location.' using errcode = '22023'; end if;

  insert into public.inventory_balances(location_id, variant_id, quantity_on_hand)
  values (p_location_id, p_variant_id, 0)
  on conflict (location_id, variant_id) do nothing;

  select * into v_balance from public.inventory_balances
  where location_id = p_location_id and variant_id = p_variant_id
  for update;

  insert into public.material_cost_balances(variant_id, quantity_on_hand_base, inventory_value, average_cost_per_base_unit, cost_status)
  values (p_variant_id, 0, 0, 0, 'CURRENT')
  on conflict (variant_id) do nothing;

  select * into v_cost from public.material_cost_balances
  where variant_id = p_variant_id for update;

  select coalesce(sum(quantity_on_hand), 0)::integer into v_total_on_hand
  from public.inventory_balances where variant_id = p_variant_id;
  if v_cost.quantity_on_hand_base = 0 and v_total_on_hand > 0 then
    raise exception 'Existing material stock has no cost baseline. Reconcile its opening value before receiving more stock.' using errcode = '22023';
  end if;
  if v_cost.quantity_on_hand_base <> v_total_on_hand then
    raise exception 'Material stock and costing balance are out of sync. Reconcile before receiving.' using errcode = '22023';
  end if;

  v_old_value := v_cost.inventory_value;
  v_new_qty := v_total_on_hand + v_base_qty_int;
  v_new_value := round(v_old_value + v_total_cost, 6);
  v_new_average := case when v_new_qty = 0 then 0 else round(v_new_value / v_new_qty, 8) end;

  update public.inventory_balances
  set quantity_on_hand = v_new_qty, updated_at = now()
  where id = v_balance.id;

  insert into public.stock_movements(
    location_id, variant_id, movement_type, quantity_delta, balance_before, balance_after,
    source_type, source_reference, reason, actor_user_id, idempotency_key
  ) values (
    p_location_id, p_variant_id, 'RECEIPT', v_base_qty_int, v_balance.quantity_on_hand, v_new_qty,
    'MATERIAL_RECEIPT', nullif(btrim(coalesce(p_reference,'')), ''),
    coalesce(nullif(btrim(coalesce(p_note,'')), ''), 'Material stock receipt'),
    auth.uid(), p_idempotency_key
  ) returning * into v_movement;

  update public.material_cost_balances
  set quantity_on_hand_base = v_new_qty,
      inventory_value = v_new_value,
      average_cost_per_base_unit = v_new_average,
      cost_status = 'CURRENT',
      updated_at = now()
  where variant_id = p_variant_id;

  insert into public.material_purchase_cost_history(
    variant_id, stock_movement_id, supplier_id, purchase_quantity, purchase_unit,
    base_quantity, base_unit, purchase_unit_cost, total_cost, base_unit_cost,
    reference, note, idempotency_key, received_by_user_id
  ) values (
    p_variant_id, v_movement.id, v_supplier, p_purchase_quantity, v_config.purchase_unit,
    v_base_qty_int, v_config.base_unit, p_purchase_unit_cost, v_total_cost,
    round(p_purchase_unit_cost / v_config.units_per_purchase_unit, 8),
    nullif(btrim(coalesce(p_reference,'')), ''), nullif(btrim(coalesce(p_note,'')), ''),
    p_idempotency_key, auth.uid()
  ) returning * into v_history;

  return jsonb_build_object(
    'history_id', v_history.id,
    'stock_movement_id', v_movement.id,
    'base_quantity', v_base_qty_int,
    'base_unit', v_config.base_unit,
    'quantity_on_hand_base', v_new_qty,
    'inventory_value', v_new_value,
    'average_cost_per_base_unit', v_new_average,
    'idempotent_replay', false
  );
end;
$$;


create or replace function private.sync_material_cost_balance_from_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_product_type text;
  v_cost public.material_cost_balances%rowtype;
  v_next_qty integer;
  v_next_value numeric(18,6);
begin
  select p.product_type into v_product_type
  from public.product_variants pv join public.products p on p.id=pv.product_id
  where pv.id=new.variant_id;

  if v_product_type <> 'MATERIAL_SUPPLY' or new.source_type = 'MATERIAL_RECEIPT' then
    return new;
  end if;

  insert into public.material_cost_balances(variant_id, quantity_on_hand_base, inventory_value, average_cost_per_base_unit, cost_status)
  values (new.variant_id, 0, 0, 0, 'NEEDS_RECONCILIATION')
  on conflict (variant_id) do nothing;

  select * into v_cost from public.material_cost_balances
  where variant_id=new.variant_id for update;

  v_next_qty := v_cost.quantity_on_hand_base + new.quantity_delta;
  if v_next_qty < 0 then
    raise exception 'Material costing balance cannot become negative.' using errcode='22003';
  end if;

  if new.quantity_delta < 0 then
    v_next_value := greatest(0, v_cost.inventory_value + (new.quantity_delta * v_cost.average_cost_per_base_unit));
  elsif v_cost.cost_status = 'CURRENT' then
    v_next_value := v_cost.inventory_value + (new.quantity_delta * v_cost.average_cost_per_base_unit);
  else
    v_next_value := v_cost.inventory_value;
  end if;

  update public.material_cost_balances
  set quantity_on_hand_base=v_next_qty,
      inventory_value=round(v_next_value,6),
      average_cost_per_base_unit=case when v_next_qty > 0 then round(v_next_value/v_next_qty,8) else 0 end,
      cost_status=case when v_cost.cost_status='CURRENT' then 'CURRENT' else 'NEEDS_RECONCILIATION' end,
      updated_at=now()
  where variant_id=new.variant_id;

  return new;
end;
$$;

drop trigger if exists sync_material_cost_balance_from_stock_movement on public.stock_movements;
create trigger sync_material_cost_balance_from_stock_movement
after insert on public.stock_movements
for each row execute function private.sync_material_cost_balance_from_stock_movement();

revoke all on function private.sync_material_cost_balance_from_stock_movement() from public;
