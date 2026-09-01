import { describe, expect, it } from "vitest";
import { esquemaProducto, generarSku, isbnValido, normalizarIsbn } from "./producto";

describe("isbnValido", () => {
  it("acepta ISBN-13 reales", () => {
    expect(isbnValido("9788437604947")).toBe(true);  // Cien años de soledad
    expect(isbnValido("9788420471839")).toBe(true);  // Rayuela
  });

  it("acepta ISBN-13 con guiones y espacios", () => {
    expect(isbnValido("978-84-376-0494-7")).toBe(true);
    expect(isbnValido("978 84 376 0494 7")).toBe(true);
  });

  it("rechaza un ISBN-13 con un dígito mal tecleado", () => {
    // El último dígito verificador ya no cuadra.
    expect(isbnValido("9788437604948")).toBe(false);
  });

  it("acepta ISBN-10, incluido el que termina en X", () => {
    expect(isbnValido("8437604494")).toBe(true);  // Cien años de soledad, edición vieja
    expect(isbnValido("155860832X")).toBe(true);  // verificador X
  });

  it("rechaza largos que no son 10 ni 13", () => {
    expect(isbnValido("123456")).toBe(false);
    expect(isbnValido("97884376049471")).toBe(false);
    expect(isbnValido("")).toBe(false);
  });

  it("rechaza texto que no es un ISBN", () => {
    expect(isbnValido("no-es-un-isbn")).toBe(false);
  });
});

describe("normalizarIsbn", () => {
  it("deja sólo dígitos y la X final", () => {
    expect(normalizarIsbn("978-84-376-0494-7")).toBe("9788437604947");
    expect(normalizarIsbn("155860832x")).toBe("155860832X");
  });
});

describe("esquemaProducto", () => {
  const base = {
    tipo: "libro" as const,
    sku: "LIB-00001",
    isbn: "9788437604947",
    titulo: "Cien años de soledad",
    precio_venta: 120,
  };

  it("acepta un libro bien formado", () => {
    expect(esquemaProducto.safeParse(base).success).toBe(true);
  });

  it("convierte el ISBN vacío en null en vez de guardar cadena vacía", () => {
    // La base tiene `check (isbn <> '')`: una cadena vacía la haría fallar.
    const r = esquemaProducto.safeParse({ ...base, isbn: "" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.isbn).toBeNull();
  });

  it("rechaza un ISBN con dígito verificador incorrecto", () => {
    const r = esquemaProducto.safeParse({ ...base, isbn: "9788437604948" });
    expect(r.success).toBe(false);
  });

  it("no deja ponerle ISBN a un artículo de papelería", () => {
    const r = esquemaProducto.safeParse({ ...base, tipo: "articulo", isbn: "9788437604947" });
    expect(r.success).toBe(false);
  });

  it("exige proveedor cuando el producto está en consignación", () => {
    const r = esquemaProducto.safeParse({ ...base, en_consignacion: true });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.path.includes("proveedor_consignacion_id"))).toBe(true);
    }
  });

  it("rechaza precio negativo", () => {
    expect(esquemaProducto.safeParse({ ...base, precio_venta: -1 }).success).toBe(false);
  });

  it("rechaza título vacío", () => {
    expect(esquemaProducto.safeParse({ ...base, titulo: "   " }).success).toBe(false);
  });

  it("rechaza un año de edición en el futuro lejano", () => {
    expect(esquemaProducto.safeParse({ ...base, anio_edicion: 2500 }).success).toBe(false);
  });
});

describe("generarSku", () => {
  it("usa prefijo según el tipo y rellena con ceros", () => {
    expect(generarSku("libro", 7)).toBe("LIB-00007");
    expect(generarSku("articulo", 142)).toBe("ART-00142");
  });
});
