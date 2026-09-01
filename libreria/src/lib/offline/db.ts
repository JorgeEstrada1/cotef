"use client";

import Dexie, { type Table } from "dexie";
import type { MetodoPago } from "@/lib/tipos/database";

/** Una venta cobrada mientras no había internet, esperando su turno. */
export type VentaPendiente = {
  /** La misma clave que irá a `ventas.clave_idempotencia`. Reintentar es seguro. */
  clave: string;
  fecha: string;
  items: {
    producto_id: string;
    titulo: string;
    cantidad: number;
    precio_unitario: number;
    descuento: number;
  }[];
  metodo_pago: MetodoPago;
  pagos: { metodo: string; monto: number }[];
  cliente_id: string | null;
  descuento_global: number;
  monto_recibido: number | null;
  total: number;
  notas: string | null;
  intentos: number;
  ultimoError: string | null;
  creada_en: number;
};

/** Copia local del catálogo, para poder buscar y cobrar sin red. */
export type ProductoCache = {
  id: string;
  sku: string;
  isbn: string | null;
  titulo: string;
  autor: string | null;
  precio_venta: number;
  costo_promedio: number;
  stock: number;
  activo: boolean;
};

class BaseLocal extends Dexie {
  ventasPendientes!: Table<VentaPendiente, string>;
  catalogo!: Table<ProductoCache, string>;

  constructor() {
    super("libreria");
    this.version(1).stores({
      ventasPendientes: "clave, creada_en",
      catalogo: "id, isbn, sku, titulo",
    });
  }
}

let instancia: BaseLocal | null = null;

/** La base local sólo existe en el navegador; en el servidor devuelve null. */
export function baseLocal(): BaseLocal | null {
  if (typeof window === "undefined") return null;
  instancia ??= new BaseLocal();
  return instancia;
}

/** Clave de idempotencia: identifica la venta desde antes de guardarla. */
export function nuevaClave(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
