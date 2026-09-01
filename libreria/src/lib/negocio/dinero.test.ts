import { describe, expect, it } from "vitest";
import { aNumero, multiplicar, porcentaje, redondear, sumar } from "./dinero";

describe("redondear", () => {
  it("redondea a dos decimales", () => {
    expect(redondear(1.234)).toBe(1.23);
    expect(redondear(1.235)).toBe(1.24);
  });

  it("resuelve el caso clásico 1.005", () => {
    // En binario 1.005 cae apenas por debajo y Math.round daría 1.00.
    expect(redondear(1.005)).toBe(1.01);
  });

  it("redondea negativos por magnitud, sin sesgo", () => {
    expect(redondear(-1.235)).toBe(-1.24);
  });

  it("convierte lo no finito en cero en vez de propagar NaN", () => {
    expect(redondear(NaN)).toBe(0);
    expect(redondear(Infinity)).toBe(0);
  });
});

describe("sumar", () => {
  it("no arrastra el error de punto flotante", () => {
    expect(sumar(0.1, 0.2)).toBe(0.3);
  });

  it("suma cien centavos sin desviarse", () => {
    expect(sumar(...Array(100).fill(0.01))).toBe(1);
  });

  it("sin argumentos da cero", () => {
    expect(sumar()).toBe(0);
  });
});

describe("multiplicar", () => {
  it("redondea el producto", () => {
    expect(multiplicar(33.33, 3)).toBe(99.99);
    expect(multiplicar(0.1, 3)).toBe(0.3);
  });
});

describe("porcentaje", () => {
  it("calcula el corte", () => {
    expect(porcentaje(1000, 30)).toBe(300);
    expect(porcentaje(333.33, 33)).toBe(110);
  });

  it("un porcentaje inválido da cero, no NaN", () => {
    expect(porcentaje(1000, NaN)).toBe(0);
  });
});

describe("aNumero", () => {
  it("convierte los numeric que Supabase manda como texto", () => {
    expect(aNumero("120.50")).toBe(120.5);
  });

  it("trata null, undefined y vacío como cero", () => {
    expect(aNumero(null)).toBe(0);
    expect(aNumero(undefined)).toBe(0);
    expect(aNumero("")).toBe(0);
  });

  it("no propaga texto no numérico", () => {
    expect(aNumero("abc")).toBe(0);
  });
});
