/**
 * Aritmética de dinero.
 *
 * El brief prohíbe `float` en la base de datos; en JavaScript no hay
 * alternativa a `number`, así que la disciplina es otra: **redondear a
 * centavos después de cada operación**, nunca al final. Así `0.1 + 0.2`
 * no se arrastra hasta descuadrar un arqueo de caja.
 */

/** Redondeo a 2 decimales, medio hacia arriba, estable en negativos. */
export function redondear(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const signo = n < 0 ? -1 : 1;
  // El épsilon corrige casos como 1.005 que en binario cae apenas por debajo.
  return (signo * Math.round(Math.abs(n) * 100 + Number.EPSILON * 100)) / 100;
}

/** Suma redondeando cada paso. */
export function sumar(...montos: number[]): number {
  return montos.reduce((acc, m) => redondear(acc + redondear(m)), 0);
}

/** Multiplica y redondea (precio × cantidad). */
export function multiplicar(a: number, b: number): number {
  return redondear(a * b);
}

/** `porcentaje(100, 30)` → `30`. Devuelve 0 si el porcentaje no es válido. */
export function porcentaje(monto: number, pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return redondear((monto * pct) / 100);
}

/** Convierte lo que venga de Supabase (`numeric` llega como string) a número. */
export function aNumero(v: number | string | null | undefined): number {
  if (v === null || v === undefined || v === "") return 0;
  const n = typeof v === "string" ? Number(v) : v;
  return Number.isFinite(n) ? n : 0;
}
