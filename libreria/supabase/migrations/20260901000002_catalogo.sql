-- ============================================================
-- Perfiles y roles
-- ------------------------------------------------------------
-- El brief exige RLS por rol pero no traía dónde guardar el rol.
-- `perfiles` extiende auth.users y es la fuente de verdad de quién
-- es admin y quién cajero.
-- ============================================================
create table perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  rol text not null default 'cajero' check (rol in ('admin', 'cajero')),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

comment on table perfiles is 'Datos y rol de cada usuario. Se crea solo al registrarse (trigger en auth.users).';

-- Al crear un usuario en auth.users le nace su perfil. El primer usuario del
-- sistema es admin; los siguientes son cajeros hasta que un admin los ascienda.
create or replace function crear_perfil_para_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rol text;
begin
  select case when count(*) = 0 then 'admin' else 'cajero' end into v_rol from perfiles;

  insert into perfiles (id, nombre, rol)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'rol', v_rol)
  );
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function crear_perfil_para_usuario();

-- Helpers usados por todas las políticas RLS. `stable` + `security definer`
-- para que consultar perfiles dentro de una política no dispare recursión.
create or replace function rol_actual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select rol from perfiles where id = auth.uid() and activo;
$$;

create or replace function es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(rol_actual() = 'admin', false);
$$;

create or replace function es_personal()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select rol_actual() in ('admin', 'cajero');
$$;

-- ============================================================
-- Configuración de la librería (datos del ticket)
-- ============================================================
create table configuracion (
  id boolean primary key default true check (id),  -- fila única
  nombre_libreria text not null default 'Librería',
  nit text,
  direccion text,
  telefono text,
  mensaje_ticket text default '¡Gracias por su compra!',
  logo_url text,
  permitir_stock_negativo boolean not null default false,
  actualizado_en timestamptz not null default now()
);

insert into configuracion (id) values (true);

comment on column configuracion.permitir_stock_negativo is
  'Regla 6.2: sólo un admin puede activar la venta bajo cero, y queda con advertencia visible.';

-- ============================================================
-- Catálogo
-- ============================================================
create table categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  creado_en timestamptz not null default now()
);

create table proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  nit text,
  contacto text,
  telefono text,
  email text,
  es_consignacion boolean not null default false,
  porcentaje_libreria numeric(5,2) check (porcentaje_libreria is null or (porcentaje_libreria >= 0 and porcentaje_libreria <= 100)),
  notas text,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  -- Un proveedor en consignación sin porcentaje haría imposible liquidarle.
  constraint consignacion_requiere_porcentaje
    check (not es_consignacion or porcentaje_libreria is not null)
);

create table productos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('libro', 'articulo')),
  sku text not null unique check (sku <> ''),
  isbn text unique check (isbn is null or isbn <> ''),
  titulo text not null check (titulo <> ''),
  autor text,
  editorial text,
  anio_edicion int check (anio_edicion is null or (anio_edicion between 1400 and 2200)),
  idioma text default 'es',
  categoria_id uuid references categorias(id) on delete set null,
  descripcion text,
  imagen_url text,
  ubicacion text,
  costo_promedio numeric(12,2) not null default 0 check (costo_promedio >= 0),
  precio_venta numeric(12,2) not null check (precio_venta >= 0),
  stock int not null default 0,
  stock_minimo int not null default 1 check (stock_minimo >= 0),
  en_consignacion boolean not null default false,
  proveedor_consignacion_id uuid references proveedores(id) on delete restrict,
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- Si está en consignación tiene que saberse de quién, para poder liquidar.
  constraint consignacion_requiere_proveedor
    check (not en_consignacion or proveedor_consignacion_id is not null),
  -- El ISBN es de libros; un marcapáginas no tiene ISBN.
  constraint isbn_solo_libros
    check (isbn is null or tipo = 'libro')
);

comment on column productos.stock is
  'Regla 6.1: nunca se actualiza con UPDATE directo. Sólo lo mueve registrar_movimiento_inventario().';

create trigger productos_actualizado_en
  before update on productos
  for each row execute function actualizar_marca_de_tiempo();
