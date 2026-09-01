import { z } from "zod";

/**
 * Un ISBN-13 válido tiene dígito verificador. Vale la pena comprobarlo:
 * un dígito mal tecleado crea un producto fantasma que después nadie
 * encuentra con el lector de código de barras.
 */
export function isbnValido(entrada: string): boolean {
  const isbn = entrada.replace(/[^0-9Xx]/g, "").toUpperCase();

  if (isbn.length === 13) {
    if (!/^\d{13}$/.test(isbn)) return false;
    const suma = [...isbn].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
    return suma % 10 === 0;
  }

  if (isbn.length === 10) {
    if (!/^\d{9}[\dX]$/.test(isbn)) return false;
    const suma = [...isbn].reduce(
      (acc, d, i) => acc + (d === "X" ? 10 : Number(d)) * (10 - i),
      0,
    );
    return suma % 11 === 0;
  }

  return false;
}

/** Deja el ISBN en dígitos, sin guiones ni espacios. */
export function normalizarIsbn(entrada: string): string {
  return entrada.replace(/[^0-9Xx]/g, "").toUpperCase();
}

export const esquemaProducto = z
  .object({
    tipo: z.enum(["libro", "articulo"]),
    sku: z.string().trim().min(1, "El código es obligatorio").max(40),
    isbn: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : normalizarIsbn(v)))
      .nullable()
      .refine((v) => v === null || isbnValido(v), "Ese ISBN no es válido: revisá los dígitos"),
    titulo: z.string().trim().min(1, "El título es obligatorio").max(300),
    autor: z.string().trim().max(200).optional().nullable(),
    editorial: z.string().trim().max(200).optional().nullable(),
    anio_edicion: z
      .number()
      .int()
      .min(1400, "Año demasiado antiguo")
      .max(new Date().getFullYear() + 1, "Ese año todavía no llegó")
      .optional()
      .nullable(),
    idioma: z.string().trim().max(20).default("es"),
    categoria_id: z.string().uuid().optional().nullable(),
    descripcion: z.string().trim().max(2000).optional().nullable(),
    imagen_url: z.string().trim().url("La dirección de la imagen no es válida").optional().nullable().or(z.literal("").transform(() => null)),
    ubicacion: z.string().trim().max(80).optional().nullable(),
    precio_venta: z.number().min(0, "El precio no puede ser negativo"),
    stock_minimo: z.number().int().min(0).default(1),
    en_consignacion: z.boolean().default(false),
    proveedor_consignacion_id: z.string().uuid().optional().nullable(),
    activo: z.boolean().default(true),
  })
  // Los mismos candados que la base de datos, para avisar antes de guardar.
  .refine((d) => !d.en_consignacion || !!d.proveedor_consignacion_id, {
    message: "Elegí de qué proveedor es la consignación",
    path: ["proveedor_consignacion_id"],
  })
  .refine((d) => d.isbn === null || d.tipo === "libro", {
    message: "Sólo los libros llevan ISBN",
    path: ["isbn"],
  });

export type DatosProducto = z.input<typeof esquemaProducto>;
export type ProductoValidado = z.output<typeof esquemaProducto>;

export const esquemaAjusteStock = z.object({
  producto_id: z.string().uuid(),
  stock_contado: z.number().int().min(0, "El stock contado no puede ser negativo"),
  motivo: z.string().trim().min(3, "Explicá el motivo del ajuste").max(300),
});

/** Genera un SKU legible cuando el producto no tiene ISBN. */
export function generarSku(tipo: "libro" | "articulo", secuencia: number): string {
  const prefijo = tipo === "libro" ? "LIB" : "ART";
  return `${prefijo}-${String(secuencia).padStart(5, "0")}`;
}
