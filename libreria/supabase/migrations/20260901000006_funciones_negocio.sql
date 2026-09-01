-- ============================================================
-- Registrar una venta completa, en una sola transacción.
-- ------------------------------------------------------------
-- El POS manda las líneas como JSON; la función congela precio y costo,
-- descuenta stock por el kardex y guarda el desglose de pago.
-- Es idempotente: si la cola offline reintenta con la misma clave,
-- devuelve la venta que ya existía en vez de duplicarla.
-- ============================================================
create or replace function registrar_venta(
  p_clave_idempotencia text,
  p_items jsonb,             -- [{producto_id, cantidad, precio_unitario, descuento}]
  p_metodo_pago text,
  p_pagos jsonb default '[]'::jsonb,   -- [{metodo, monto}]
  p_cliente_id uuid default null,
  p_descuento_global numeric default 0,
  p_monto_recibido numeric default null,
  p_notas text default null,
  p_fecha timestamptz default null     -- la que traiga una venta offline
)
returns ventas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta ventas;
  v_caja cajas;
  v_item jsonb;
  v_producto productos;
  v_cantidad int;
  v_precio numeric(12,2);
  v_descuento numeric(12,2);
  v_subtotal_linea numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_total numeric(12,2);
  v_cambio numeric(12,2);
  v_permitir_negativo boolean;
  v_suma_pagos numeric(12,2);
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception 'No hay sesión iniciada.' using errcode = '42501';
  end if;

  -- Idempotencia: la venta ya entró en un intento anterior.
  select * into v_venta from ventas where clave_idempotencia = p_clave_idempotencia;
  if found then
    return v_venta;
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'No se puede cobrar un carrito vacío.';
  end if;

  -- §5.1: sin caja abierta no se vende.
  select * into v_caja from cajas where estado = 'abierta' for update;
  if not found then
    raise exception 'No hay una caja abierta. Abrí caja antes de vender.'
      using errcode = 'check_violation';
  end if;

  select permitir_stock_negativo into v_permitir_negativo from configuracion where id;

  insert into ventas (
    caja_id, cliente_id, fecha, subtotal, descuento, total,
    metodo_pago, monto_recibido, cambio, usuario_id, notas, clave_idempotencia
  ) values (
    v_caja.id, p_cliente_id, coalesce(p_fecha, now()), 0, 0, 0,
    p_metodo_pago, p_monto_recibido, 0, v_usuario, p_notas, p_clave_idempotencia
  ) returning * into v_venta;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_producto
    from productos where id = (v_item ->> 'producto_id')::uuid;

    if not found then
      raise exception 'El producto % no existe.', v_item ->> 'producto_id';
    end if;

    v_cantidad  := (v_item ->> 'cantidad')::int;
    v_precio    := round((v_item ->> 'precio_unitario')::numeric, 2);
    v_descuento := round(coalesce((v_item ->> 'descuento')::numeric, 0), 2);

    if v_cantidad <= 0 then
      raise exception 'Cantidad inválida para "%".', v_producto.titulo;
    end if;

    v_subtotal_linea := round(v_precio * v_cantidad - v_descuento, 2);
    if v_subtotal_linea < 0 then
      raise exception 'El descuento de "%" supera el precio de la línea.', v_producto.titulo;
    end if;

    insert into venta_items (
      venta_id, producto_id, cantidad, precio_unitario, costo_unitario,
      descuento, subtotal, en_consignacion, proveedor_consignacion_id
    ) values (
      v_venta.id, v_producto.id, v_cantidad, v_precio,
      v_producto.costo_promedio,           -- regla 6.4: congelado aquí
      v_descuento, v_subtotal_linea,
      v_producto.en_consignacion, v_producto.proveedor_consignacion_id
    );

    perform registrar_movimiento_inventario(
      v_producto.id, 'venta', -v_cantidad, v_usuario, v_venta.id,
      'Venta #' || v_venta.numero, v_permitir_negativo
    );

    v_subtotal := v_subtotal + v_subtotal_linea;
  end loop;

  v_total := round(v_subtotal - round(coalesce(p_descuento_global, 0), 2), 2);
  if v_total < 0 then
    raise exception 'El descuento global (%) supera el subtotal (%).', p_descuento_global, v_subtotal;
  end if;

  -- Desglose de pago. En pago simple se genera solo, así los reportes
  -- leen siempre de venta_pagos sin casos especiales.
  if p_metodo_pago = 'mixto' then
    if jsonb_array_length(p_pagos) < 2 then
      raise exception 'Un pago mixto necesita al menos dos formas de pago.';
    end if;
    insert into venta_pagos (venta_id, metodo, monto)
    select v_venta.id, p ->> 'metodo', round((p ->> 'monto')::numeric, 2)
    from jsonb_array_elements(p_pagos) p;

    select coalesce(sum(monto), 0) into v_suma_pagos from venta_pagos where venta_id = v_venta.id;
    if v_suma_pagos <> v_total then
      raise exception 'Los pagos suman % y el total es %.', v_suma_pagos, v_total;
    end if;
  else
    insert into venta_pagos (venta_id, metodo, monto) values (v_venta.id, p_metodo_pago, v_total);
  end if;

  if p_metodo_pago = 'efectivo' then
    if p_monto_recibido is null or p_monto_recibido < v_total then
      raise exception 'El efectivo recibido (%) no alcanza para cubrir % .',
        coalesce(p_monto_recibido, 0), v_total;
    end if;
    v_cambio := round(p_monto_recibido - v_total, 2);
  else
    v_cambio := 0;
  end if;

  update ventas
     set subtotal = v_subtotal,
         descuento = round(coalesce(p_descuento_global, 0), 2),
         total = v_total,
         cambio = v_cambio
   where id = v_venta.id
   returning * into v_venta;

  return v_venta;
