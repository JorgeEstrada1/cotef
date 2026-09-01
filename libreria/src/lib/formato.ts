/**
 * Formato boliviano. Toda cifra de dinero pasa por aquí para que la coma
 * decimal y el punto de miles sean iguales en pantalla, ticket y CSV.
 */

const FORMATO_MONEDA = new Intl.NumberFormat("es-BO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `1234.5` → `"Bs 1.234,50"` */
export function formatearBs(monto: number | string | null | undefined): string {
  return `Bs ${formatearNumero(monto)}`;
}

/** Igual que `formatearBs` pero sin el símbolo, para columnas de tabla. */
export function formatearNumero(monto: number | string | null | undefined): string {
  const n = typeof monto === "string" ? Number(monto) : (monto ?? 0);
  return FORMATO_MONEDA.format(Number.isFinite(n) ? n : 0);
}

/** `"2026-03-09"` o `Date` → `"09/03/2026"` */
export function formatearFecha(fecha: string | Date | null | undefined): string {
  const d = aFecha(fecha);
  if (!d) return "";
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** `"09/03/2026 14:05"` */
export function formatearFechaHora(fecha: string | Date | null | undefined): string {
  const d = aFecha(fecha);
  if (!d) return "";
  return `${formatearFecha(d)} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** `"14:05"` */
export function formatearHora(fecha: string | Date | null | undefined): string {
  const d = aFecha(fecha);
  if (!d) return "";
  return `${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Fecha de hoy en `YYYY-MM-DD` según la hora local, no UTC. */
export function fechaHoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

function aFecha(fecha: string | Date | null | undefined): Date | null {
  if (!fecha) return null;
  if (fecha instanceof Date) return Number.isNaN(fecha.getTime()) ? null : fecha;
  // Una fecha suelta `YYYY-MM-DD` se interpreta como UTC y en Bolivia (UTC-4)
  // eso la corre un día hacia atrás. La construimos como fecha local.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (soloFecha) {
    return new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]));
  }
  const d = new Date(fecha);
  return Number.isNaN(d.getTime()) ? null : d;
}

function dos(n: number): string {
  return String(n).padStart(2, "0");
}
