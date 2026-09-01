"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirSesion } from "@/lib/supabase/sesion";
import { calcularResumenCaja, type ResumenCaja } from "@/lib/negocio/arqueo-caja";
import { bien, mal, mensajeDeError, type Resultado } from "./comun";
import type { Fila } from "@/lib/tipos/database";

export type CajaConResumen = {
  caja: Fila<"cajas">;
  resumen: ResumenCaja;
  movimientos: Fila<"movimientos_caja">[];
  ventas: Pick<Fila<"ventas">, "id" | "numero" | "fecha" | "total" | "metodo_pago" | "estado">[];
};

/** La caja abierta ahora mismo, con todo lo necesario para el arqueo. */
export async function obtenerCajaAbierta(): Promise<CajaConResumen | null> {
  await exigirSesion();
  const supabase = await crearClienteServidor();

  const { data: caja } = await supabase
    .from("cajas")
    .select("*")
    .eq("estado", "abierta")
    .maybeSingle();

  if (!caja) return null;
  return await armarResumen(caja);
}

async function armarResumen(caja: Fila<"cajas">): Promise<CajaConResumen> {
  const supabase = await crearClienteServidor();

  const [{ data: ventas }, { data: movimientos }] = await Promise.all([
    supabase
      .from("ventas")
      .select("id, numero, fecha, total, metodo_pago, estado")
      .eq("caja_id", caja.id)
      .order("fecha", { ascending: false }),
    supabase
      .from("movimientos_caja")
      .select("*")
      .eq("caja_id", caja.id)
      .order("creado_en", { ascending: false }),
  ]);

  const validas = (ventas ?? []).filter((v) => v.estado === "completada");

  // El desglose de pago vive en venta_pagos: una venta mixta aporta a varios
  // métodos, así que no alcanza con mirar ventas.metodo_pago.
  const { data: pagos } = validas.length
    ? await supabase
        .from("venta_pagos")
        .select("metodo, monto")
        .in("venta_id", validas.map((v) => v.id))
    : { data: [] };

  const resumen = calcularResumenCaja({
    montoInicial: caja.monto_inicial,
    pagos: pagos ?? [],
    movimientos: movimientos ?? [],
    cantidadTransacciones: validas.length,
  });

  return { caja, resumen, movimientos: movimientos ?? [], ventas: ventas ?? [] };
}

export async function abrirCaja(montoInicial: number): Promise<Resultado<Fila<"cajas">>> {
  await exigirSesion();

  if (!Number.isFinite(montoInicial) || montoInicial < 0) {
    return mal("Escribí con cuánto efectivo empezás el turno.");
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("abrir_caja", { p_monto_inicial: montoInicial });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/caja");
  revalidatePath("/pos");
  return bien(data);
}

export async function cerrarCaja(
  montoDeclarado: number,
  notas?: string,
): Promise<Resultado<Fila<"cajas">>> {
  await exigirSesion();

  if (!Number.isFinite(montoDeclarado) || montoDeclarado < 0) {
    return mal("Escribí cuánto efectivo contaste.");
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("cerrar_caja", {
    p_monto_declarado: montoDeclarado,
    p_notas: notas ?? null,
  });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/caja");
  revalidatePath("/pos");
  return bien(data);
}

export async function registrarMovimientoCaja(entrada: {
  tipo: "ingreso" | "egreso";
  monto: number;
  motivo: string;
}): Promise<Resultado<Fila<"movimientos_caja">>> {
  await exigirSesion();

  if (!Number.isFinite(entrada.monto) || entrada.monto <= 0) {
    return mal("El monto tiene que ser mayor a cero.");
  }
  if (entrada.motivo.trim().length < 3) {
    return mal("Explicá el motivo del movimiento.");
  }

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("registrar_movimiento_caja", {
    p_tipo: entrada.tipo,
    p_monto: entrada.monto,
    p_motivo: entrada.motivo.trim(),
  });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/caja");
  return bien(data);
}

/** Últimas cajas cerradas, para revisar arqueos pasados. */
export async function historialCajas(limite = 20): Promise<Fila<"cajas">[]> {
  await exigirSesion();
  const supabase = await crearClienteServidor();

  const { data } = await supabase
    .from("cajas")
    .select("*")
    .eq("estado", "cerrada")
    .order("cerrada_en", { ascending: false })
    .limit(limite);

  return data ?? [];
}
