-- ============================================================
-- Row Level Security
-- ------------------------------------------------------------
-- §7: "aplicar con RLS, no sólo ocultando botones". Esconder el botón de
-- reportes no impide que alguien abra la consola y consulte la tabla, así
-- que el permiso real vive acá.
--
-- Resumen:
--   admin   → todo
--   cajero  → POS y caja completos; inventario y catálogo sólo lectura;
--             sin acceso a compras, costos ni reportes agregados.
-- ============================================================

alter table perfiles                enable row level security;
alter table configuracion           enable row level security;
alter table categorias              enable row level security;
alter table proveedores             enable row level security;
alter table productos               enable row level security;
alter table compras                 enable row level security;
alter table compra_items            enable row level security;
alter table clientes                enable row level security;
alter table cajas                   enable row level security;
alter table movimientos_caja        enable row level security;
alter table ventas                  enable row level security;
alter table venta_items             enable row level security;
alter table venta_pagos             enable row level security;
alter table movimientos_inventario  enable row level security;

-- ------------------------------------------------------------
-- Perfiles
-- ------------------------------------------------------------
create policy perfiles_lectura on perfiles
  for select to authenticated using (es_personal());

create policy perfiles_admin_escribe on perfiles
  for all to authenticated using (es_admin()) with check (es_admin());

-- Cada quien puede corregir su propio nombre, pero no su rol.
create policy perfiles_propio_nombre on perfiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and rol = (select rol from perfiles p where p.id = auth.uid()));

-- ------------------------------------------------------------
-- Configuración: todos la leen (el ticket la necesita), sólo admin la toca.
-- ------------------------------------------------------------
create policy configuracion_lectura on configuracion
  for select to authenticated using (es_personal());
create policy configuracion_admin on configuracion
  for update to authenticated using (es_admin()) with check (es_admin());

-- ------------------------------------------------------------
-- Catálogo: el cajero lee para poder vender, pero no edita precios (§9).
-- ------------------------------------------------------------
create policy categorias_lectura on categorias
  for select to authenticated using (es_personal());
create policy categorias_admin on categorias
  for all to authenticated using (es_admin()) with check (es_admin());

create policy proveedores_lectura on proveedores
  for select to authenticated using (es_admin());
create policy proveedores_admin on proveedores
  for all to authenticated using (es_admin()) with check (es_admin());

create policy productos_lectura on productos
  for select to authenticated using (es_personal());
create policy productos_admin on productos
  for all to authenticated using (es_admin()) with check (es_admin());

-- ------------------------------------------------------------
-- Compras: costo de adquisición. Sólo admin, ni siquiera lectura al cajero.
-- ------------------------------------------------------------
create policy compras_admin on compras
  for all to authenticated using (es_admin()) with check (es_admin());
create policy compra_items_admin on compra_items
  for all to authenticated using (es_admin()) with check (es_admin());

-- ------------------------------------------------------------
-- Clientes: el cajero los necesita en el POS (F4) y puede darlos de alta.
-- ------------------------------------------------------------
create policy clientes_lectura on clientes
  for select to authenticated using (es_personal());
create policy clientes_alta on clientes
  for insert to authenticated with check (es_personal());
create policy clientes_edicion on clientes
  for update to authenticated using (es_personal()) with check (es_personal());
create policy clientes_baja on clientes
  for delete to authenticated using (es_admin());

-- ------------------------------------------------------------
-- Caja: el cajero abre, mueve y cierra la suya.
-- ------------------------------------------------------------
create policy cajas_lectura on cajas
  for select to authenticated
  using (es_admin() or usuario_apertura = auth.uid());
create policy cajas_escritura on cajas
  for all to authenticated using (es_personal()) with check (es_personal());

create policy movimientos_caja_lectura on movimientos_caja
  for select to authenticated
  using (es_admin() or exists (
    select 1 from cajas c where c.id = caja_id and c.usuario_apertura = auth.uid()
  ));
