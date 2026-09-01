import { PostgrestError } from "@supabase/supabase-js";

export type Resultado<T = void> =
  | { ok: true; datos: T }
  | { ok: false; error: string };

export const bien = <T>(datos: T): Resultado<T> => ({ ok: true, datos });
export const mal = (error: string): Resultado<never> => ({ ok: false, error });

/**
 * Traduce el error de PostgreSQL a algo que sirva en el mostrador.
 *
 * Las funciones de negocio lanzan mensajes ya escritos en español; ésos se
 * muestran tal cual. Lo que se traduce acá son los errores estructurales,
 * que en crudo no le dicen nada a nadie.
 */
export function mensajeDeError(error: PostgrestError | Error | null): string {
  if (!error) return "Ocurrió un error inesperado.";

  const texto = error.message ?? "";
  const codigo = "code" in error ? error.code : undefined;

  switch (codigo) {
    case "23505":
      if (texto.includes("productos_sku_key")) return "Ya existe un producto con ese código.";
      if (texto.includes("productos_isbn_key")) return "Ya existe un producto con ese ISBN.";
      if (texto.includes("categorias_nombre_key")) return "Ya existe una categoría con ese nombre.";
      if (texto.includes("clave_idempotencia")) return "Esa venta ya estaba registrada.";
      return "Ese dato ya existe y no puede repetirse.";
    case "23503":
      return "No se puede: hay otros registros que dependen de éste.";
    case "42501":
      return "No tenés permiso para hacer esto.";
    case "PGRST301":
      return "Tu sesión venció. Volvé a ingresar.";
  }

  // Los `raise exception` de las funciones ya vienen redactados en español.
  return texto || "Ocurrió un error inesperado.";
}
