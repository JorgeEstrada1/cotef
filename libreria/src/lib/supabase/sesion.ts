import { redirect } from "next/navigation";
import { crearClienteServidor } from "./servidor";
import { hayConfiguracion } from "./config";

export type Rol = "admin" | "cajero";

export type Sesion = {
  usuarioId: string;
  email: string;
  nombre: string;
  rol: Rol;
};

/** Sesión actual, o `null` si no hay nadie con sesión iniciada. */
export async function obtenerSesion(): Promise<Sesion | null> {
  if (!hayConfiguracion()) return null;

  const supabase = await crearClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("nombre, rol, activo")
    .eq("id", user.id)
    .single();

  if (!perfil || !perfil.activo) return null;

  return {
    usuarioId: user.id,
    email: user.email ?? "",
    nombre: perfil.nombre,
    rol: perfil.rol as Rol,
  };
}

/** Exige sesión iniciada. Redirige al login si no la hay. */
export async function exigirSesion(): Promise<Sesion> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  return sesion;
}

/**
 * Exige rol de administrador.
 *
 * Es la segunda barrera, no la única: las políticas RLS ya bloquean al
 * cajero en la base de datos. Esta comprobación existe para mostrarle un
 * mensaje claro en lugar de una tabla vacía.
 */
export async function exigirAdmin(): Promise<Sesion> {
  const sesion = await exigirSesion();
  if (sesion.rol !== "admin") redirect("/pos?sin_permiso=1");
  return sesion;
}
