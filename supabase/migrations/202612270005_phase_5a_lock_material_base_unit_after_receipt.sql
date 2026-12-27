-- Keep a material's base unit stable once stock has ever moved.
-- Purchase-unit labels and conversion factors may still change for future receipts;
-- each historical receipt retains its own base quantity and base-unit cost.
create or replace function private.prevent_material_base_unit_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private, pg_temp
as $$
begin
  if new.base_unit is distinct from old.base_unit and (
    exists (select 1 from public.material_purchase_cost_history h where h.variant_id = old.variant_id)
    or exists (select 1 from public.inventory_balances b where b.variant_id = old.variant_id and b.quantity_on_hand > 0)
    or exists (select 1 from public.stock_movements m where m.variant_id = old.variant_id)
  ) then
    raise exception 'Base unit is locked after the first stock movement or purchase receipt. Create a new material variant or use a controlled reconciliation.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_material_base_unit_change on public.material_unit_configs;
create trigger prevent_material_base_unit_change
before update of base_unit on public.material_unit_configs
for each row execute function private.prevent_material_base_unit_change();

revoke all on function private.prevent_material_base_unit_change() from public;
