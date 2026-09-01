"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirAdmin } from "@/lib/supabase/sesion";
import { bien, mal, mensajeDeError, type Resultado } from "./comun";
import type { Fila, Rol } from "@/lib/tipos/database";

export async function guardarConfiguracion(entrada: {
  nombre_libreria: string;
  nit?: string;
  direccion?: string;
  telefono?: string;
  mensaje_ticket?: string;
  permitir_stock_negativo: boolean;
}): Promise<Resultado<Fila<"configuracion">>> {
  await exigirAdmin();

  const nombre = entrada.nombre_libreria.trim();
  if (!nombre) return mal("La librería necesita un nombre para el ticket.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("configuracion")
    .update({
      nombre_libreria: nombre,
      nit: entrada.nit?.trim() || null,
      direccion: entrada.direccion?.trim() || null,
      telefono: entrada.telefono?.trim() || null,
      mensaje_ticket: entrada.mensaje_ticket?.trim() || null,
      permitir_stock_negativo: entrada.permitir_stock_negativo,
      actualizado_en: new Date().toISOString(),
    })
    .eq("id", true)
    .select()
    .single();

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/configuracion");
  revalidatePath("/pos");
  return bien(data);
}

export async function cambiarRol(usuarioId: string, rol: Rol): Promise<Resultado<null>> {
  const admin = await exigirAdmin();

  // Quitarse el propio rol dejaría el sistema sin nadie que pueda devolverlo.
  if (usuarioId === admin.usuarioId && rol !== "admin") {
    return mal("No podés quitarte a vos mismo el rol de administrador.");
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("perfiles").update({ rol }).eq("id", usuarioId);
  if (error) return mal(mensajeDeError(error));

  revalidatePath("/configuracion");
  return bien(null);
}

export async function alternarUsuarioActivo(
  usuarioId: string,
  activo: boolean,
): Promise<Resultado<null>> {
  const admin = await exigirAdmin();

  if (usuarioId === admin.usuarioId && !activo) {
    return mal("No podés desactivar tu propia cuenta.");
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("perfiles").update({ activo }).eq("id", usuarioId);
  if (error) return mal(mensajeDeError(error));

  revalidatePath("/configuracion");
  return bien(null);
}

export async function eliminarCategoria(id: string): Promise<Resultado<null>> {
  await exigirAdmin();

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("categorias").delete().eq("id", id);
  if (error) return mal(mensajeDeError(error));

  revalidatePath("/configuracion");
  revalidatePath("/inventario");
  return bien(null);
}
