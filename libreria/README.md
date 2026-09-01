# Sistema de gestión para librería

Catálogo, inventario, punto de venta y caja para una librería independiente.
Interfaz en español, montos en bolivianos, pensado para usarse en el mostrador
con una laptop o tablet y con internet que a veces se corta.

**Estado: Fase 1 (MVP) terminada.** Las fases 2 y 3 del brief todavía no.

---

## Qué hay funcionando

| Módulo | Ruta | Qué hace |
|---|---|---|
| Punto de venta | `/pos` | Búsqueda por ISBN, código, título o autor. ISBN completo entra solo al carrito (lector de código de barras). Atajos `F2` cobrar, `F4` cliente, `Esc` limpiar. Descuentos por línea y global. Cambio en efectivo. Ticket de 80 mm. Vende sin internet. |
| Inventario | `/inventario` | Tabla con búsqueda y filtros. Alta y edición con autocompletado por ISBN desde Open Library. Ajuste de stock con motivo obligatorio. |
| Kardex | `/inventario/[id]` | Historial completo de movimientos de un producto, con aviso si no cuadra con el stock. |
| Ingresos | `/compras` | Compra en firme o consignación. Muestra el costo promedio resultante antes de guardar. |
| Caja | `/caja` | Apertura con monto inicial, ingresos y egresos manuales, cierre con arqueo. |
| Configuración | `/configuracion` | Datos del ticket, usuarios y roles, categorías, proveedores. |

---

## Levantarlo desde cero

