import { describe, expect, it } from "vitest";
import { calcularCostoPromedio, calcularGanancia, calcularMargen } from "./costo-promedio";

describe("calcularCostoPromedio (regla 6.5)", () => {
  it("promedia el costo viejo con el nuevo según las cantidades", () => {
    // 10 a Bs 50 + 10 a Bs 70 → (500 + 700) / 20 = 60
    expect(
      calcularCostoPromedio({ stockActual: 10, costoActual: 50, cantidadIngreso: 10, costoIngreso: 70 }),
    ).toBe(60);
  });

  it("pondera de verdad: más unidades pesan más", () => {
    // 90 a Bs 50 + 10 a Bs 100 → (4500 + 1000) / 100 = 55
    expect(
      calcularCostoPromedio({ stockActual: 90, costoActual: 50, cantidadIngreso: 10, costoIngreso: 100 }),
    ).toBe(55);
  });

  it("con stock en cero adopta el costo del ingreso", () => {
    expect(
      calcularCostoPromedio({ stockActual: 0, costoActual: 999, cantidadIngreso: 5, costoIngreso: 40 }),
    ).toBe(40);
  });

  it("con stock negativo ignora el promedio: lo que entra define el costo", () => {
    // Venta bajo cero autorizada. Promediar contra un stock negativo
    // daría un costo sin sentido, incluso negativo.
    expect(
      calcularCostoPromedio({ stockActual: -3, costoActual: 50, cantidadIngreso: 10, costoIngreso: 80 }),
    ).toBe(80);
  });

  it("redondea a 2 decimales", () => {
    // (1 × 10 + 2 × 15) / 3 = 13.333…
    expect(
      calcularCostoPromedio({ stockActual: 1, costoActual: 10, cantidadIngreso: 2, costoIngreso: 15 }),
    ).toBe(13.33);
  });

  it("acepta los numeric que Supabase devuelve como texto", () => {
    expect(
      calcularCostoPromedio({ stockActual: 10, costoActual: "50.00", cantidadIngreso: 10, costoIngreso: "70.00" }),
    ).toBe(60);
  });

  it("un ingreso gratuito baja el promedio, no lo rompe", () => {
    // 10 a Bs 60 + 10 donados → (600 + 0) / 20 = 30
    expect(
      calcularCostoPromedio({ stockActual: 10, costoActual: 60, cantidadIngreso: 10, costoIngreso: 0 }),
    ).toBe(30);
  });

  it("rechaza cantidades no positivas", () => {
    expect(() =>
      calcularCostoPromedio({ stockActual: 5, costoActual: 10, cantidadIngreso: 0, costoIngreso: 10 }),
    ).toThrow(/mayor a cero/);
  });

  it("rechaza costos negativos", () => {
    expect(() =>
      calcularCostoPromedio({ stockActual: 5, costoActual: 10, cantidadIngreso: 1, costoIngreso: -1 }),
    ).toThrow(/negativo/);
  });

  it("mantiene el costo estable al reponer al mismo precio", () => {
    let costo = 45;
    for (let i = 0; i < 12; i++) {
      costo = calcularCostoPromedio({
        stockActual: 10 + i * 5, costoActual: costo, cantidadIngreso: 5, costoIngreso: 45,
      });
    }
    expect(costo).toBe(45);
  });
});

describe("calcularMargen", () => {
  it("calcula el margen bruto sobre el precio de venta", () => {
    expect(calcularMargen(100, 60)).toBe(40);
  });

  it("devuelve 0 si el precio es cero, en vez de dividir por cero", () => {
    expect(calcularMargen(0, 60)).toBe(0);
  });

  it("da margen negativo cuando se vende por debajo del costo", () => {
    expect(calcularMargen(50, 60)).toBe(-20);
  });
});

describe("calcularGanancia", () => {
  it("descuenta el costo de la línea", () => {
    expect(calcularGanancia({ precioUnitario: 100, costoUnitario: 60, cantidad: 3 })).toBe(120);
  });

  it("resta el descuento antes de calcular la ganancia", () => {
    expect(calcularGanancia({ precioUnitario: 100, costoUnitario: 60, cantidad: 3, descuento: 30 })).toBe(90);
  });
});
