-- ============================================================
-- Kardex: toda variación de stock pasa por aquí (regla 6.1)
-- ============================================================
create table movimientos_inventario (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references productos(id) on delete restrict,
  tipo text not null check (tipo in (
    'ingreso', 'venta', 'ajuste',
    'devolucion_cliente', 'devolucion_proveedor', 'merma',
    'anulacion_venta'   -- regla 6.3: anular genera el movimiento inverso
  )),
  cantidad int not null check (cantidad <> 0),
  stock_resultante int not null,
  referencia_id uuid,
  motivo text,
  usuario_id uuid not null references perfiles(id),
  creado_en timestamptz not null default now()
);

create index movimientos_producto_fecha_idx on movimientos_inventario (producto_id, creado_en desc);
create index movimientos_referencia_idx on movimientos_inventario (referencia_id) where referencia_id is not null;
create index movimientos_tipo_idx on movimientos_inventario (tipo);

comment on table movimientos_inventario is
  'Kardex. La suma de cantidad por producto debe ser siempre igual a productos.stock.';

-- ------------------------------------------------------------
-- Candado: prohibido tocar productos.stock con un UPDATE suelto.
-- ------------------------------------------------------------
-- Sin esto la regla 6.1 sería sólo una convención. El único camino
-- legítimo para mover stock es registrar_movimiento_inventario(), que
-- levanta esta bandera de sesión mientras hace su trabajo.
create or replace function proteger_stock()
returns trigger
language plpgsql
as $$
begin
  if new.stock is distinct from old.stock
     and coalesce(current_setting('libreria.movimiento_en_curso', true), 'no') <> 'si' then
    raise exception
      'El stock no se modifica directamente. Usá registrar_movimiento_inventario() para que quede en el kardex.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger productos_stock_protegido
  before update on productos
  for each row execute function proteger_stock();

-- ------------------------------------------------------------
-- Única puerta de entrada al stock.
-- ------------------------------------------------------------
create or replace function registrar_movimiento_inventario(
  p_producto_id uuid,
  p_tipo text,
  p_cantidad int,             -- positivo suma, negativo resta
  p_usuario_id uuid,
  p_referencia_id uuid default null,
  p_motivo text default null,
  p_permitir_negativo boolean default false
)
returns movimientos_inventario
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stock_actual int;
  v_stock_nuevo int;
  v_titulo text;
  v_movimiento movimientos_inventario;
begin
  if p_cantidad = 0 then
    raise exception 'Un movimiento de inventario no puede ser de cantidad cero.';
  end if;

  -- FOR UPDATE serializa dos ventas simultáneas del último ejemplar.
  select stock, titulo into v_stock_actual, v_titulo
  from productos where id = p_producto_id for update;

  if not found then
    raise exception 'El producto % no existe.', p_producto_id;
  end if;

  v_stock_nuevo := v_stock_actual + p_cantidad;

  if v_stock_nuevo < 0 and not p_permitir_negativo then
    raise exception 'Stock insuficiente de "%": hay % y se piden %.',
      v_titulo, v_stock_actual, abs(p_cantidad)
      using errcode = 'check_violation';
  end if;

  perform set_config('libreria.movimiento_en_curso', 'si', true);
  update productos set stock = v_stock_nuevo where id = p_producto_id;
  perform set_config('libreria.movimiento_en_curso', 'no', true);

  insert into movimientos_inventario
    (producto_id, tipo, cantidad, stock_resultante, referencia_id, motivo, usuario_id)
  values
    (p_producto_id, p_tipo, p_cantidad, v_stock_nuevo, p_referencia_id, p_motivo, p_usuario_id)
  returning * into v_movimiento;

  return v_movimiento;
end;
$$;

comment on function registrar_movimiento_inventario is
  'Única forma de mover stock. Bloquea la fila del producto, valida el negativo y escribe el kardex en la misma transacción.';

-- Ajuste manual con motivo obligatorio (§5.2).
create or replace function ajustar_stock(
  p_producto_id uuid,
  p_stock_contado int,
  p_motivo text
)
returns movimientos_inventario
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stock_actual int;
  v_diferencia int;
begin
  if not es_admin() then
    raise exception 'Sólo un administrador puede ajustar stock.' using errcode = '42501';
  end if;
  if p_motivo is null or btrim(p_motivo) = '' then
    raise exception 'El ajuste de stock necesita un motivo.';
  end if;
  if p_stock_contado < 0 then
    raise exception 'El stock contado no puede ser negativo.';
  end if;

  select stock into v_stock_actual from productos where id = p_producto_id for update;
  if not found then
    raise exception 'El producto % no existe.', p_producto_id;
  end if;

  v_diferencia := p_stock_contado - v_stock_actual;
  if v_diferencia = 0 then
    raise exception 'El stock contado ya coincide con el del sistema (%).', v_stock_actual;
  end if;

  return registrar_movimiento_inventario(
    p_producto_id, 'ajuste', v_diferencia, auth.uid(), null, btrim(p_motivo), true
  );
end;
$$;
