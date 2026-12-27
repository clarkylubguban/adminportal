-- Phase 5A: material unit precision and weighted-average costing.
-- Inventory ledger quantities remain integers. Materials are stored in the smallest
-- practical base unit (g, ml, mm, pcs); purchase quantities are converted atomically.

create table if not exists public.material_unit_configs (
  variant_id uuid primary key references public.product_variants(id) on delete restrict,
  base_unit text not null,
  purchase_unit text not null,
  units_per_purchase_unit integer not null,
  updated_by_user_id uuid references public.admin_users(user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint material_unit_configs_base_unit_check check (base_unit in ('pcs','g','ml','mm')),
  constraint material_unit_configs_purchase_unit_check check (length(btrim(purchase_unit)) between 1 and 24),
  constraint material_unit_configs_conversion_check check (units_per_purchase_unit > 0)
);

create trigger material_unit_configs_set_updated_at
before update on public.material_unit_configs
for each row execute function public.set_updated_at();

alter table public.material_unit_configs enable row level security;
alter table public.material_unit_configs force row level security;
drop policy if exists material_unit_configs_owner_admin_select on public.material_unit_configs;
create policy material_unit_configs_owner_admin_select on public.material_unit_configs
for select to authenticated using (private.m2b_is_owner_admin());
drop policy if exists material_unit_configs_owner_admin_write on public.material_unit_configs;
create policy material_unit_configs_owner_admin_write on public.material_unit_configs
for all to authenticated using (private.m2b_is_owner_admin()) with check (private.m2b_is_owner_admin());
revoke all on public.material_unit_configs from anon, authenticated;
grant select, insert, update on public.material_unit_configs to authenticated;

create table if not exists public.material_cost_balances (
  variant_id uuid primary key references public.product_variants(id) on delete restrict,
  quantity_on_hand_base integer not null default 0,
  inventory_value numeric(18,6) not null default 0,
  average_cost_per_base_unit numeric(18,8) not null default 0,
  cost_status text not null default 'CURRENT',
  updated_at timestamptz not null default now(),
  constraint material_cost_balances_qty_check check (quantity_on_hand_base >= 0),
  constraint material_cost_balances_value_check check (inventory_value >= 0),
  constraint material_cost_balances_avg_check check (average_cost_per_base_unit >= 0),
  constraint material_cost_balances_status_check check (cost_status in ('CURRENT','NEEDS_RECONCILIATION'))
);

alter table public.material_cost_balances enable row level security;
alter table public.material_cost_balances force row level security;
drop policy if exists material_cost_balances_owner_admin_select on public.material_cost_balances;
create policy material_cost_balances_owner_admin_select on public.material_cost_balances
for select to authenticated using (private.m2b_is_owner_admin());
revoke all on public.material_cost_balances from anon, authenticated;
grant select on public.material_cost_balances to authenticated;

create table if not exists public.material_purchase_cost_history (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete restrict,
  stock_movement_id uuid not null unique references public.stock_movements(id) on delete restrict,
  supplier_id uuid references public.suppliers(id) on delete restrict,
  purchase_quantity numeric(18,6) not null,
  purchase_unit text not null,
  base_quantity integer not null,
  base_unit text not null,
  purchase_unit_cost numeric(18,6) not null,
  total_cost numeric(18,6) not null,
  base_unit_cost numeric(18,8) not null,
  reference text,
  note text,
  idempotency_key text not null unique,
  received_by_user_id uuid not null references public.admin_users(user_id),
  received_at timestamptz not null default now(),
  constraint material_purchase_cost_history_qty_check check (purchase_quantity > 0 and base_quantity > 0),
  constraint material_purchase_cost_history_cost_check check (purchase_unit_cost >= 0 and total_cost >= 0 and base_unit_cost >= 0)
);

create index if not exists material_purchase_cost_history_variant_date_idx
on public.material_purchase_cost_history(variant_id, received_at desc);

alter table public.material_purchase_cost_history enable row level security;
alter table public.material_purchase_cost_history force row level security;
drop policy if exists material_purchase_cost_history_owner_admin_select on public.material_purchase_cost_history;
create policy material_purchase_cost_history_owner_admin_select on public.material_purchase_cost_history
for select to authenticated using (private.m2b_is_owner_admin());
revoke all on public.material_purchase_cost_history from anon, authenticated;
grant select on public.material_purchase_cost_history to authenticated;

create or replace function private.prevent_material_cost_history_mutation()
returns trigger
language plpgsql
set search_path = public, private, pg_temp
as $$
begin
  raise exception 'material_purchase_cost_history is immutable; use a reversing stock adjustment and a new receipt';
end;
$$;

drop trigger if exists prevent_material_cost_history_update on public.material_purchase_cost_history;
create trigger prevent_material_cost_history_update
before update or delete on public.material_purchase_cost_history
for each row execute function private.prevent_material_cost_history_mutation();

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

  if v_cost.quantity_on_hand_base = 0 and v_balance.quantity_on_hand > 0 then
    raise exception 'Existing material stock has no cost baseline. Reconcile its opening value before receiving more stock.' using errcode = '22023';
  end if;
  if v_cost.quantity_on_hand_base <> v_balance.quantity_on_hand then
    raise exception 'Material stock and costing balance are out of sync. Reconcile before receiving.' using errcode = '22023';
  end if;

  v_old_value := v_cost.inventory_value;
  v_new_qty := v_balance.quantity_on_hand + v_base_qty_int;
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

revoke all on function private.prevent_material_cost_history_mutation() from public;
revoke all on function trry_api.receive_material_stock(uuid, uuid, numeric, numeric, uuid, text, text, text) from public;
grant execute on function trry_api.receive_material_stock(uuid, uuid, numeric, numeric, uuid, text, text, text) to authenticated;
