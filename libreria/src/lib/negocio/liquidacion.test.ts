import { describe, expect, it } from "vitest";
import { sumar } from "./dinero";
import { calcularLiquidacion, type VentaConsignada } from "./liquidacion";

const item = (p: Partial<VentaConsignada> = {}): VentaConsignada => ({
  ventaItemId: "vi1",
  productoId: "p1",
  titulo: "La ciudad y los perros",
  cantidad: 1,
  subtotal: 110,
  fecha: "2026-03-09",
  ...p,
});

describe("calcularLiquidacion", () => {
  it("reparte según el porcentaje acordado", () => {
    const l = calcularLiquidacion([item({ subtotal: 1000 })], 30);
    expect(l.totalVendido).toBe(1000);
    expect(l.montoLibreria).toBe(300);
    expect(l.montoProveedor).toBe(700);
  });

  it("los dos montos siempre suman el total exacto", () => {
    // 33% de 333.33 cae en .3333: el reparto no puede perder ni sobrar un centavo.
    // La suma va con `sumar` y no con `+` a propósito: sumar dos montos con el
    // operador crudo es exactamente el error que este módulo evita.
    const l = calcularLiquidacion([item({ subtotal: 333.33 })], 33);
    expect(l.montoLibreria).toBe(110);
    expect(l.montoProveedor).toBe(223.33);
    expect(sumar(l.montoLibreria, l.montoProveedor)).toBe(l.totalVendido);
  });

  it("agrupa varias ventas del mismo producto", () => {
    const l = calcularLiquidacion(
      [
        item({ ventaItemId: "a", cantidad: 2, subtotal: 220 }),
        item({ ventaItemId: "b", cantidad: 1, subtotal: 110 }),
      ],
      40,
    );
    expect(l.detalle).toHaveLength(1);
    expect(l.detalle[0].cantidad).toBe(3);
    expect(l.detalle[0].totalVendido).toBe(330);
    expect(l.cantidadUnidades).toBe(3);
  });

  it("separa productos distintos y ordena por lo más vendido", () => {
    const l = calcularLiquidacion(
      [
        item({ productoId: "p1", titulo: "Menos vendido", subtotal: 110 }),
        item({ productoId: "p2", titulo: "Más vendido", subtotal: 560, cantidad: 4 }),
      ],
      30,
    );
    expect(l.detalle).toHaveLength(2);
    expect(l.detalle[0].titulo).toBe("Más vendido");
  });

  it("liquida sobre lo cobrado, no sobre el precio de lista", () => {
    // Se vendió con descuento: el subtotal ya viene descontado.
    const l = calcularLiquidacion([item({ subtotal: 90 })], 30);
    expect(l.totalVendido).toBe(90);
    expect(l.montoProveedor).toBe(63);
  });

  it("el detalle suma exactamente el total del proveedor", () => {
    const items = Array.from({ length: 17 }, (_, i) =>
      item({ ventaItemId: `v${i}`, productoId: `p${i}`, titulo: `Libro ${i}`, subtotal: 77.77 }),
    );
    const l = calcularLiquidacion(items, 35);
    const sumaDetalle = sumar(...l.detalle.map((d) => d.montoProveedor));
    expect(sumaDetalle).toBe(l.montoProveedor);
  });

  it("un período sin ventas liquida en cero", () => {
    const l = calcularLiquidacion([], 30);
    expect(l).toMatchObject({ totalVendido: 0, montoLibreria: 0, montoProveedor: 0, cantidadUnidades: 0 });
  });

  it("con 0% la librería no se queda nada", () => {
    const l = calcularLiquidacion([item({ subtotal: 500 })], 0);
    expect(l.montoProveedor).toBe(500);
    expect(l.montoLibreria).toBe(0);
  });

  it("con 100% el proveedor no cobra nada", () => {
    const l = calcularLiquidacion([item({ subtotal: 500 })], 100);
    expect(l.montoProveedor).toBe(0);
    expect(l.montoLibreria).toBe(500);
  });

  it("rechaza porcentajes fuera de rango", () => {
    expect(() => calcularLiquidacion([item()], 101)).toThrow(/entre 0 y 100/);
    expect(() => calcularLiquidacion([item()], -1)).toThrow(/entre 0 y 100/);
  });

  it("acepta los numeric de Supabase en texto", () => {
    const l = calcularLiquidacion([item({ subtotal: "110.00" })], 30);
    expect(l.totalVendido).toBe(110);
    expect(l.montoProveedor).toBe(77);
  });
});
