/**
 * Datos de prueba (§8.5).
 *
 *   npm run seed
 *
 * Carga 50 libros reales, 5 artículos, 2 proveedores (uno en consignación),
 * clientes, un turno de caja y 20 ventas de ejemplo.
 *
 * Se autentica como un usuario administrador de verdad en vez de usar la
 * clave de servicio. Dos razones: las funciones de negocio leen `auth.uid()`
 * para la auditoría, y con la clave de servicio ese valor viene nulo; y así
 * el seed ejercita las mismas políticas RLS que la aplicación, con lo cual
 * si algo está mal configurado se nota acá y no el día uno en el mostrador.
 *
 * Es idempotente: si ya hay productos cargados, no vuelve a insertar.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { ARTICULOS, LIBROS } from "./libros";
import type { Database } from "../src/lib/tipos/database";

config({ path: ".env.local" });
config({ path: ".env" });

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE_ANONIMA = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const EMAIL = process.env.SEED_EMAIL;
const PASSWORD = process.env.SEED_PASSWORD;

if (!URL || !CLAVE_ANONIMA) {
  console.error(
    "\nFaltan credenciales.\n\n" +
      "Necesitás NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local\n" +
      "Las dos están en Supabase → Project Settings → API\n",
  );
  process.exit(1);
}

if (!EMAIL || !PASSWORD) {
  console.error(
    "\nFalta el usuario administrador con el que cargar los datos.\n\n" +
      "Agregá a .env.local:\n" +
      "  SEED_EMAIL=admin@tulibreria.com\n" +
      "  SEED_PASSWORD=la-contraseña-de-ese-usuario\n\n" +
      "Si todavía no existe, creálo en Supabase → Authentication → Users → Add user.\n" +
      "El primer usuario del sistema queda como administrador automáticamente.\n",
  );
  process.exit(1);
}

const db: SupabaseClient<Database> = createClient<Database>(URL, CLAVE_ANONIMA, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** Aleatorio con semilla fija: el mismo seed produce siempre los mismos datos. */
let semilla = 20260901;
function azar(): number {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return semilla / 2147483648;
}
const entre = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));
const elegir = <T>(xs: T[]): T => xs[Math.floor(azar() * xs.length)];

