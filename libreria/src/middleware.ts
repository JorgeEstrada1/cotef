import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLAVE_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const RUTAS_PUBLICAS = ["/login", "/configurar", "/offline"];

/**
 * Refresca la sesión en cada navegación y saca del paso a quien no tiene
 * sesión. El permiso fino por rol vive en las políticas RLS; acá sólo se
 * decide si hay alguien con sesión iniciada.
 */
export async function middleware(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const ruta = request.nextUrl.pathname;

  // Sin credenciales no hay nada que autenticar: mandamos a configurar.
  if (!URL_SUPABASE || !CLAVE_SUPABASE) {
    if (ruta === "/configurar") return respuesta;
    return NextResponse.redirect(new URL("/configurar", request.url));
  }

  const supabase = createServerClient(URL_SUPABASE, CLAVE_SUPABASE, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (galletas) => {
        galletas.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        galletas.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const esPublica = RUTAS_PUBLICAS.some((r) => ruta.startsWith(r));

  if (!user && !esPublica) {
    const destino = new URL("/login", request.url);
    if (ruta !== "/") destino.searchParams.set("volver", ruta);
    return NextResponse.redirect(destino);
  }

  if (user && ruta === "/login") {
    return NextResponse.redirect(new URL("/pos", request.url));
  }

  return respuesta;
}

export const config = {
  matcher: [
    // Todo menos los estáticos de Next, los iconos y el service worker.
    "/((?!_next/static|_next/image|favicon.ico|iconos|sw.js|manifest.webmanifest).*)",
  ],
};
