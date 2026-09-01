import { describe, expect, it } from "vitest";
import { calcularArqueo, calcularResumenCaja } from "./arqueo-caja";

describe("calcularResumenCaja", () => {
  it("suma sólo el efectivo al esperado en el cajón", () => {
    const r = calcularResumenCaja({
      montoInicial: 300,
      pagos: [
        { metodo: "efectivo", monto: 120 },
        { metodo: "qr", monto: 500 },        // no pasa por el cajón
        { metodo: "tarjeta", monto: 250 },   // tampoco
        { metodo: "efectivo", monto: 80 },
      ],
      movimientos: [],
      cantidadTransacciones: 4,
    });
    expect(r.ventasEfectivo).toBe(200);
    expect(r.totalVendido).toBe(950);
    // 300 inicial + 200 en efectivo. Los 750 de QR y tarjeta no cuentan.
    expect(r.efectivoEsperado).toBe(500);
  });

  it("separa el total por método de pago", () => {
    const r = calcularResumenCaja({
      montoInicial: 0,
      pagos: [
        { metodo: "efectivo", monto: 10 },
        { metodo: "qr", monto: 20 },
        { metodo: "tarjeta", monto: 30 },
        { metodo: "transferencia", monto: 40 },
      ],
      movimientos: [],
      cantidadTransacciones: 4,
    });
    expect(r).toMatchObject({
      ventasEfectivo: 10, ventasQr: 20, ventasTarjeta: 30, ventasTransferencia: 40, totalVendido: 100,
    });
  });

  it("suma ingresos manuales y resta egresos", () => {
    const r = calcularResumenCaja({
      montoInicial: 300,
      pagos: [{ metodo: "efectivo", monto: 200 }],
      movimientos: [
        { tipo: "egreso", monto: 20 },    // el pan de la mañana
        { tipo: "egreso", monto: 35.5 },  // taxi al proveedor
        { tipo: "ingreso", monto: 100 },  // aporte del dueño
      ],
      cantidadTransacciones: 1,
    });
    expect(r.egresosManuales).toBe(55.5);
    expect(r.ingresosManuales).toBe(100);
    expect(r.efectivoEsperado).toBe(544.5);  // 300 + 200 + 100 - 55.5
  });

  it("una caja sin movimiento espera exactamente el monto inicial", () => {
    const r = calcularResumenCaja({ montoInicial: 300, pagos: [], movimientos: [], cantidadTransacciones: 0 });
    expect(r.efectivoEsperado).toBe(300);
    expect(r.totalVendido).toBe(0);
  });

  it("acepta los numeric de Supabase en texto", () => {
    const r = calcularResumenCaja({
      montoInicial: "300.00",
      pagos: [{ metodo: "efectivo", monto: "120.50" }],
      movimientos: [{ tipo: "egreso", monto: "20.25" }],
      cantidadTransacciones: 1,
    });
    expect(r.efectivoEsperado).toBe(400.25);
  });
});

describe("calcularArqueo", () => {
  it("marca la caja como cuadrada cuando coincide", () => {
    expect(calcularArqueo(500, 500)).toEqual({
      montoDeclarado: 500, montoSistema: 500, diferencia: 0, estado: "cuadrada",
    });
  });

  it("detecta faltante con diferencia negativa", () => {
    const a = calcularArqueo(480, 500);
    expect(a.diferencia).toBe(-20);
    expect(a.estado).toBe("faltante");
  });

  it("detecta sobrante con diferencia positiva", () => {
    const a = calcularArqueo(512.5, 500);
    expect(a.diferencia).toBe(12.5);
    expect(a.estado).toBe("sobrante");
  });

  it("no inventa diferencias por centavos de punto flotante", () => {
    // 0.1 + 0.2 = 0.30000000000000004 sin redondeo disciplinado.
    const a = calcularArqueo(0.1 + 0.2, 0.3);
    expect(a.diferencia).toBe(0);
    expect(a.estado).toBe("cuadrada");
  });

  it("un turno completo cierra clavado", () => {
    // 10 ventas como pide el criterio de aceptación del brief.
    const pagos = [
      { metodo: "efectivo", monto: 120 }, { metodo: "efectivo", monto: 50 },
      { metodo: "qr", monto: 135 },       { metodo: "efectivo", monto: 215 },
      { metodo: "tarjeta", monto: 90 },   { metodo: "efectivo", monto: 42 },
      { metodo: "efectivo", monto: 65 },  { metodo: "transferencia", monto: 110 },
      { metodo: "efectivo", monto: 30 },  { metodo: "efectivo", monto: 182.5 },
    ];
    const resumen = calcularResumenCaja({
      montoInicial: 300,
      pagos,
      movimientos: [{ tipo: "egreso", monto: 25 }],
      cantidadTransacciones: 10,
    });
    // 120+50+215+42+65+30+182.5 = 704.5 en efectivo
    expect(resumen.ventasEfectivo).toBe(704.5);
    expect(resumen.efectivoEsperado).toBe(979.5);   // 300 + 704.5 - 25

    expect(calcularArqueo(979.5, resumen.efectivoEsperado).estado).toBe("cuadrada");
  });
});
