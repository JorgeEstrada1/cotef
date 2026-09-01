"use server";

import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirAdmin, exigirSesion } from "@/lib/supabase/sesion";
import { esquemaAjusteStock, esquemaProducto, generarSku, type DatosProducto } from "@/lib/validaciones/producto";
import { bien, mal, mensajeDeError, type Resultado } from "./comun";
import type { Fila } from "@/lib/tipos/database";

export async function buscarProductos(texto: string, limite = 20): Promise<Fila<"productos">[]> {
  await exigirSesion();
  const supabase = await crearClienteServidor();

  const { data, error } = await supabase.rpc("buscar_productos", {
    p_texto: texto,
    p_limite: limite,
    p_solo_activos: true,
  });

  if (error || !data) return [];
  return data;
}

export async function crearProducto(entrada: DatosProducto): Promise<Resultado<Fila<"productos">>> {
  await exigirAdmin();

  const validado = esquemaProducto.safeParse(entrada);
  if (!validado.success) return mal(validado.error.issues[0].message);

  const supabase = await crearClienteServidor();
  const datos = validado.data;

  // Sin código propio le generamos uno correlativo, así el producto siempre
  // se puede buscar y etiquetar aunque no tenga ISBN.
  let sku = datos.sku;
  if (!sku) {
    const { count } = await supabase.from("productos").select("id", { count: "exact", head: true });
    sku = generarSku(datos.tipo, (count ?? 0) + 1);
  }

  const { data, error } = await supabase
    .from("productos")
    .insert({ ...datos, sku })
    .select()
    .single();

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/inventario");
  return bien(data);
}

export async function actualizarProducto(
  id: string,
  entrada: DatosProducto,
): Promise<Resultado<Fila<"productos">>> {
  await exigirAdmin();

  const validado = esquemaProducto.safeParse(entrada);
  if (!validado.success) return mal(validado.error.issues[0].message);

  const supabase = await crearClienteServidor();

  // `stock` no está en el esquema a propósito: se mueve por el kardex (regla 6.1).
  const { data, error } = await supabase
    .from("productos")
    .update(validado.data)
    .eq("id", id)
    .select()
    .single();

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/inventario");
  revalidatePath(`/inventario/${id}`);
  return bien(data);
}

/** Ajuste manual de stock con motivo obligatorio (§5.2). */
export async function ajustarStock(entrada: {
  producto_id: string;
  stock_contado: number;
  motivo: string;
}): Promise<Resultado<null>> {
  await exigirAdmin();

  const validado = esquemaAjusteStock.safeParse(entrada);
  if (!validado.success) return mal(validado.error.issues[0].message);

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("ajustar_stock", {
    p_producto_id: validado.data.producto_id,
    p_stock_contado: validado.data.stock_contado,
    p_motivo: validado.data.motivo,
  });

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/inventario");
  revalidatePath(`/inventario/${entrada.producto_id}`);
  return bien(null);
}

export async function alternarActivo(id: string, activo: boolean): Promise<Resultado<null>> {
  await exigirAdmin();

  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("productos").update({ activo }).eq("id", id);
  if (error) return mal(mensajeDeError(error));

  revalidatePath("/inventario");
  return bien(null);
}

export async function crearCategoria(nombre: string): Promise<Resultado<Fila<"categorias">>> {
  await exigirAdmin();

  const limpio = nombre.trim();
  if (!limpio) return mal("Escribí un nombre para la categoría.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("categorias").insert({ nombre: limpio }).select().single();

  if (error) return mal(mensajeDeError(error));

  revalidatePath("/inventario");
  revalidatePath("/configuracion");
  return bien(data);
}
