"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirAdmin, exigirSesion } from "@/lib/supabase/sesion";
import { bien, mal, mensajeDeError, type Resultado } from "./comun";
import type { Fila, MetodoPago } from "@/lib/tipos/database";

export type ItemVenta = {
  producto_id: string;
  cantidad: number;
  precio_unitario: number;
  descuento: number;
};

export type DatosVenta = {
  clave_idempotencia: string;
  items: ItemVenta[];
  metodo_pago: MetodoPago;
  pagos?: { metodo: string; monto: number }[];
  cliente_id?: string | null;
  descuento_global?: number;
  monto_recibido?: number | null;
  notas?: string | null;
  /** La hora real del cobro, para las ventas que estuvieron en la cola offline. */
  fecha?: string | null;
};

/**
 * Registra la venta.
 *
 * Todo el trabajo pesado —congelar costos, descontar stock, escribir el
 * kardex, verificar la caja abierta— pasa dentro de `registrar_venta` en
 * PostgreSQL, en una sola transacción. Acá sólo se traduce el error.
 */
export async function registrarVenta(datos: DatosVenta): Promise<Resultado<Fila<"ventas">>> {
  await exigirSesion();

  if (datos.items.length === 0) return mal("No se puede cobrar un carrito vacío.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("registrar_venta", {
    p_clave_idempotencia: datos.clave_idempotencia,
    p_items: datos.items,
    p_metodo_pago: datos.metodo_pago,
    p_pagos: datos.pagos ?? [],
    p_cliente_id: datos.cliente_id ?? null,
    p_descuento_global: datos.descuento_global ?? 0,
    p_monto_recibido: datos.monto_recibido ?? null,
    p_notas: datos.notas ?? null,
    p_fecha: datos.fecha ?? null,
  });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/caja");
  revalidatePath("/inventario");
  return bien(data);
}

export type VentaCompleta = {
  venta: Fila<"ventas">;
  items: (Fila<"venta_items"> & { titulo: string })[];
  pagos: Fila<"venta_pagos">[];
  cliente: Fila<"clientes"> | null;
  configuracion: Fila<"configuracion"> | null;
  cajero: string;
};

/** Todo lo que hace falta para imprimir el ticket. */
export async function obtenerVentaCompleta(ventaId: string): Promise<VentaCompleta | null> {
  await exigirSesion();
  const supabase = await crearClienteServidor();

  const { data: venta } = await supabase.from("ventas").select("*").eq("id", ventaId).single();
  if (!venta) return null;

  const [{ data: items }, { data: pagos }, { data: configuracion }, { data: perfil }] = await Promise.all([
    supabase.from("venta_items").select("*").eq("venta_id", ventaId),
    supabase.from("venta_pagos").select("*").eq("venta_id", ventaId),
    supabase.from("configuracion").select("*").single(),
    supabase.from("perfiles").select("nombre").eq("id", venta.usuario_id).single(),
  ]);

  // Los títulos van en consulta aparte y no como join embebido: el tipo
  // escrito a mano no declara las relaciones de PostgREST, y depender de
  // ellas rompería hasta que se regeneren los tipos con `npm run db:tipos`.
  const idsProductos = [...new Set((items ?? []).map((i) => i.producto_id))];
  const { data: productos } = idsProductos.length
    ? await supabase.from("productos").select("id, titulo").in("id", idsProductos)
    : { data: [] };

  const titulos = new Map((productos ?? []).map((p) => [p.id, p.titulo]));

  const cliente = venta.cliente_id
    ? (await supabase.from("clientes").select("*").eq("id", venta.cliente_id).single()).data
    : null;

  return {
    venta,
    items: (items ?? []).map((i) => ({
      ...i,
      titulo: titulos.get(i.producto_id) ?? "Producto",
    })),
    pagos: pagos ?? [],
    cliente,
    configuracion: configuracion ?? null,
    cajero: perfil?.nombre ?? "—",
  };
}

/** Anular sin borrar: cambia el estado y revierte el inventario (regla 6.3). */
export async function anularVenta(ventaId: string, motivo: string): Promise<Resultado<Fila<"ventas">>> {
  await exigirAdmin();

  if (motivo.trim().length < 3) return mal("Explicá por qué se anula la venta.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("anular_venta", {
    p_venta_id: ventaId,
    p_motivo: motivo.trim(),
  });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/caja");
  revalidatePath("/inventario");
  return bien(data);
}

export async function buscarClientes(texto: string): Promise<Fila<"clientes">[]> {
  await exigirSesion();

  const limpio = texto.trim();
  if (!limpio) return [];

  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("clientes")
    .select("*")
    .or(`nombre.ilike.%${limpio}%,documento.ilike.%${limpio}%`)
    .limit(10);

  return data ?? [];
}

export async function crearCliente(entrada: {
  nombre: string;
  documento?: string;
  telefono?: string;
}): Promise<Resultado<Fila<"clientes">>> {
  await exigirSesion();

  const nombre = entrada.nombre.trim();
  if (!nombre) return mal("El cliente necesita un nombre.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("clientes")
    .insert({
      nombre,
      documento: entrada.documento?.trim() || null,
      telefono: entrada.telefono?.trim() || null,
    })
    .select()
    .single();

  if (error) return mal(mensajeDeError(error));
  return bien(data);
}

/** ¿Se puede vender ahora mismo? El POS lo consulta al abrir. */
export async function estadoDelMostrador(): Promise<{
  hayCajaAbierta: boolean;
  permitirStockNegativo: boolean;
}> {
  await exigirSesion();
  const supabase = await crearClienteServidor();

  const [{ data: caja }, { data: config }] = await Promise.all([
    supabase.from("cajas").select("id").eq("estado", "abierta").maybeSingle(),
    supabase.from("configuracion").select("permitir_stock_negativo").single(),
  ]);

  return {
    hayCajaAbierta: !!caja,
    permitirStockNegativo: config?.permitir_stock_negativo ?? false,
  };
}
