-- ============================================================
-- Búsqueda de productos (§7: < 200 ms con 10.000 productos)
-- ------------------------------------------------------------
-- Columna tsvector generada + GIN. El título pesa más que el autor,
-- y la editorial entra con el peso más bajo.
-- ============================================================
alter table productos
  add column busqueda tsvector
  generated always as (
    setweight(to_tsvector('public.espanol_sin_acentos', coalesce(titulo, '')), 'A') ||
    setweight(to_tsvector('public.espanol_sin_acentos', coalesce(autor, '')), 'B') ||
    setweight(to_tsvector('public.espanol_sin_acentos', coalesce(editorial, '')), 'C')
  ) stored;

create index productos_busqueda_idx on productos using gin (busqueda);

-- El lector de código de barras entra por acá: búsqueda exacta.
create index productos_isbn_idx on productos (isbn) where isbn is not null;
create index productos_sku_idx on productos (sku);

-- Trigrama para búsquedas parciales ("cien años" tecleado a medias).
create index productos_titulo_trgm_idx on productos using gin (titulo extensions.gin_trgm_ops);

create index productos_categoria_idx on productos (categoria_id);
create index productos_proveedor_consignacion_idx on productos (proveedor_consignacion_id)
  where en_consignacion;
create index productos_stock_bajo_idx on productos (stock) where activo;

-- ------------------------------------------------------------
-- Función de búsqueda que usa el POS y el inventario.
-- ------------------------------------------------------------
create or replace function buscar_productos(
  p_texto text,
  p_limite int default 20,
  p_solo_activos boolean default true
)
returns setof productos
language sql
stable
security definer
set search_path = public, extensions
as $$
  with entrada as (
    select btrim(coalesce(p_texto, '')) as texto
  ),
  candidatos as (
    -- Orden 0: ISBN o SKU completo. Es lo que manda el lector de código de
    -- barras, y tiene que ganarle a cualquier coincidencia de texto.
    select p.id, 0 as orden, 1.0::real as rango
    from productos p, entrada e
    where e.texto <> ''
      and (p.isbn = regexp_replace(e.texto, '[^0-9Xx]', '', 'g') or lower(p.sku) = lower(e.texto))

    union all

    -- Orden 1: texto completo sobre título, autor y editorial.
    select p.id, 1, ts_rank(p.busqueda, websearch_to_tsquery('public.espanol_sin_acentos', e.texto))
    from productos p, entrada e
    where e.texto <> ''
      and p.busqueda @@ websearch_to_tsquery('public.espanol_sin_acentos', e.texto)

    union all

    -- Orden 2: similitud, para títulos tecleados a medias o mal escritos.
    select p.id, 2, similarity(p.titulo, e.texto)
    from productos p, entrada e
    where e.texto <> ''
      and p.titulo % e.texto

    union all

    -- Sin texto devolvemos catálogo, que es lo que espera el inventario.
    select p.id, 3, 0::real
    from productos p, entrada e
    where e.texto = ''
  ),
  mejores as (
    select distinct on (id) id, orden, rango
    from candidatos
    order by id, orden, rango desc
  )
  select p.*
  from mejores m
  join productos p on p.id = m.id
  where not p_solo_activos or p.activo
  order by m.orden, m.rango desc, p.titulo
  limit greatest(p_limite, 1);
$$;

comment on function buscar_productos is
  'Búsqueda del POS: ISBN/SKU exacto primero, luego texto completo, luego similitud.';
