import { NextResponse } from "next/server";
import { buscarLibroPorIsbn } from "@/lib/openlibrary";
import { obtenerSesion } from "@/lib/supabase/sesion";

/**
 * Proxy a Open Library.
 *
 * Va por el servidor y no directo desde el navegador para: evitar CORS,
 * aprovechar la caché de Next entre usuarios, y no exponer al mostrador a
 * que la librería quede esperando una API de terceros.
 */
export async function GET(
  _peticion: Request,
  { params }: { params: Promise<{ isbn: string }> },
) {
  if (!(await obtenerSesion())) {
    return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
  }

  const { isbn } = await params;
  const datos = await buscarLibroPorIsbn(isbn);

  if (!datos) {
    return NextResponse.json(
      { encontrado: false, mensaje: "No encontramos ese ISBN. Cargá los datos a mano." },
      { status: 200 },
    );
  }

  return NextResponse.json({ encontrado: true, datos });
}
