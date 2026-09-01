import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";
import type { Database } from "@/lib/tipos/database";

/** Cliente de Supabase para Server Components y Server Actions. */
export async function crearClienteServidor() {
  const almacen = await cookies();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (galletas) => {
        try {
          galletas.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Los Server Components no pueden escribir cookies. El middleware
          // ya refrescó la sesión, así que acá se puede ignorar.
        }
      },
    },
  });
}