Necesitás **Node 20 o más** y una cuenta gratis en [supabase.com](https://supabase.com).

### 1. Instalar

```bash
cd libreria
npm install
```

### 2. Base de datos

Dos caminos. El local es mejor para desarrollar; el de la nube sirve si no
querés instalar Docker.

<details open>
<summary><b>Opción A — Supabase local (con Docker)</b></summary>

```bash
npx supabase start      # levanta PostgreSQL, Auth y Storage
npx supabase db reset   # aplica las 8 migraciones en orden
```

`supabase start` imprime la URL y las claves. Copialas al paso 3.
</details>

<details>
<summary><b>Opción B — Proyecto en la nube</b></summary>

1. Creá un proyecto en [supabase.com/dashboard](https://supabase.com/dashboard).
2. Abrí el **SQL Editor** y pegá, **en orden**, los ocho archivos de
   `supabase/migrations/`. Uno por uno, de arriba a abajo.
3. Las claves están en **Project Settings → API**.
</details>

### 3. Variables de entorno

```bash
cp .env.example .env.local
```

Y completá:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...
```

### 4. Crear el primer usuario

En Supabase → **Authentication → Users → Add user**. Poné correo y contraseña,
y marcá *Auto Confirm User*.

> El primer usuario que se registra queda como **administrador**
> automáticamente; los siguientes entran como **cajero**. Lo hace un trigger
> sobre `auth.users`, así que no hay que tocar nada a mano.

### 5. Datos de prueba (opcional pero recomendado)

Agregá a `.env.local` el usuario que acabás de crear:

```
SEED_EMAIL=admin@tulibreria.com
SEED_PASSWORD=la-contraseña
```

Y corré:

```bash
npm run seed
```

Carga 50 libros reales con ISBN válido, 5 artículos de papelería, 2 proveedores
(uno en consignación al 35 %), 4 clientes, dos ingresos de mercadería, una caja
abierta y 20 ventas. Al terminar verifica que el kardex cuadre con el stock.

### 6. Arrancar

```bash
npm run dev
```

Abrí <http://localhost:3000> y entrá con el usuario del paso 4.

---

## Comandos

```bash
npm run dev         # desarrollo
npm run build       # compilar para producción
npm test            # tests de lógica de negocio (no necesita base de datos)
npm run typecheck   # TypeScript en modo strict
npm run lint        # ESLint
npm run seed        # datos de prueba
npm run db:reset    # rehacer la base local desde las migraciones
npm run db:tipos    # regenerar src/lib/tipos/database.ts desde el esquema
```

> **`npm run db:tipos`**: los tipos de `src/lib/tipos/database.ts` están
> escritos a mano para que el proyecto compile sin base de datos. En cuanto
> tengas la tuya levantada, regeneralos: quedan más precisos, sobre todo en las
> relaciones entre tablas.

---

## Probarlo desde el celular

El sistema es una PWA instalable. Para verlo en el teléfono hay que
desplegarlo, porque `localhost` no sale de tu máquina.

1. Subí el repositorio a GitHub.
2. En [vercel.com](https://vercel.com) → **Add New → Project** → importá el repo.
3. **Importante:** en *Root Directory* poné `libreria`.
4. En *Environment Variables* pegá `NEXT_PUBLIC_SUPABASE_URL` y
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
5. Deploy. Abrí la URL en el celular y usá **Añadir a pantalla de inicio**:
   queda como una app, sin barra del navegador.

Si desplegás sin las variables de entorno el sistema no se rompe: muestra una
pantalla que explica qué falta.

---

## Cómo está armado

```
libreria/
├── supabase/
│   ├── migrations/          8 archivos, se aplican en orden alfabético
│   └── pruebas/             verificación SQL de reglas y permisos
├── scripts/
│   ├── seed.ts              datos de prueba
│   └── libros.ts            los 50 títulos
└── src/
    ├── app/
    │   ├── (auth)/login/
    │   ├── (app)/           pos · inventario · compras · caja · configuracion
    │   ├── configurar/      pantalla de "faltan las claves"
    │   └── api/isbn/        proxy a Open Library
    ├── components/          ui/ (shadcn) + una carpeta por módulo
    ├── server/acciones/     Server Actions, una por dominio
    ├── lib/
    │   ├── negocio/         lógica pura y testeable
    │   ├── offline/         cola de ventas en IndexedDB
    │   ├── supabase/        clientes y sesión
    │   └── validaciones/    esquemas Zod
    └── hooks/
```

**El criterio:** la lógica de negocio vive en `lib/negocio/` como funciones
puras, testeables sin base de datos ni navegador. Las mutaciones de stock viven
en funciones de PostgreSQL, no en TypeScript, porque tienen que ser atómicas.
Los componentes de interfaz no calculan totales: los muestran.

---

## Las reglas que sostiene el sistema

1. **El stock no se modifica a mano.** Un trigger rechaza cualquier
   `UPDATE productos SET stock`. La única vía es
   `registrar_movimiento_inventario()`, que bloquea la fila del producto,
   valida y escribe el kardex en la misma transacción.
2. **No se vende sin stock**, salvo que un administrador lo autorice en
   Configuración. Ahí queda con advertencia visible y registrado igual.
3. **Anular no borra.** Cambia el estado y genera los movimientos inversos.
   La plata de una venta anulada también sale del arqueo.
4. **El costo se congela al vender.** Si mañana sube el costo, el margen
   histórico no se mueve.
5. **Costeo por promedio ponderado**, recalculado antes de sumar el stock.
6. **Los productos en consignación no cuentan como capital propio.**
7. **Todos los montos son `numeric`**, nunca `float`, y se redondean a
   centavos después de cada operación.

### Permisos

| | Administrador | Cajero |
|---|---|---|
| Vender y manejar caja | sí | sí |
| Ver catálogo | sí | sí |
| Editar precios y productos | sí | **no** |
| Ver proveedores y costos de compra | sí | **no** |
| Registrar ingresos de mercadería | sí | **no** |
| Ajustar stock | sí | **no** |
| Anular ventas | sí | **no** |

Aplicado con Row Level Security en PostgreSQL, no escondiendo botones: un
cajero que abra la consola del navegador se topa con la misma pared.

---

## Ventas sin internet

El punto de venta sigue cobrando con la conexión caída:

1. La venta se guarda en **IndexedDB** con una clave única generada en el
   equipo, y el ticket se imprime igual con la marca *pendiente de sincronizar*.
2. La barra superior muestra cuántas ventas esperan.
3. Al volver la conexión se envían solas, en el orden en que ocurrieron.
4. Esa clave viaja a `ventas.clave_idempotencia`, que es `unique`. Si un envío
   se pierde y se reintenta, la función devuelve la venta que ya existía en vez
   de cobrarla dos veces.

Para probarlo: modo avión, cobrá un par de ventas, y volvé a conectar.

---

## Tests

```bash
npm test
```

99 tests sobre la lógica de negocio, sin base de datos ni red: costo promedio
ponderado, totales de venta con descuentos, arqueo de caja, liquidación de
consignación, aritmética de centavos, validación de ISBN y el carrito.

Las reglas que viven en PostgreSQL —triggers, funciones y RLS— se verifican
aparte, con SQL real. Ver [`supabase/pruebas/`](supabase/pruebas/README.md).

---

## Lo que falta

**Fase 2:** liquidación de consignaciones (el cálculo ya está hecho y probado
en `lib/negocio/liquidacion.ts`, falta la pantalla), historial de clientes,
reservas, devoluciones y notas de crédito, reportes.

**Fase 3:** etiquetas con código de barras, catálogo público, fidelización,
sugerencias de reposición.

Las secciones de Consignaciones y Reportes aparecen en el menú deshabilitadas,
para que se entienda que llegan y no que están rotas.

### Dos decisiones que conviene conocer

**Consignación por producto, no por lote.** Un mismo título no puede tener a la
vez stock propio y stock en consignación. Es más simple y alcanza para una
librería de este tamaño; si algún día importa, se resuelve con una tabla de
lotes.

**El ticket se imprime por el navegador**, con reglas `@media print` a 72 mm de
ancho, no hablando ESC/POS por USB. Funciona con cualquier térmica que tenga
driver y no hay que instalar nada en el mostrador.
