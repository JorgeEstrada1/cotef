import { aNumero, multiplicar, redondear, sumar } from "./dinero";

export type LineaCarrito = {
  productoId: string;
  titulo: string;
  precioUnitario: number;
  costoUnitario: number;
  cantidad: number;
  /** Descuento en Bs sobre la línea completa, no por unidad. */
  descuento: number;
  stockDisponible: number;
};

export type TotalesVenta = {
  subtotal: number;
  descuentoLineas: number;
  descuentoGlobal: number;
  total: number;
  cantidadArticulos: number;
  costoTotal: number;
  gananciaBruta: number;
};

/**
 * Totales del carrito. Es la misma aritmética que hace `registrar_venta`
 * en PostgreSQL; acá vive para que el POS muestre el total mientras el
 * cajero teclea, sin ida y vuelta al servidor.
 */
export function calcularTotales(lineas: LineaCarrito[], descuentoGlobal = 0): TotalesVenta {
  let subtotal = 0;
  let descuentoLineas = 0;
  let costoTotal = 0;
  let cantidadArticulos = 0;

  for (const l of lineas) {
    const bruto = multiplicar(aNumero(l.precioUnitario), l.cantidad);
    const desc = redondear(aNumero(l.descuento));
    subtotal = sumar(subtotal, redondear(bruto - desc));
    descuentoLineas = sumar(descuentoLineas, desc);
    costoTotal = sumar(costoTotal, multiplicar(aNumero(l.costoUnitario), l.cantidad));
    cantidadArticulos += l.cantidad;
  }

  const global = redondear(aNumero(descuentoGlobal));
  const total = redondear(subtotal - global);

  return {
    subtotal,
    descuentoLineas,
    descuentoGlobal: global,
    total,
    cantidadArticulos,
    costoTotal,
    gananciaBruta: redondear(total - costoTotal),
  };
}

/** Cambio a devolver. Negativo significa que el efectivo no alcanza. */
export function calcularCambio(total: number, montoRecibido: number): number {
  return redondear(aNumero(montoRecibido) - aNumero(total));
}

export type ErrorCarrito = { codigo: string; mensaje: string };

/**
 * Validación previa al cobro. Devuelve la lista de problemas en vez de
 * lanzar, porque el POS los muestra todos juntos y no de a uno.
 */
export function validarCarrito(params: {
  lineas: LineaCarrito[];
  descuentoGlobal?: number;
  metodoPago: string;
  montoRecibido?: number | null;
  hayCajaAbierta: boolean;
  permitirStockNegativo?: boolean;
}): ErrorCarrito[] {
  const errores: ErrorCarrito[] = [];
  const { lineas, metodoPago, hayCajaAbierta } = params;

  if (!hayCajaAbierta) {
    errores.push({ codigo: "sin_caja", mensaje: "No hay una caja abierta. Abrí caja antes de vender." });
  }
  if (lineas.length === 0) {
    errores.push({ codigo: "carrito_vacio", mensaje: "El carrito está vacío." });
  }

  for (const l of lineas) {
    if (l.cantidad <= 0) {
      errores.push({ codigo: "cantidad", mensaje: `La cantidad de "${l.titulo}" debe ser mayor a cero.` });
    }
    const bruto = multiplicar(aNumero(l.precioUnitario), l.cantidad);
    if (redondear(aNumero(l.descuento)) > bruto) {
      errores.push({
        codigo: "descuento_linea",
        mensaje: `El descuento de "${l.titulo}" supera el precio de la línea.`,
      });
    }
    if (!params.permitirStockNegativo && l.cantidad > l.stockDisponible) {
      errores.push({
        codigo: "sin_stock",
        mensaje: `Stock insuficiente de "${l.titulo}": hay ${l.stockDisponible} y se piden ${l.cantidad}.`,
      });
    }
  }

  const { total } = calcularTotales(lineas, params.descuentoGlobal ?? 0);
  if (total < 0) {
    errores.push({ codigo: "descuento_global", mensaje: "El descuento global supera el subtotal." });
  }
  if (metodoPago === "efectivo" && lineas.length > 0) {
    const recibido = aNumero(params.montoRecibido ?? 0);
    if (recibido < total) {
      errores.push({ codigo: "efectivo_insuficiente", mensaje: "El efectivo recibido no cubre el total." });
    }
  }

  return errores;
}

/** Reparte un pago mixto y verifica que cuadre exactamente con el total. */
export function validarPagoMixto(
  pagos: { metodo: string; monto: number }[],
  total: number,
): ErrorCarrito[] {
  const errores: ErrorCarrito[] = [];
  if (pagos.length < 2) {
    errores.push({ codigo: "mixto_incompleto", mensaje: "Un pago mixto necesita al menos dos formas de pago." });
  }
  if (pagos.some((p) => aNumero(p.monto) <= 0)) {
    errores.push({ codigo: "mixto_monto", mensaje: "Cada forma de pago debe tener un monto mayor a cero." });
  }
  const suma = sumar(...pagos.map((p) => aNumero(p.monto)));
  if (suma !== redondear(total)) {
    errores.push({
      codigo: "mixto_descuadre",
      mensaje: `Los pagos suman ${suma} y el total es ${redondear(total)}.`,
    });
  }
  return errores;
}
