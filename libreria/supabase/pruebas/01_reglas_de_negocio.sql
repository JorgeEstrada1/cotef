\set ON_ERROR_STOP on
\timing off

-- ============ Preparación ============
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin@test.bo'),
  ('22222222-2222-2222-2222-222222222222', 'cajero@test.bo');

select set_usuario('11111111-1111-1111-1111-111111111111');

insert into categorias (nombre) values ('Narrativa');

insert into proveedores (nombre, es_consignacion, porcentaje_libreria)
values ('Distribuidora Andes', false, null), ('Editorial Plural', true, 35);

insert into productos (tipo, sku, isbn, titulo, autor, precio_venta, stock_minimo)
values
  ('libro', 'LIB-00001', '9788437604947', 'Cien años de soledad', 'García Márquez', 120, 2),
  ('libro', 'LIB-00002', '9788420471839', 'Rayuela', 'Cortázar', 135, 2),
  ('articulo', 'ART-00001', null, 'Cuaderno A5', null, 42, 5);

\echo ''
\echo '=== 1. Costo promedio ponderado (regla 6.5) ==='
-- 10 unidades a Bs 50
select registrar_compra(
  (select id from proveedores where nombre = 'Distribuidora Andes'),
  'compra',
  jsonb_build_array(jsonb_build_object(
    'producto_id', (select id from productos where sku='LIB-00001'), 'cantidad', 10, 'costo_unitario', 50)),
  'FAC-001'
) is not null as compra_1_ok;

select stock, costo_promedio from productos where sku='LIB-00001';

-- 10 más a Bs 70 → promedio esperado 60
select registrar_compra(
  (select id from proveedores where nombre = 'Distribuidora Andes'),
  'compra',
  jsonb_build_array(jsonb_build_object(
    'producto_id', (select id from productos where sku='LIB-00001'), 'cantidad', 10, 'costo_unitario', 70)),
  'FAC-002'
) is not null as compra_2_ok;

select
  stock,
  costo_promedio,
  case when stock = 20 and costo_promedio = 60.00
       then 'OK: 20 unidades a costo promedio 60' else 'FALLA' end as resultado
from productos where sku='LIB-00001';

-- Stock para los otros dos
select registrar_compra(
  (select id from proveedores where nombre = 'Distribuidora Andes'), 'compra',
  jsonb_build_array(
    jsonb_build_object('producto_id', (select id from productos where sku='LIB-00002'), 'cantidad', 8, 'costo_unitario', 71),
    jsonb_build_object('producto_id', (select id from productos where sku='ART-00001'), 'cantidad', 30, 'costo_unitario', 18)),
  'FAC-003') is not null as compra_3_ok;

\echo ''
\echo '=== 2. El stock no se puede tocar a mano (regla 6.1) ==='
do $$
begin
  update productos set stock = 999 where sku = 'LIB-00001';
  raise exception 'FALLA: el UPDATE directo pasó';
exception when check_violation then
  raise notice 'OK: %', sqlerrm;
end $$;

\echo ''
\echo '=== 3. Vender sin caja abierta está bloqueado (§5.1) ==='
do $$
begin
  perform registrar_venta('bloqueo-1',
    jsonb_build_array(jsonb_build_object(
      'producto_id', (select id from productos where sku='LIB-00001'),
      'cantidad', 1, 'precio_unitario', 120, 'descuento', 0)),
    'qr');
  raise exception 'FALLA: vendió sin caja';
exception when check_violation then
  raise notice 'OK: %', sqlerrm;
end $$;

\echo ''
\echo '=== 4. Abrir caja y hacer 10 ventas ==='
select monto_inicial, estado from abrir_caja(300);

do $$
declare
  v_libro uuid := (select id from productos where sku='LIB-00001');
  v_cuaderno uuid := (select id from productos where sku='ART-00001');
  i int;
begin
  for i in 1..10 loop
    perform registrar_venta(
      'venta-' || i,
      jsonb_build_array(
        jsonb_build_object('producto_id', v_libro, 'cantidad', 1, 'precio_unitario', 120, 'descuento', 0),
        jsonb_build_object('producto_id', v_cuaderno, 'cantidad', 2, 'precio_unitario', 42, 'descuento', 0)),
      case when i % 3 = 0 then 'qr' else 'efectivo' end,
      '[]'::jsonb, null, 0,
      case when i % 3 = 0 then null else 300 end
    );
  end loop;
end $$;

select count(*) as ventas, sum(total) as total_vendido from ventas where estado='completada';