create policy movimientos_caja_alta on movimientos_caja
  for insert to authenticated with check (es_personal());

-- ------------------------------------------------------------
-- Ventas: el cajero ve y crea; anular y borrar es de admin.
-- ------------------------------------------------------------
create policy ventas_lectura on ventas
  for select to authenticated using (es_personal());
create policy ventas_alta on ventas
  for insert to authenticated with check (es_personal() and usuario_id = auth.uid());
create policy ventas_anulacion on ventas
  for update to authenticated using (es_admin()) with check (es_admin());

create policy venta_items_lectura on venta_items
  for select to authenticated using (es_personal());
create policy venta_items_alta on venta_items
  for insert to authenticated with check (es_personal());

create policy venta_pagos_lectura on venta_pagos
  for select to authenticated using (es_personal());
create policy venta_pagos_alta on venta_pagos
  for insert to authenticated with check (es_personal());

-- ------------------------------------------------------------
-- Kardex: se lee, jamás se escribe a mano. Ni el admin: la única vía es
-- registrar_movimiento_inventario(), que es SECURITY DEFINER y salta RLS.
-- ------------------------------------------------------------
create policy movimientos_inventario_lectura on movimientos_inventario
  for select to authenticated using (es_personal());

-- ------------------------------------------------------------
-- Permisos de tabla
-- ------------------------------------------------------------
-- RLS filtra filas, pero sólo entra en juego si el rol tiene permiso sobre
-- la tabla. Supabase concede por defecto todo a `anon` y `authenticated`;
-- acá lo revocamos y damos únicamente lo que cada rol necesita, para que el
-- permiso quede escrito y no dependa de un default del proveedor.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated;

-- Nadie sin sesión toca nada. El catálogo público llega en la Fase 3, con
-- su propia vista de sólo lectura.
-- (a `anon` no se le concede ninguna tabla)

-- Lectura: las políticas de arriba deciden qué filas ve cada rol.
grant select on
  perfiles, configuracion, categorias, proveedores, productos,
  compras, compra_items, clientes, cajas, movimientos_caja,
  ventas, venta_items, venta_pagos, movimientos_inventario
to authenticated;

-- Escritura directa: sólo donde hay una política que la acote.
grant insert, update on perfiles to authenticated;
grant update on configuracion to authenticated;
grant insert, update, delete on categorias, proveedores, productos to authenticated;
grant insert, update, delete on compras, compra_items to authenticated;
grant insert, update, delete on clientes to authenticated;
grant insert, update on cajas to authenticated;
grant insert on movimientos_caja to authenticated;
grant insert, update on ventas, venta_items, venta_pagos to authenticated;

-- El número correlativo de venta.
grant usage on sequence ventas_numero_seq to authenticated;

-- El kardex no recibe INSERT: la única vía es registrar_movimiento_inventario(),
-- que es SECURITY DEFINER y corre con los permisos del dueño del esquema.

-- ------------------------------------------------------------
-- Permisos de ejecución de las funciones de negocio.
-- ------------------------------------------------------------
revoke execute on function registrar_movimiento_inventario(uuid, text, int, uuid, uuid, text, boolean) from public;
grant  execute on function registrar_venta(text, jsonb, text, jsonb, uuid, numeric, numeric, text, timestamptz) to authenticated;
grant  execute on function anular_venta(uuid, text) to authenticated;
grant  execute on function registrar_compra(uuid, text, jsonb, text, date, text) to authenticated;
grant  execute on function ajustar_stock(uuid, int, text) to authenticated;
grant  execute on function abrir_caja(numeric) to authenticated;
grant  execute on function cerrar_caja(numeric, text) to authenticated;
grant  execute on function registrar_movimiento_caja(text, numeric, text) to authenticated;
grant  execute on function calcular_efectivo_esperado(uuid) to authenticated;
grant  execute on function buscar_productos(text, int, boolean) to authenticated;
