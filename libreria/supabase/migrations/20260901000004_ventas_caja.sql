-- ============================================================
-- Clientes
-- ============================================================
create table clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (nombre <> ''),
  documento text,
  telefono text,
  email text,
  notas text,
  creado_en timestamptz not null default now()
);

create index clientes_nombre_idx on clientes using gin (nombre extensions.gin_trgm_ops);
create index clientes_documento_idx on clientes (documento) where documento is not null;

-- ============================================================
-- Caja
-- ============================================================
create table cajas (
  id uuid primary key default gen_random_uuid(),
  usuario_apertura uuid not null references perfiles(id),
  monto_inicial numeric(12,2) not null check (monto_inicial >= 0),
  abierta_en timestamptz not null default now(),
  usuario_cierre uuid references perfiles(id),
  monto_declarado numeric(12,2),
  monto_sistema numeric(12,2),
  diferencia numeric(12,2),
  notas_cierre text,
  cerrada_en timestamptz,
  estado text not null default 'abierta' check (estado in ('abierta', 'cerrada')),
  -- Una caja cerrada tiene arqueo completo; una abierta no tiene ninguno.
  constraint cierre_completo check (
    (estado = 'abierta'  and cerrada_en is null and monto_declarado is null and usuario_cierre is null)
    or
    (estado = 'cerrada' and cerrada_en is not null and monto_declarado is not null and usuario_cierre is not null)
  )
);

-- Como mucho una caja abierta a la vez: si hubiera dos, ninguna cuadraría.
create unique index caja_unica_abierta on cajas ((estado)) where estado = 'abierta';

-- Movimientos manuales de caja (§5.4). Sin esto el arqueo nunca cierra
-- cuando alguien saca Bs 20 para el pan.
create table movimientos_caja (
  id uuid primary key default gen_random_uuid(),
  caja_id uuid not null references cajas(id) on delete cascade,
  tipo text not null check (tipo in ('ingreso', 'egreso')),
  monto numeric(12,2) not null check (monto > 0),
  motivo text not null check (motivo <> ''),
  usuario_id uuid not null references perfiles(id),
  creado_en timestamptz not null default now()
);

create index movimientos_caja_caja_idx on movimientos_caja (caja_id);

-- ============================================================
-- Ventas
-- ============================================================
create table ventas (
  id uuid primary key default gen_random_uuid(),
  numero serial not null unique,
  caja_id uuid references cajas(id) on delete restrict,
  cliente_id uuid references clientes(id) on delete set null,
  fecha timestamptz not null default now(),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  descuento numeric(12,2) not null default 0 check (descuento >= 0),
  total numeric(12,2) not null check (total >= 0),
  metodo_pago text not null check (metodo_pago in ('efectivo', 'qr', 'tarjeta', 'transferencia', 'mixto')),
  monto_recibido numeric(12,2),
  cambio numeric(12,2),
  estado text not null default 'completada' check (estado in ('completada', 'anulada')),
  usuario_id uuid not null references perfiles(id),
  notas text,
  -- Clave que genera el POS antes de intentar guardar. Si la venta se hizo
  -- offline y la cola reintenta, el UNIQUE impide cobrarla dos veces.
  clave_idempotencia text not null unique,
  anulada_en timestamptz,
  anulada_por uuid references perfiles(id),
  motivo_anulacion text
);

create index ventas_fecha_idx on ventas (fecha desc);
create index ventas_caja_idx on ventas (caja_id);
create index ventas_cliente_idx on ventas (cliente_id);
create index ventas_estado_idx on ventas (estado);

create table venta_items (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references ventas(id) on delete cascade,
  producto_id uuid not null references productos(id) on delete restrict,
  cantidad int not null check (cantidad > 0),
  precio_unitario numeric(12,2) not null check (precio_unitario >= 0),
  -- Regla 6.4: congelado al vender, para que el margen histórico no se mueva.
  costo_unitario numeric(12,2) not null check (costo_unitario >= 0),
  descuento numeric(12,2) not null default 0 check (descuento >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  -- Copiados al vender: el reporte de consignación no debe cambiar si mañana
  -- el producto deja de ser de consignación.
  en_consignacion boolean not null default false,
  proveedor_consignacion_id uuid references proveedores(id) on delete set null
);

create index venta_items_venta_idx on venta_items (venta_id);
create index venta_items_producto_idx on venta_items (producto_id);
create index venta_items_consignacion_idx on venta_items (proveedor_consignacion_id)
  where en_consignacion;

-- Desglose de pago. Sólo se usa cuando metodo_pago = 'mixto', pero se llena
-- siempre para que los reportes lean de un único lugar.
create table venta_pagos (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references ventas(id) on delete cascade,
  metodo text not null check (metodo in ('efectivo', 'qr', 'tarjeta', 'transferencia')),
  monto numeric(12,2) not null check (monto > 0)
);

create index venta_pagos_venta_idx on venta_pagos (venta_id);