end;
$$;

-- ============================================================
-- Anular una venta (regla 6.3): no se borra, se revierte.
-- ============================================================
create or replace function anular_venta(p_venta_id uuid, p_motivo text)
returns ventas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_venta ventas;
  v_item venta_items;
begin
  if not es_admin() then
    raise exception 'Sólo un administrador puede anular ventas.' using errcode = '42501';
  end if;
  if p_motivo is null or btrim(p_motivo) = '' then
    raise exception 'La anulación necesita un motivo.';
  end if;

  select * into v_venta from ventas where id = p_venta_id for update;
  if not found then
    raise exception 'La venta no existe.';
  end if;
  if v_venta.estado = 'anulada' then
    raise exception 'La venta #% ya estaba anulada.', v_venta.numero;
  end if;

  for v_item in select * from venta_items where venta_id = p_venta_id loop
    perform registrar_movimiento_inventario(
      v_item.producto_id, 'anulacion_venta', v_item.cantidad, auth.uid(), v_venta.id,
      'Anulación de venta #' || v_venta.numero || ': ' || btrim(p_motivo), true
    );
  end loop;

  update ventas
     set estado = 'anulada',
         anulada_en = now(),
         anulada_por = auth.uid(),
         motivo_anulacion = btrim(p_motivo)
   where id = p_venta_id
   returning * into v_venta;

  return v_venta;
end;
$$;

-- ============================================================
-- Registrar compra / ingreso de mercadería (§5.3)
-- ------------------------------------------------------------
-- Recalcula el costo con promedio ponderado (regla 6.5) antes de sumar
-- el stock, porque la fórmula necesita el stock previo.
-- ============================================================
create or replace function registrar_compra(
  p_proveedor_id uuid,
  p_tipo text,                -- 'compra' | 'consignacion'
  p_items jsonb,              -- [{producto_id, cantidad, costo_unitario}]
  p_numero_documento text default null,
  p_fecha date default null,
  p_notas text default null
)
returns compras
language plpgsql
security definer
set search_path = public
as $$
declare
  v_compra compras;
  v_item jsonb;
  v_producto productos;
  v_cantidad int;
  v_costo numeric(12,2);
  v_subtotal numeric(12,2);
  v_total numeric(12,2) := 0;
  v_nuevo_costo numeric(12,2);
  v_stock_base int;
  v_usuario uuid := auth.uid();
