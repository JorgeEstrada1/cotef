import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useCarrito } from "./use-carrito";
import type { Fila } from "@/lib/tipos/database";

const producto = (p: Partial<Fila<"productos">> = {}): Fila<"productos"> =>
  ({
    id: "p1", tipo: "libro", sku: "LIB-00001", isbn: "9788437604947",
    titulo: "Cien años de soledad", autor: "García Márquez", editorial: null,
    anio_edicion: null, idioma: "es", categoria_id: null, descripcion: null,
    imagen_url: null, ubicacion: null, costo_promedio: 62, precio_venta: 120,
    stock: 5, stock_minimo: 2, en_consignacion: false, proveedor_consignacion_id: null,
    activo: true, creado_en: "", actualizado_en: "", ...p,
  }) as Fila<"productos">;

describe("useCarrito", () => {
  it("agrega un producto y calcula el total", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto()); });

    expect(result.current.lineas).toHaveLength(1);
    expect(result.current.totales.total).toBe(120);
  });

  it("suma cantidad si el producto ya está en el carrito", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto()); });
    act(() => { result.current.agregar(producto()); });

    expect(result.current.lineas).toHaveLength(1);
    expect(result.current.lineas[0].cantidad).toBe(2);
    expect(result.current.totales.total).toBe(240);
  });

  it("congela el costo del producto al agregarlo (regla 6.4)", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto({ costo_promedio: 62 })); });

    expect(result.current.lineas[0].costoUnitario).toBe(62);
    expect(result.current.totales.gananciaBruta).toBe(58);
  });

  it("no deja pasar del stock disponible", () => {
    const { result } = renderHook(() => useCarrito());
    let ultimo: { ok: boolean; motivo?: string } = { ok: true };

    act(() => { result.current.agregar(producto({ stock: 1 })); });
    act(() => { ultimo = result.current.agregar(producto({ stock: 1 })); });

    expect(ultimo.ok).toBe(false);
    expect(ultimo.motivo).toMatch(/quedan 1/);
    expect(result.current.lineas[0].cantidad).toBe(1);
  });

  it("avisa distinto cuando no queda nada", () => {
    const { result } = renderHook(() => useCarrito());
    let r: { ok: boolean; motivo?: string } = { ok: true };
    act(() => { r = result.current.agregar(producto({ stock: 0 })); });

    expect(r.ok).toBe(false);
    expect(r.motivo).toMatch(/No queda stock/);
  });

  it("deja pasar del stock si el admin lo autorizó (regla 6.2)", () => {
    const { result } = renderHook(() => useCarrito(true));
    let r: { ok: boolean } = { ok: false };
    act(() => { r = result.current.agregar(producto({ stock: 0 })); });

    expect(r.ok).toBe(true);
    expect(result.current.lineas).toHaveLength(1);
  });

  it("quitar la última unidad saca la línea del carrito", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto()); });
    act(() => { result.current.cambiarCantidad("p1", 0); });

    expect(result.current.lineas).toHaveLength(0);
  });

  it("topa el descuento de línea al precio de la línea", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto({ precio_venta: 100 })); });
    act(() => { result.current.cambiarDescuentoLinea("p1", 500); });

    expect(result.current.lineas[0].descuento).toBe(100);
    expect(result.current.totales.total).toBe(0);
  });

  it("topa el descuento global al subtotal", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto({ precio_venta: 100 })); });
    act(() => { result.current.setDescuentoGlobal(500); });

    expect(result.current.descuentoGlobal).toBe(100);
    expect(result.current.totales.total).toBe(0);
  });

  it("limpiar vacía el carrito y el descuento", () => {
    const { result } = renderHook(() => useCarrito());
    act(() => { result.current.agregar(producto()); });
    act(() => { result.current.setDescuentoGlobal(10); });
    act(() => { result.current.limpiar(); });

    expect(result.current.lineas).toHaveLength(0);
    expect(result.current.descuentoGlobal).toBe(0);
    expect(result.current.totales.total).toBe(0);
  });
});
