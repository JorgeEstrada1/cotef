import { normalizarIsbn } from "@/lib/validaciones/producto";

export type DatosLibro = {
  titulo: string | null;
  autor: string | null;
  editorial: string | null;
  anio: number | null;
  portada: string | null;
};

type RespuestaIsbn = {
  title?: string;
  publishers?: string[];
  publish_date?: string;
  authors?: { key: string }[];
  covers?: number[];
  number_of_pages?: number;
};

const TIEMPO_LIMITE_MS = 6000;

/**
 * Autocompletado desde Open Library (§5.2).
 *
 * Nunca lanza: si la API falla, tarda demasiado o el libro no está, devuelve
 * `null` y el formulario sigue en carga manual. El brief es explícito en que
 * esto no debe bloquear nunca el alta de un producto.
 */
export async function buscarLibroPorIsbn(isbnEntrada: string): Promise<DatosLibro | null> {
  const isbn = normalizarIsbn(isbnEntrada);
  if (isbn.length !== 10 && isbn.length !== 13) return null;

  const corte = AbortSignal.timeout(TIEMPO_LIMITE_MS);

  try {
    const respuesta = await fetch(`https://openlibrary.org/isbn/${isbn}.json`, {
      signal: corte,
      headers: { Accept: "application/json" },
      next: { revalidate: 60 * 60 * 24 * 30 },
    });
    if (!respuesta.ok) return null;

    const datos = (await respuesta.json()) as RespuestaIsbn;

    return {
      titulo: datos.title ?? null,
      autor: await resolverAutor(datos.authors, corte),
      editorial: datos.publishers?.[0] ?? null,
      anio: extraerAnio(datos.publish_date),
      portada: datos.covers?.[0]
        ? `https://covers.openlibrary.org/b/id/${datos.covers[0]}-M.jpg`
        : `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`,
    };
  } catch {
    // Sin red, con timeout o con respuesta rara: carga manual y listo.
    return null;
  }
}

/** Open Library devuelve el autor como referencia; hay que ir a buscar el nombre. */
async function resolverAutor(
  autores: { key: string }[] | undefined,
  senal: AbortSignal,
): Promise<string | null> {
  const clave = autores?.[0]?.key;
  if (!clave) return null;

  try {
    const r = await fetch(`https://openlibrary.org${clave}.json`, {
      signal: senal,
      headers: { Accept: "application/json" },
      next: { revalidate: 60 * 60 * 24 * 30 },
    });
    if (!r.ok) return null;
    const datos = (await r.json()) as { name?: string };
    return datos.name ?? null;
  } catch {
    return null;
  }
}

/** "1967" o "March 1985" o "2001-04-12" → número de año. */
function extraerAnio(fecha: string | undefined): number | null {
  if (!fecha) return null;
  const encontrado = /\b(1[4-9]\d{2}|20\d{2}|21\d{2})\b/.exec(fecha);
  return encontrado ? Number(encontrado[1]) : null;
}