async function principal() {
  console.log("\n· Cargando datos de prueba\n");

  const { data: sesion, error: errorSesion } = await db.auth.signInWithPassword({
    email: EMAIL!,
    password: PASSWORD!,
  });

  if (errorSesion || !sesion.user) {
    console.error(
      `  No se pudo entrar como ${EMAIL}: ${errorSesion?.message ?? "usuario desconocido"}\n\n` +
        "  Revisá SEED_EMAIL y SEED_PASSWORD en .env.local.\n",
    );
    process.exit(1);
  }

  const { count } = await db.from("productos").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    console.log(`  Ya hay ${count} productos cargados. No toco nada.`);
    console.log("  Para empezar de cero: npx supabase db reset && npm run seed\n");
    return;
  }

  const { data: usuario } = await db
    .from("perfiles")
    .select("id, nombre, rol")
    .eq("id", sesion.user.id)
    .single();

  if (!usuario) {
    console.error("  El usuario existe en Auth pero no tiene perfil. ¿Corriste las migraciones?\n");
    process.exit(1);
  }
  if (usuario.rol !== "admin") {
    console.error(
      `  ${usuario.nombre} es cajero, y cargar mercadería es cosa de administrador.\n\n` +
        "  Cambiale el rol en la tabla `perfiles` y volvé a intentar.\n",
    );
    process.exit(1);
  }
  console.log(`  Entrando como ${usuario.nombre} (administrador)`);

  /* ---------- Categorías ---------- */
  const nombresCategorias = [...new Set([...LIBROS.map((l) => l.categoria), ...ARTICULOS.map((a) => a.categoria)])];
  const { data: categorias } = await db
    .from("categorias")
    .insert(nombresCategorias.map((nombre) => ({ nombre })))
    .select();
  const idCategoria = new Map((categorias ?? []).map((c) => [c.nombre, c.id]));
  console.log(`  ${categorias?.length ?? 0} categorías`);

  /* ---------- Proveedores ---------- */
  const { data: proveedores } = await db
    .from("proveedores")
    .insert([
      {
        nombre: "Distribuidora Andes",
        nit: "1023456017",
        contacto: "Marcela Vargas",
        telefono: "4-6642210",
        email: "ventas@distribuidoraandes.bo",
        es_consignacion: false,
      },
      {
        nombre: "Editorial Plural",
        nit: "1098765023",
        contacto: "Rubén Ortiz",
        telefono: "2-2411018",
        email: "plural@plural.bo",
        es_consignacion: true,
        porcentaje_libreria: 35,
        notas: "Liquidación mensual, primeros cinco días del mes.",
      },
    ])
    .select();

  const enFirme = proveedores!.find((p) => !p.es_consignacion)!;
  const enConsignacion = proveedores!.find((p) => p.es_consignacion)!;
  console.log(`  2 proveedores (${enConsignacion.nombre} en consignación al ${enConsignacion.porcentaje_libreria}%)`);

  /* ---------- Productos ----------
     Entran con stock 0 y costo 0: el stock lo pone el ingreso de mercadería,
     porque la regla 6.1 no admite otra vía. */
  const librosBolivianos = new Set(LIBROS.filter((l) => l.categoria === "Boliviana").map((l) => l.isbn));

  const { data: productos, error: errorProductos } = await db
    .from("productos")
    .insert([
      ...LIBROS.map((l, i) => ({
        tipo: "libro" as const,
        sku: `LIB-${String(i + 1).padStart(5, "0")}`,
        isbn: l.isbn,
        titulo: l.titulo,
        autor: l.autor,
        editorial: l.editorial,
        anio_edicion: l.anio,
        categoria_id: idCategoria.get(l.categoria) ?? null,
        precio_venta: l.precio,
        stock_minimo: entre(2, 4),
        ubicacion: `Estante ${String.fromCharCode(65 + entre(0, 5))}${entre(1, 4)}`,
        // Los títulos bolivianos son los que llegan en consignación de Plural.
        en_consignacion: librosBolivianos.has(l.isbn),
        proveedor_consignacion_id: librosBolivianos.has(l.isbn) ? enConsignacion.id : null,
      })),
      ...ARTICULOS.map((a) => ({
        tipo: "articulo" as const,
        sku: a.sku,
        titulo: a.titulo,
        categoria_id: idCategoria.get(a.categoria) ?? null,
        precio_venta: a.precio,
        stock_minimo: entre(5, 10),
        ubicacion: "Mostrador",
      })),
    ])
    .select();

  if (errorProductos) throw errorProductos;
  console.log(`  ${productos!.length} productos (${LIBROS.length} libros y ${ARTICULOS.length} artículos)`);

  const costoPorIsbn = new Map(LIBROS.map((l) => [l.isbn, l.costo]));
  const costoPorSku = new Map(ARTICULOS.map((a) => [a.sku, a.costo]));
  const costoDe = (p: { isbn: string | null; sku: string }) =>
    (p.isbn ? costoPorIsbn.get(p.isbn) : costoPorSku.get(p.sku)) ?? 0;

  /* ---------- Ingresos de mercadería ---------- */
  const consignados = productos!.filter((p) => p.en_consignacion);
  const propios = productos!.filter((p) => !p.en_consignacion);

  await rpc("registrar_compra", {
    p_proveedor_id: enFirme.id,
    p_tipo: "compra",
    p_numero_documento: "FAC-004512",
    p_notas: "Reposición general de inicio de temporada.",
    p_items: propios.map((p) => ({
      producto_id: p.id,
      cantidad: entre(4, 18),
      costo_unitario: costoDe(p),
    })),
  });

  await rpc("registrar_compra", {
    p_proveedor_id: enConsignacion.id,
    p_tipo: "consignacion",
    p_numero_documento: "REM-0087",
    p_notas: "Autores bolivianos en consignación al 35%.",
    p_items: consignados.map((p) => ({
      producto_id: p.id,
      cantidad: entre(3, 8),
      costo_unitario: costoDe(p),
    })),
  });

  console.log("  2 ingresos de mercadería (uno en firme y uno en consignación)");

  /* ---------- Clientes ---------- */
  const { data: clientes } = await db
    .from("clientes")
    .insert([
      { nombre: "Lucía Mendoza", documento: "5482013", telefono: "71234567" },
      { nombre: "Colegio San Bernardo", documento: "1023004018", telefono: "4-6631120", notas: "Compra por lista escolar, factura a nombre del colegio." },
      { nombre: "Ramiro Céspedes", documento: "3921044", telefono: "70011223" },
      { nombre: "Ana Rojas", documento: "6712398", telefono: "76543210" },
    ])
    .select();
  console.log(`  ${clientes!.length} clientes`);

  /* ---------- Turno de caja ---------- */
  await rpc("abrir_caja", { p_monto_inicial: 300 });
  console.log("  Caja abierta con Bs 300");

  /* ---------- 20 ventas ---------- */
  const conStock = await db.from("productos").select("*").gt("stock", 2);
  const vendibles = conStock.data ?? [];
  const metodos = ["efectivo", "efectivo", "efectivo", "qr", "qr", "tarjeta", "transferencia"] as const;

  let vendidas = 0;
  for (let i = 0; i < 20; i++) {
    const cantidadLineas = entre(1, 3);
    const elegidos = new Map<string, number>();
    for (let j = 0; j < cantidadLineas; j++) {
      const p = elegir(vendibles);
      elegidos.set(p.id, (elegidos.get(p.id) ?? 0) + entre(1, 2));
    }

    const items = [...elegidos.entries()].map(([id, cantidad]) => {
      const p = vendibles.find((x) => x.id === id)!;
      return {
        producto_id: id,
        cantidad,
        precio_unitario: Number(p.precio_venta),
        // Una de cada cinco ventas lleva un descuento chico.
        descuento: azar() < 0.2 ? entre(5, 15) : 0,
      };
    });

    const total = items.reduce((s, it) => s + it.precio_unitario * it.cantidad - it.descuento, 0);
    const metodo = elegir([...metodos]);

    const { error } = await rpc("registrar_venta", {
      p_clave_idempotencia: `seed-${i + 1}`,
      p_items: items,
      p_metodo_pago: metodo,
      p_pagos: [{ metodo, monto: Math.round(total * 100) / 100 }],
      p_cliente_id: azar() < 0.35 ? elegir(clientes!).id : null,
      p_descuento_global: 0,
      p_monto_recibido: metodo === "efectivo" ? Math.ceil(total / 10) * 10 : null,
    });

    if (error) {
      console.warn(`    venta ${i + 1} omitida: ${error.message}`);
      continue;
    }
    vendidas++;
  }
  console.log(`  ${vendidas} ventas de ejemplo`);

  /* ---------- Configuración ---------- */
  await db
    .from("configuracion")
    .update({
      nombre_libreria: "Librería del Sur",
      nit: "4881203017",
      direccion: "C. Gral. Trigo 285, Tarija",
      telefono: "4-6642210",
      mensaje_ticket: "¡Gracias por su compra! Cambios dentro de los 7 días.",
    })
    .eq("id", true);

  /* ---------- Verificación: el kardex tiene que cuadrar con el stock ---------- */
  const { data: verificacion } = await db.from("productos").select("id, titulo, stock");
  const { data: movimientos } = await db.from("movimientos_inventario").select("producto_id, cantidad");

  const suma = new Map<string, number>();
  for (const m of movimientos ?? []) {
    suma.set(m.producto_id, (suma.get(m.producto_id) ?? 0) + m.cantidad);
  }
  const descuadrados = (verificacion ?? []).filter((p) => (suma.get(p.id) ?? 0) !== p.stock);

  console.log(
    descuadrados.length === 0
      ? "\n  El kardex cuadra con el stock en los " + (verificacion?.length ?? 0) + " productos."
      : `\n  ATENCIÓN: ${descuadrados.length} productos no cuadran con su kardex.`,
  );
  descuadrados.forEach((p) => console.log(`    ${p.titulo}: stock ${p.stock}, kardex ${suma.get(p.id) ?? 0}`));

  console.log("\n· Listo. Entrá con el usuario que creaste en Supabase.\n");
}

/**
 * Llama una función de PostgreSQL con la sesión ya iniciada, para que
 * `auth.uid()` devuelva el administrador y las operaciones queden auditadas.
 */
async function rpc(
  funcion: "registrar_compra" | "registrar_venta" | "abrir_caja",
  argumentos: Record<string, unknown>,
) {
  // @ts-expect-error los argumentos se arman dinámicamente según la función
  const resultado = await db.rpc(funcion, argumentos);
  if (resultado.error && funcion !== "registrar_venta") throw resultado.error;
  return resultado;
}

principal().catch((e: unknown) => {
  console.error("\n  Falló el seed:", e instanceof Error ? e.message : e, "\n");
  process.exit(1);
});
