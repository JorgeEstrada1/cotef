"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirAdmin } from "@/lib/supabase/sesion";
import { bien, mal, mensajeDeError, type Resultado } from "./comun";
import type { Fila, TipoCompra } from "@/lib/tipos/database";

export type ItemCompra = {
  producto_id: string;
  cantidad: number;
  costo_unitario: number;
};

export type DatosCompra = {
  proveedor_id: string | null;
  tipo: TipoCompra;
  items: ItemCompra[];
  numero_documento?: string | null;
  fecha?: string | null;
  notas?: string | null;
};

/**
 * Registra el ingreso de mercadería.
 *
 * El recálculo del costo promedio y la suma de stock ocurren dentro de
 * `registrar_compra` en PostgreSQL, en una transacción: si una línea falla,
 * no queda media compra a medio aplicar.
 */
export async function registrarCompra(datos: DatosCompra): Promise<Resultado<Fila<"compras">>> {
  await exigirAdmin();

  if (datos.items.length === 0) return mal("Agregá al menos un producto al ingreso.");
  if (datos.tipo === "consignacion" && !datos.proveedor_id) {
    return mal("Una consignación necesita saber de qué proveedor es.");
  }
  if (datos.items.some((i) => i.cantidad <= 0)) {
    return mal("Todas las cantidades tienen que ser mayores a cero.");
  }
  if (datos.items.some((i) => i.costo_unitario < 0)) {
    return mal("El costo no puede ser negativo.");
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("registrar_compra", {
    p_proveedor_id: datos.proveedor_id,
    p_tipo: datos.tipo,
    p_items: datos.items,
    p_numero_documento: datos.numero_documento ?? null,
    p_fecha: datos.fecha ?? null,
    p_notas: datos.notas ?? null,
  });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/compras");
  revalidatePath("/inventario");
  return bien(data);
}

export type CompraListada = Fila<"compras"> & {
  proveedor: string | null;
  cantidad_items: number;
};

export async function listarCompras(limite = 50): Promise<CompraListada[]> {
  await exigirAdmin();
  const supabase = await crearClienteServidor();

  const { data: compras } = await supabase
    .from("compras")
    .select("*")
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false })
    .limit(limite);

  if (!compras?.length) return [];

  const [{ data: proveedores }, { data: items }] = await Promise.all([
    supabase.from("proveedores").select("id, nombre"),
    supabase.from("compra_items").select("compra_id, cantidad").in("compra_id", compras.map((c) => c.id)),
  ]);

  const nombres = new Map((proveedores ?? []).map((p) => [p.id, p.nombre]));
  const unidades = new Map<string, number>();
  for (const i of items ?? []) {
    unidades.set(i.compra_id, (unidades.get(i.compra_id) ?? 0) + i.cantidad);
  }

  return compras.map((c) => ({
    ...c,
    proveedor: c.proveedor_id ? (nombres.get(c.proveedor_id) ?? null) : null,
    cantidad_items: unidades.get(c.id) ?? 0,
  }));
}

export async function crearProveedor(entrada: {
  nombre: string;
  nit?: string;
  contacto?: string;
  telefono?: string;
  email?: string;
  es_consignacion: boolean;
  porcentaje_libreria?: number | null;
}): Promise<Resultado<Fila<"proveedores">>> {
  await exigirAdmin();

  const nombre = entrada.nombre.trim();
  if (!nombre) return mal("El proveedor necesita un nombre.");
  if (entrada.es_consignacion) {
    const p = entrada.porcentaje_libreria;
    if (p === null || p === undefined || p < 0 || p > 100) {
      return mal("Un proveedor en consignación necesita el porcentaje acordado, entre 0 y 100.");
    }
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("proveedores")
    .insert({
      nombre,
      nit: entrada.nit?.trim() || null,
      contacto: entrada.contacto?.trim() || null,
      telefono: entrada.telefono?.trim() || null,
      email: entrada.email?.trim() || null,
      es_consignacion: entrada.es_consignacion,
      porcentaje_libreria: entrada.es_consignacion ? entrada.porcentaje_libreria : null,
    })
    .select()
    .single();

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/compras");
  revalidatePath("/configuracion");
  return bien(data);
}
