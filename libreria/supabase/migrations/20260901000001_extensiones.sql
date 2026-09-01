-- Extensiones necesarias para UUID, búsqueda sin acentos y por similitud.
-- Supabase las aloja en el esquema `extensions`, así que los diccionarios y
-- operadores se referencian calificados.
create schema if not exists extensions;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Configuración de búsqueda en español que además ignora acentos, para que
-- "garcia marquez" encuentre "García Márquez".
do $$
begin
  if not exists (select 1 from pg_ts_config where cfgname = 'espanol_sin_acentos') then
    create text search configuration public.espanol_sin_acentos (copy = spanish);
    alter text search configuration public.espanol_sin_acentos
      alter mapping for hword, hword_part, word
      with extensions.unaccent, spanish_stem;
  end if;
end
$$;

-- Trigger genérico para columnas `actualizado_en`.
create or replace function actualizar_marca_de_tiempo()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;