begin
  if not es_admin() then
    raise exception 'Sólo un administrador puede registrar ingresos de mercadería.' using errcode = '42501';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'El ingreso no tiene líneas.';
  end if;

  insert into compras (proveedor_id, numero_documento, fecha, total, tipo, notas, usuario_id)
  values (p_proveedor_id, p_numero_documento, coalesce(p_fecha, current_date), 0, p_tipo, p_notas, v_usuario)
  returning * into v_compra;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_producto from productos where id = (v_item ->> 'producto_id')::uuid for update;
    if not found then
      raise exception 'El producto % no existe.', v_item ->> 'producto_id';
    end if;

    v_cantidad := (v_item ->> 'cantidad')::int;
    v_costo    := round((v_item ->> 'costo_unitario')::numeric, 2);
    if v_cantidad <= 0 then
      raise exception 'Cantidad inválida para "%".', v_producto.titulo;
    end if;

    v_subtotal := round(v_costo * v_cantidad, 2);

    insert into compra_items (compra_id, producto_id, cantidad, costo_unitario, subtotal)
    values (v_compra.id, v_producto.id, v_cantidad, v_costo, v_subtotal);

    -- Regla 6.5. Con stock negativo el promedio ponderado no significa nada,
    -- así que en ese caso el ingreso define el costo.
    v_stock_base := greatest(v_producto.stock, 0);
    if v_stock_base + v_cantidad = 0 then
      v_nuevo_costo := v_costo;
    else
      v_nuevo_costo := round(
        (v_stock_base * v_producto.costo_promedio + v_cantidad * v_costo)
        / (v_stock_base + v_cantidad), 2);
    end if;

    update productos
       set costo_promedio = v_nuevo_costo,
           en_consignacion = (p_tipo = 'consignacion'),
           proveedor_consignacion_id = case
             when p_tipo = 'consignacion' then p_proveedor_id
             else proveedor_consignacion_id
           end
     where id = v_producto.id;

    perform registrar_movimiento_inventario(
      v_producto.id, 'ingreso', v_cantidad, v_usuario, v_compra.id,
      case when p_tipo = 'consignacion' then 'Consignación' else 'Compra' end
        || coalesce(' ' || p_numero_documento, ''),
      true
    );

    v_total := v_total + v_subtotal;
  end loop;

  update compras set total = v_total where id = v_compra.id returning * into v_compra;
  return v_compra;
end;
$$;

-- ============================================================
-- Caja: apertura y cierre con arqueo (§5.4)
-- ============================================================
create or replace function abrir_caja(p_monto_inicial numeric)
returns cajas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caja cajas;
begin
  if not es_personal() then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_monto_inicial < 0 then
    raise exception 'El monto inicial no puede ser negativo.';
  end if;
  if exists (select 1 from cajas where estado = 'abierta') then
    raise exception 'Ya hay una caja abierta. Cerrá la anterior antes de abrir otra.';
  end if;

  insert into cajas (usuario_apertura, monto_inicial)
  values (auth.uid(), round(p_monto_inicial, 2))
  returning * into v_caja;

  return v_caja;
end;
$$;

/*
 * Lo que la caja debería tener en efectivo al cerrar:
 *   monto inicial + ventas en efectivo + ingresos manuales - egresos manuales
 *
 * Sólo el efectivo. El QR y la tarjeta no pasan por el cajón, así que
 * incluirlos haría que el arqueo nunca cuadre.
 */
create or replace function calcular_efectivo_esperado(p_caja_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select round(
    (select monto_inicial from cajas where id = p_caja_id)
    + coalesce((
        select sum(vp.monto)
        from venta_pagos vp
        join ventas v on v.id = vp.venta_id
        where v.caja_id = p_caja_id
          and v.estado = 'completada'
          and vp.metodo = 'efectivo'
      ), 0)
    + coalesce((
        select sum(case when tipo = 'ingreso' then monto else -monto end)
        from movimientos_caja where caja_id = p_caja_id
      ), 0)
  , 2);
$$;

create or replace function cerrar_caja(p_monto_declarado numeric, p_notas text default null)
returns cajas
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caja cajas;
  v_esperado numeric(12,2);
begin
  if not es_personal() then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_monto_declarado is null or p_monto_declarado < 0 then
    raise exception 'Declará el monto contado en caja.';
  end if;

  select * into v_caja from cajas where estado = 'abierta' for update;
  if not found then
    raise exception 'No hay ninguna caja abierta.';
  end if;

  v_esperado := calcular_efectivo_esperado(v_caja.id);

  update cajas
     set estado = 'cerrada',
         cerrada_en = now(),
         usuario_cierre = auth.uid(),
         monto_declarado = round(p_monto_declarado, 2),
         monto_sistema = v_esperado,
         diferencia = round(p_monto_declarado - v_esperado, 2),
         notas_cierre = p_notas
   where id = v_caja.id
   returning * into v_caja;

  return v_caja;
end;
$$;

create or replace function registrar_movimiento_caja(
  p_tipo text, p_monto numeric, p_motivo text
)
returns movimientos_caja
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caja_id uuid;
  v_mov movimientos_caja;
begin
  if not es_personal() then
    raise exception 'No autorizado.' using errcode = '42501';
  end if;
  if p_motivo is null or btrim(p_motivo) = '' then
    raise exception 'El movimiento de caja necesita un motivo.';
  end if;
  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor a cero.';
  end if;

  select id into v_caja_id from cajas where estado = 'abierta';
  if not found then
    raise exception 'No hay una caja abierta.';
  end if;

  insert into movimientos_caja (caja_id, tipo, monto, motivo, usuario_id)
  values (v_caja_id, p_tipo, round(p_monto, 2), btrim(p_motivo), auth.uid())
  returning * into v_mov;

  return v_mov;
end;
$$;