\echo ''
\echo '=== 5. El stock refleja las ventas ==='
select
  sku, stock,
  case when sku='LIB-00001' and stock = 10 then 'OK: 20 - 10 vendidos'
       when sku='ART-00001' and stock = 10 then 'OK: 30 - 20 vendidos'
       else 'revisar' end as resultado
from productos where sku in ('LIB-00001','ART-00001') order by sku;

\echo ''
\echo '=== 6. El kardex cuadra con el stock ==='
select
  p.sku, p.stock, sum(m.cantidad) as suma_kardex,
  case when p.stock = sum(m.cantidad) then 'OK' else 'DESCUADRE' end as resultado
from productos p join movimientos_inventario m on m.producto_id = p.id
group by p.id, p.sku, p.stock order by p.sku;

\echo ''
\echo '=== 7. Costo congelado en la venta (regla 6.4) ==='
-- Sube el costo con un ingreso caro; las ventas viejas no deben moverse.
select registrar_compra(
  (select id from proveedores where nombre='Distribuidora Andes'), 'compra',
  jsonb_build_array(jsonb_build_object(
    'producto_id', (select id from productos where sku='LIB-00001'), 'cantidad', 10, 'costo_unitario', 200)),
  'FAC-CARO') is not null as compra_cara_ok;

select
  (select costo_promedio from productos where sku='LIB-00001') as costo_ahora,
  (select distinct costo_unitario from venta_items
    where producto_id = (select id from productos where sku='LIB-00001')) as costo_en_ventas,
  case when (select distinct costo_unitario from venta_items
              where producto_id=(select id from productos where sku='LIB-00001')) = 60.00
       then 'OK: las ventas conservan el costo de 60' else 'FALLA' end as resultado;

\echo ''
\echo '=== 8. Idempotencia de la cola offline ==='
select registrar_venta('venta-1',
  jsonb_build_array(jsonb_build_object(
    'producto_id', (select id from productos where sku='LIB-00002'),
    'cantidad', 1, 'precio_unitario', 135, 'descuento', 0)),
  'qr') is not null as reintento_ok;

select
  count(*) as ventas_con_esa_clave,
  case when count(*) = 1 then 'OK: el reintento no duplicó' else 'FALLA' end as resultado
from ventas where clave_idempotencia = 'venta-1';

select
  stock,
  case when stock = 8 then 'OK: el reintento tampoco descontó stock de más' else 'FALLA' end as resultado
from productos where sku='LIB-00002';

\echo ''
\echo '=== 9. Sin stock no se vende (regla 6.2) ==='
do $$
begin
  perform registrar_venta('sobregiro',
    jsonb_build_array(jsonb_build_object(
      'producto_id', (select id from productos where sku='LIB-00001'),
      'cantidad', 9999, 'precio_unitario', 120, 'descuento', 0)),
    'qr');
  raise exception 'FALLA: vendió sin stock';
exception when check_violation then
  raise notice 'OK: %', sqlerrm;
end $$;

\echo ''
\echo '=== 10. Anular revierte el inventario (regla 6.3) ==='
select stock as stock_antes from productos where sku='LIB-00001';
select numero, estado from anular_venta((select id from ventas where clave_idempotencia='venta-2'), 'Cliente se arrepintió');
-- 20 tras el ingreso caro del paso 7, más el ejemplar que devuelve la anulación.
select
  stock as stock_despues,
  case when stock = 21 then 'OK: volvió el ejemplar al stock' else 'FALLA' end as resultado
from productos where sku='LIB-00001';

-- La venta anulada tampoco debe seguir contando como efectivo en el arqueo.
select
  case when calcular_efectivo_esperado((select id from cajas where estado='abierta')) = 1524.00
       then 'OK: el arqueo descontó la venta anulada' else 'FALLA' end as resultado_arqueo;
select tipo, cantidad, motivo from movimientos_inventario where tipo='anulacion_venta';

\echo ''
\echo '=== 11. Arqueo de caja ==='
select registrar_movimiento_caja('egreso', 25, 'Taxi al proveedor') is not null as egreso_ok;
select calcular_efectivo_esperado((select id from cajas where estado='abierta')) as efectivo_esperado;

select monto_sistema, monto_declarado, diferencia,
  case when diferencia = 0 then 'OK: caja cuadrada' else 'con diferencia' end as resultado
from cerrar_caja((select calcular_efectivo_esperado(id) from cajas where estado='abierta'));
