# Pruebas del esquema

Verifican contra un PostgreSQL real lo que los tests de Vitest no pueden tocar:
las funciones de negocio, los triggers y las políticas RLS.

## Contra Supabase local (lo normal)

```bash
npx supabase start
npx supabase db reset
psql "$(npx supabase status -o env | grep DB_URL | cut -d= -f2- | tr -d '"')" \
  -f supabase/pruebas/01_reglas_de_negocio.sql
```

## Contra un PostgreSQL pelado

`00_stub_supabase.sql` emula lo mínimo de Supabase (esquema `auth`, `auth.uid()`
y los roles `anon` / `authenticated`) para poder correr las migraciones sin
levantar Docker:

```bash
createdb libreria_test
psql -d libreria_test -f supabase/pruebas/00_stub_supabase.sql
for f in supabase/migrations/*.sql; do psql -d libreria_test -v ON_ERROR_STOP=1 -f "$f"; done
psql -d libreria_test -f supabase/pruebas/01_reglas_de_negocio.sql
psql -d libreria_test -f supabase/pruebas/02_permisos_rls.sql
```

## Qué comprueba cada archivo

**`01_reglas_de_negocio.sql`** — los criterios de aceptación de la Fase 1:

| # | Comprobación |
|---|---|
| 1 | El costo promedio ponderado da 60 tras 10 a Bs 50 y 10 a Bs 70 (regla 6.5) |
| 2 | Un `UPDATE productos SET stock` directo es rechazado (regla 6.1) |
| 3 | Sin caja abierta no se puede vender (§5.1) |
| 4 | Se abre caja y entran 10 ventas |
| 5 | El stock refleja exactamente lo vendido |
| 6 | El kardex de cada producto suma su stock actual |
| 7 | Subir el costo no altera el costo congelado de las ventas viejas (regla 6.4) |
| 8 | Reenviar una venta con la misma clave no la duplica ni descuenta stock de nuevo |
| 9 | No se vende por encima del stock (regla 6.2) |
| 10 | Anular revierte el inventario y saca esa plata del arqueo (regla 6.3) |
| 11 | El arqueo cuadra en cero cuando lo contado coincide |

**`02_permisos_rls.sql`** — que el cajero esté bloqueado en la base y no sólo
en la interfaz (§7): puede leer el catálogo, vender y mover su caja; no puede
ver proveedores ni compras, editar precios, dar de alta productos, anular
ventas, ajustar stock ni escribir en el kardex.
