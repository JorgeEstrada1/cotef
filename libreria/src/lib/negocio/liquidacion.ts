import { aNumero, porcentaje, redondear, sumar } from "./dinero";

export type VentaConsignada = {
  ventaItemId: string;
  productoId: string;
  titulo: string;
  cantidad: number;
  /** Subtotal cobrado al cliente, ya con el descuento de la línea aplicado. */
  subtotal: number | string;
  fecha: string;
};

export type LiquidacionCalculada = {
  totalVendido: number;
  montoLibreria: number;
  montoProveedor: number;
  cantidadUnidades: number;
  porcentajeLibreria: number;
  detalle: {
    productoId: string;
    titulo: string;
    cantidad: number;
    totalVendido: number;
    montoProveedor: number;
  }[];
};

/**
 * Liquidación de consignación (§5.5).
 *
 * El corte se calcula sobre lo efectivamente cobrado, no sobre el precio
 * de lista: si se vendió con descuento, el proveedor cobra sobre el
 * descontado. Y se reparte **por producto** antes de sumar, para que el
 * detalle que se le entrega al proveedor sume exactamente el total y no
 * quede descuadrado por un centavo de redondeo.
 */
export function calcularLiquidacion(
  items: VentaConsignada[],
  porcentajeLibreria: number,
): LiquidacionCalculada {
  if (porcentajeLibreria < 0 || porcentajeLibreria > 100) {
    throw new Error("El porcentaje de la librería debe estar entre 0 y 100.");
  }

  const agrupado = new Map<string, { titulo: string; cantidad: number; total: number }>();
  for (const item of items) {
    const previo = agrupado.get(item.productoId) ?? { titulo: item.titulo, cantidad: 0, total: 0 };
    agrupado.set(item.productoId, {
      titulo: previo.titulo,
      cantidad: previo.cantidad + item.cantidad,
      total: sumar(previo.total, aNumero(item.subtotal)),
    });
  }

  const detalle = [...agrupado.entries()].map(([productoId, d]) => ({
    productoId,
    titulo: d.titulo,
    cantidad: d.cantidad,
    totalVendido: d.total,
    montoProveedor: redondear(d.total - porcentaje(d.total, porcentajeLibreria)),
  }));

  const totalVendido = sumar(...detalle.map((d) => d.totalVendido));
  const montoProveedor = sumar(...detalle.map((d) => d.montoProveedor));

  return {
    totalVendido,
    montoProveedor,
    // La librería se queda con el resto: así los dos montos suman siempre
    // el total exacto, sin importar cómo cayó el redondeo por producto.
    montoLibreria: redondear(totalVendido - montoProveedor),
    cantidadUnidades: detalle.reduce((s, d) => s + d.cantidad, 0),
    porcentajeLibreria,
    detalle: detalle.sort((a, b) => b.totalVendido - a.totalVendido),
  };
}
