import { describe, expect, it } from "vitest";
import {
  calcularCambio, calcularTotales, validarCarrito, validarPagoMixto,
  type LineaCarrito,
} from "./totales-venta";

const linea = (p: Partial<LineaCarrito> = {}): LineaCarrito => ({
  productoId: "p1",
  titulo: "Cien años de soledad",
  precioUnitario: 120,
  costoUnitario: 62,
  cantidad: 1,
  descuento: 0,
  stockDisponible: 10,
  ...p,
});

describe("calcularTotales", () => {
  it("suma precio × cantidad de cada línea", () => {
    const t = calcularTotales([
      linea({ precioUnitario: 120, cantidad: 2 }),
      linea({ productoId: "p2", precioUnitario: 50, cantidad: 3 }),
    ]);
    expect(t.subtotal).toBe(390);
    expect(t.total).toBe(390);
    expect(t.cantidadArticulos).toBe(5);
  });

  it("resta el descuento de línea antes del subtotal", () => {
    const t = calcularTotales([linea({ precioUnitario: 120, cantidad: 2, descuento: 20 })]);
    expect(t.subtotal).toBe(220);
    expect(t.descuentoLineas).toBe(20);
  });

  it("aplica el descuento global sobre el subtotal", () => {
    const t = calcularTotales([linea({ precioUnitario: 120, cantidad: 2 })], 15);
    expect(t.subtotal).toBe(240);
    expect(t.descuentoGlobal).toBe(15);
    expect(t.total).toBe(225);
  });

  it("acumula ambos descuentos", () => {
    const t = calcularTotales(
      [linea({ precioUnitario: 100, cantidad: 2, descuento: 10 }), linea({ productoId: "p2", precioUnitario: 50 })],
      25,
    );
    expect(t.subtotal).toBe(240);   // (200 - 10) + 50
    expect(t.total).toBe(215);
  });

  it("calcula la ganancia bruta con el costo congelado", () => {
    const t = calcularTotales([linea({ precioUnitario: 120, costoUnitario: 62, cantidad: 2 })]);
    expect(t.costoTotal).toBe(124);
    expect(t.gananciaBruta).toBe(116);
  });

  it("el carrito vacío da todo en cero, no NaN", () => {
    const t = calcularTotales([]);
    expect(t.subtotal).toBe(0);
    expect(t.total).toBe(0);
    expect(t.gananciaBruta).toBe(0);
  });

  it("no arrastra el error binario de los centavos", () => {
    // 0.1 + 0.2 en punto flotante da 0.30000000000000004.
    const t = calcularTotales([
      linea({ precioUnitario: 0.1, cantidad: 1 }),
      linea({ productoId: "p2", precioUnitario: 0.2, cantidad: 1 }),
    ]);
    expect(t.subtotal).toBe(0.3);
  });

  it("mantiene el total exacto con 50 líneas de precio quebrado", () => {
    const lineas = Array.from({ length: 50 }, (_, i) =>
      linea({ productoId: `p${i}`, precioUnitario: 33.33, cantidad: 1 }),
    );
    expect(calcularTotales(lineas).subtotal).toBe(1666.5);
  });
});

describe("calcularCambio", () => {
  it("devuelve la diferencia cuando alcanza", () => {
    expect(calcularCambio(237.5, 300)).toBe(62.5);
  });

  it("da cero cuando el pago es exacto", () => {
    expect(calcularCambio(237.5, 237.5)).toBe(0);
  });

  it("da negativo cuando falta plata, no cero", () => {
    expect(calcularCambio(300, 250)).toBe(-50);
  });
});

describe("validarCarrito", () => {
  const base = { hayCajaAbierta: true, metodoPago: "qr" as const };

  it("acepta un carrito correcto", () => {
    expect(validarCarrito({ ...base, lineas: [linea()] })).toEqual([]);
  });

  it("bloquea la venta si no hay caja abierta (§5.1)", () => {
    const errores = validarCarrito({ ...base, hayCajaAbierta: false, lineas: [linea()] });
    expect(errores.map((e) => e.codigo)).toContain("sin_caja");
  });

  it("rechaza el carrito vacío", () => {
    expect(validarCarrito({ ...base, lineas: [] }).map((e) => e.codigo)).toContain("carrito_vacio");
  });

  it("rechaza vender más de lo que hay en stock (regla 6.2)", () => {
    const errores = validarCarrito({ ...base, lineas: [linea({ cantidad: 11, stockDisponible: 10 })] });
    expect(errores.map((e) => e.codigo)).toContain("sin_stock");
    expect(errores[0].mensaje).toMatch(/hay 10 y se piden 11/);
  });

  it("permite el stock negativo cuando el admin lo autorizó", () => {
    const errores = validarCarrito({
      ...base, lineas: [linea({ cantidad: 11, stockDisponible: 10 })], permitirStockNegativo: true,
    });
    expect(errores.map((e) => e.codigo)).not.toContain("sin_stock");
  });

  it("rechaza un descuento de línea mayor al precio", () => {
    const errores = validarCarrito({ ...base, lineas: [linea({ precioUnitario: 100, descuento: 150 })] });
    expect(errores.map((e) => e.codigo)).toContain("descuento_linea");
  });

  it("rechaza un descuento global que supera el subtotal", () => {
    const errores = validarCarrito({ ...base, lineas: [linea({ precioUnitario: 100 })], descuentoGlobal: 150 });
    expect(errores.map((e) => e.codigo)).toContain("descuento_global");
  });

  it("exige efectivo suficiente sólo cuando se paga en efectivo", () => {
    const conEfectivo = validarCarrito({
      ...base, metodoPago: "efectivo", lineas: [linea({ precioUnitario: 100 })], montoRecibido: 50,
    });
    expect(conEfectivo.map((e) => e.codigo)).toContain("efectivo_insuficiente");

    const conQr = validarCarrito({ ...base, metodoPago: "qr", lineas: [linea({ precioUnitario: 100 })] });
    expect(conQr.map((e) => e.codigo)).not.toContain("efectivo_insuficiente");
  });

  it("junta todos los problemas en una sola pasada", () => {
    const errores = validarCarrito({
      hayCajaAbierta: false,
      metodoPago: "efectivo",
      montoRecibido: 0,
      lineas: [linea({ cantidad: 99, stockDisponible: 1 })],
    });
    expect(errores.length).toBeGreaterThanOrEqual(3);
  });
});

describe("validarPagoMixto", () => {
  it("acepta un mixto que cuadra con el total", () => {
    expect(validarPagoMixto([{ metodo: "efectivo", monto: 100 }, { metodo: "qr", monto: 137.5 }], 237.5)).toEqual([]);
  });

  it("rechaza cuando los pagos no suman el total", () => {
    const errores = validarPagoMixto([{ metodo: "efectivo", monto: 100 }, { metodo: "qr", monto: 100 }], 237.5);
    expect(errores.map((e) => e.codigo)).toContain("mixto_descuadre");
  });

  it("rechaza un mixto de una sola forma de pago", () => {
    expect(validarPagoMixto([{ metodo: "efectivo", monto: 237.5 }], 237.5).map((e) => e.codigo))
      .toContain("mixto_incompleto");
  });

  it("rechaza montos en cero o negativos", () => {
    expect(validarPagoMixto([{ metodo: "efectivo", monto: 237.5 }, { metodo: "qr", monto: 0 }], 237.5)
      .map((e) => e.codigo)).toContain("mixto_monto");
  });
});
