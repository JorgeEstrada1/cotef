\set ON_ERROR_STOP on
-- El cajero es el segundo usuario, así que el trigger le da rol 'cajero'.
select set_usuario('22222222-2222-2222-2222-222222222222');
select nombre, rol from perfiles where id = auth.uid();

-- Actuamos como el rol `authenticated`, que es el que usa la app.
set role authenticated;

\echo ''
\echo '=== El cajero SÍ puede leer productos (los necesita para vender) ==='
select count(*) > 0 as puede_leer_productos from productos;

\echo ''
\echo '=== El cajero NO puede ver proveedores ni costos de compra ==='
select count(*) as proveedores_visibles from proveedores;
select count(*) as compras_visibles from compras;

\echo ''
\echo '=== El cajero NO puede editar precios (§9) ==='
do $$
declare afectadas int;
begin
  update productos set precio_venta = 1 where sku = 'LIB-00001';
  get diagnostics afectadas = row_count;
  if afectadas = 0 then
    raise notice 'OK: la política RLS no dejó cambiar ningún precio';
  else
    raise exception 'FALLA: el cajero cambió % precios', afectadas;
  end if;
end $$;

\echo ''
\echo '=== El cajero NO puede dar de alta productos ==='
do $$
begin
  insert into productos (tipo, sku, titulo, precio_venta) values ('libro','X-1','Pirata',1);
  raise exception 'FALLA: el cajero creó un producto';
exception when insufficient_privilege then
  raise notice 'OK: RLS bloqueó el alta de producto';
end $$;

\echo ''
\echo '=== El cajero NO puede anular ventas ==='
do $$
begin
  perform anular_venta((select id from ventas where estado='completada' limit 1), 'prueba');
  raise exception 'FALLA: el cajero anuló una venta';
exception when insufficient_privilege then
  raise notice 'OK: %', sqlerrm;
end $$;

\echo ''
\echo '=== El cajero NO puede ajustar stock ==='
do $$
begin
  perform ajustar_stock((select id from productos where sku='LIB-00001'), 5, 'prueba');
  raise exception 'FALLA: el cajero ajustó stock';
exception when insufficient_privilege then
  raise notice 'OK: %', sqlerrm;
end $$;

\echo ''
\echo '=== El cajero NO puede escribir en el kardex a mano ==='
do $$
begin
  insert into movimientos_inventario (producto_id, tipo, cantidad, stock_resultante, usuario_id)
  values ((select id from productos where sku='LIB-00001'), 'ajuste', 500, 500, auth.uid());
  raise exception 'FALLA: escribió en el kardex';
exception when insufficient_privilege then
  raise notice 'OK: el kardex sólo se escribe por las funciones de negocio';
end $$;

\echo ''
\echo '=== El cajero SÍ puede vender y manejar su caja ==='
reset role;
select set_usuario('11111111-1111-1111-1111-111111111111');
select abrir_caja(200) is not null as admin_reabre_caja;

select set_usuario('22222222-2222-2222-2222-222222222222');
set role authenticated;
select
  case when (registrar_venta('venta-cajero',
    jsonb_build_array(jsonb_build_object(
      'producto_id', (select id from productos where sku='LIB-00002'),
      'cantidad', 1, 'precio_unitario', 135, 'descuento', 0)),
    'qr')).numero is not null
  then 'OK: el cajero pudo cobrar' else 'FALLA' end as resultado;

select case when registrar_movimiento_caja('egreso', 10, 'Pan') is not null
       then 'OK: el cajero pudo registrar un egreso de caja' else 'FALLA' end as resultado;
