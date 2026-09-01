/**
 * Lectura de credenciales.
 *
 * Se leen de forma perezosa y sin lanzar: si faltan, la app arranca igual y
 * muestra la pantalla de configuración. Así el despliegue en Vercel no se
 * cae en el build por no tener todavía el proyecto de Supabase creado.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export function hayConfiguracion(): boolean {
  return SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 20;
}
