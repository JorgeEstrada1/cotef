"use client";

import { baseLocal, type VentaPendiente } from "./db";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

export type ResultadoSync = {
  enviadas: number;
  fallidas: number;
  errores: string[];
};

/** Cuántas ventas esperan sincronizarse. */
export async function contarPendientes(): Promise<number> {
  const db = baseLocal();
  if (!db) return 0;
  return db.ventasPendientes.count();
}

export async function guardarPendiente(venta: VentaPendiente): Promise<void> {
  const db = baseLocal();
  if (!db) throw new Error("No hay almacenamiento local disponible.");
  await db.ventasPendientes.put(venta);
}

/**
 * Vacía la cola contra el servidor.
 *
 * Cada venta lleva su `clave_idempotencia`, y `registrar_venta` devuelve la
 * venta ya existente si la clave se repite. Por eso reintentar nunca cobra
 * dos veces, aunque la respuesta anterior se haya perdido en el camino.
 *
 * Las ventas se envían en orden de creación: así los números de venta salen
 * en el mismo orden en que ocurrieron en el mostrador.
 */
export async function sincronizarPendientes(): Promise<ResultadoSync> {
  const db = baseLocal();
  const resultado: ResultadoSync = { enviadas: 0, fallidas: 0, errores: [] };
  if (!db) return resultado;

  const pendientes = await db.ventasPendientes.orderBy("creada_en").toArray();
  if (pendientes.length === 0) return resultado;

  const supabase = crearClienteNavegador();

  for (const venta of pendientes) {
    const { error } = await supabase.rpc("registrar_venta", {
      p_clave_idempotencia: venta.clave,
      p_items: venta.items.map((i) => ({
        producto_id: i.producto_id,
        cantidad: i.cantidad,
        precio_unitario: i.precio_unitario,
        descuento: i.descuento,
      })),
      p_metodo_pago: venta.metodo_pago,
      p_pagos: venta.pagos,
      p_cliente_id: venta.cliente_id,
      p_descuento_global: venta.descuento_global,
      p_monto_recibido: venta.monto_recibido,
      p_notas: venta.notas,
      p_fecha: venta.fecha,
    });

    if (error) {
      resultado.fallidas++;
      resultado.errores.push(`${venta.clave.slice(0, 8)}: ${error.message}`);
      await db.ventasPendientes.update(venta.clave, {
        intentos: venta.intentos + 1,
        ultimoError: error.message,
      });
      // No abandonamos la cola: la siguiente venta puede entrar sin problema
      // (por ejemplo si esta falló por stock y aquella no).
      continue;
    }

    await db.ventasPendientes.delete(venta.clave);
    resultado.enviadas++;
  }

  return resultado;
}

/** Refresca la copia local del catálogo para poder vender sin red. */
export async function refrescarCatalogoLocal(): Promise<number> {
  const db = baseLocal();
  if (!db) return 0;

  const supabase = crearClienteNavegador();
  const { data, error } = await supabase
    .from("productos")
    .select("id, sku, isbn, titulo, autor, precio_venta, costo_promedio, stock, activo")
    .eq("activo", true);

  if (error || !data) return 0;

  await db.transaction("rw", db.catalogo, async () => {
    await db.catalogo.clear();
    await db.catalogo.bulkPut(data);
  });

  return data.length;
}
