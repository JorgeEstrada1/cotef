-- ============================================================
-- Compras / ingreso de mercadería
-- ============================================================
create table compras (
  id uuid primary key default gen_random_uuid(),
  proveedor_id uuid references proveedores(id) on delete restrict,
  numero_documento text,
  fecha date not null default current_date,
  total numeric(12,2) not null default 0 check (total >= 0),
  tipo text not null check (tipo in ('compra', 'consignacion')),
  notas text,
  usuario_id uuid not null references perfiles(id),
  creado_en timestamptz not null default now()
);

create table compra_items (
  id uuid primary key default gen_random_uuid(),
  compra_id uuid not null references compras(id) on delete cascade,
  producto_id uuid not null references productos(id) on delete restrict,
  cantidad int not null check (cantidad > 0),
  costo_unitario numeric(12,2) not null check (costo_unitario >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0)
);

create index compra_items_compra_idx on compra_items (compra_id);
create index compra_items_producto_idx on compra_items (producto_id);
create index compras_fecha_idx on compras (fecha desc);
create index compras_proveedor_idx on compras (proveedor_id);
