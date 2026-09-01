import { aNumero, redondear } from "./dinero";

/**
 * Costeo por promedio ponderado (regla 6.5 del brief):
 *
 *   nuevo = (stock_actual × costo_actual + cantidad × costo_ingreso)
 *           / (stock_actual + cantidad)
 *
 * Se recalcula ANTES de sumar el stock, porque la fórmula necesita el
 * stock previo. La función SQL `registrar_compra` hace lo mismo; esta
 * versión existe para que la pantalla de compras muestre el costo que va
 * a quedar antes de guardar, y para poder probar la regla sin base de datos.
 */
export function calcularCostoPromedio(params: {
  stockActual: number;
  costoActual: number | string;
  cantidadIngreso: number;
  costoIngreso: number | string;
}): number {
  const costoActual = aNumero(params.costoActual);
  const costoIngreso = aNumero(params.costoIngreso);
  const cantidad = params.cantidadIngreso;

  if (cantidad <= 0) {
    throw new Error("La cantidad de ingreso debe ser mayor a cero.");
  }
  if (costoIngreso < 0) {
    throw new Error("El costo de ingreso no puede ser negativo.");
  }

  // Con stock negativo (venta bajo cero autorizada) el promedio ponderado
  // no significa nada: lo que entra define el costo.
  const stockBase = Math.max(params.stockActual, 0);
  if (stockBase === 0) return redondear(costoIngreso);

  return redondear((stockBase * costoActual + cantidad * costoIngreso) / (stockBase + cantidad));
}

/** Margen bruto en porcentaje sobre el precio de venta. */
export function calcularMargen(precioVenta: number | string, costo: number | string): number {
  const precio = aNumero(precioVenta);
  const c = aNumero(costo);
  if (precio <= 0) return 0;
  return redondear(((precio - c) / precio) * 100);
}

/** Ganancia bruta de una línea vendida. */
export function calcularGanancia(params: {
  precioUnitario: number | string;
  costoUnitario: number | string;
  cantidad: number;
  descuento?: number | string;
}): number {
  const ingreso = redondear(
    aNumero(params.precioUnitario) * params.cantidad - aNumero(params.descuento ?? 0),
  );
  const costo = redondear(aNumero(params.costoUnitario) * params.cantidad);
  return redondear(ingreso - costo);
}
