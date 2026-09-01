import { aNumero, redondear, sumar } from "./dinero";

export type PagoDeVenta = { metodo: string; monto: number | string };
export type MovimientoDeCaja = { tipo: "ingreso" | "egreso"; monto: number | string };

export type ResumenCaja = {
  montoInicial: number;
  ventasEfectivo: number;
  ventasQr: number;
  ventasTarjeta: number;
  ventasTransferencia: number;
  totalVendido: number;
  ingresosManuales: number;
  egresosManuales: number;
  /** Lo que debería haber en el cajón. Sólo efectivo. */
  efectivoEsperado: number;
  cantidadTransacciones: number;
};

/**
 * Resumen del turno (§5.4).
 *
 * El punto delicado: **sólo el efectivo entra al arqueo**. El QR y la
 * tarjeta se cobran pero no pasan por el cajón, así que sumarlos haría
 * que la caja "falte" plata todos los días.
 */
export function calcularResumenCaja(params: {
  montoInicial: number | string;
  pagos: PagoDeVenta[];
  movimientos: MovimientoDeCaja[];
  cantidadTransacciones: number;
}): ResumenCaja {
  const montoInicial = redondear(aNumero(params.montoInicial));

  const porMetodo = (metodo: string) =>
    sumar(...params.pagos.filter((p) => p.metodo === metodo).map((p) => aNumero(p.monto)));

  const ventasEfectivo = porMetodo("efectivo");
  const ventasQr = porMetodo("qr");
  const ventasTarjeta = porMetodo("tarjeta");
  const ventasTransferencia = porMetodo("transferencia");

  const ingresosManuales = sumar(
    ...params.movimientos.filter((m) => m.tipo === "ingreso").map((m) => aNumero(m.monto)),
  );
  const egresosManuales = sumar(
    ...params.movimientos.filter((m) => m.tipo === "egreso").map((m) => aNumero(m.monto)),
  );

  return {
    montoInicial,
    ventasEfectivo,
    ventasQr,
    ventasTarjeta,
    ventasTransferencia,
    totalVendido: sumar(ventasEfectivo, ventasQr, ventasTarjeta, ventasTransferencia),
    ingresosManuales,
    egresosManuales,
    efectivoEsperado: redondear(montoInicial + ventasEfectivo + ingresosManuales - egresosManuales),
    cantidadTransacciones: params.cantidadTransacciones,
  };
}

export type Arqueo = {
  montoDeclarado: number;
  montoSistema: number;
  /** Positiva = sobra plata. Negativa = falta. */
  diferencia: number;
  estado: "cuadrada" | "sobrante" | "faltante";
};

/** Compara lo contado contra lo esperado. */
export function calcularArqueo(montoDeclarado: number | string, efectivoEsperado: number | string): Arqueo {
  const declarado = redondear(aNumero(montoDeclarado));
  const sistema = redondear(aNumero(efectivoEsperado));
  const diferencia = redondear(declarado - sistema);

  return {
    montoDeclarado: declarado,
    montoSistema: sistema,
    diferencia,
    estado: diferencia === 0 ? "cuadrada" : diferencia > 0 ? "sobrante" : "faltante",
  };
}
