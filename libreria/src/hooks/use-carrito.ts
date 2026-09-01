"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { calcularTotales, type LineaCarrito, type TotalesVenta } from "@/lib/negocio/totales-venta";
import { aNumero } from "@/lib/negocio/dinero";
import type { Fila } from "@/lib/tipos/database";

export type EstadoCarrito = {
  lineas: LineaCarrito[];
  descuentoGlobal: number;
  totales: TotalesVenta;
  agregar: (producto: Fila<"productos">, cantidad?: number) => { ok: boolean; motivo?: string };
  cambiarCantidad: (productoId: string, cantidad: number) => void;
  cambiarDescuentoLinea: (productoId: string, descuento: number) => void;
  quitar: (productoId: string) => void;
  setDescuentoGlobal: (monto: number) => void;
  limpiar: () => void;
};

/**
 * Carrito del POS.
 *
 * El nombre lleva prefijo `use` y no `usar` porque React lo exige: el linter
 * y el compilador identifican los hooks por ese prefijo.
 *
 * El costo unitario se copia del producto al agregarlo y ya no se toca:
 * es el que viajará a `venta_items` para congelar el margen (regla 6.4).
 */
export function useCarrito(permitirStockNegativo = false): EstadoCarrito {
  const [lineas, setLineas] = useState<LineaCarrito[]>([]);
  const [descuentoGlobal, setDescuentoGlobalEstado] = useState(0);

  // `agregar` tiene que decir en el acto si aceptó el producto, para que el
  // POS avise por qué no entró. Leerlo desde el updater de setLineas no
  // sirve: React lo ejecuta después, y la respuesta llegaría siempre "ok".
  // La referencia mantiene el carrito disponible de forma síncrona.
  const lineasRef = useRef<LineaCarrito[]>([]);

  const aplicar = useCallback((nuevas: LineaCarrito[]) => {
    lineasRef.current = nuevas;
    setLineas(nuevas);
  }, []);

  const agregar = useCallback(
    (producto: Fila<"productos">, cantidad = 1) => {
      const actuales = lineasRef.current;
      const existente = actuales.find((l) => l.productoId === producto.id);
      const nuevaCantidad = (existente?.cantidad ?? 0) + cantidad;

      if (!permitirStockNegativo && nuevaCantidad > producto.stock) {
        return {
          ok: false,
          motivo:
            producto.stock <= 0
              ? `No queda stock de "${producto.titulo}".`
              : `De "${producto.titulo}" quedan ${producto.stock}.`,
        };
      }

      aplicar(
        existente
          ? actuales.map((l) =>
              l.productoId === producto.id ? { ...l, cantidad: nuevaCantidad } : l,
            )
          : [
              ...actuales,
              {
                productoId: producto.id,
                titulo: producto.titulo,
                precioUnitario: aNumero(producto.precio_venta),
                // Congelado acá: es el costo que viajará a venta_items (regla 6.4).
                costoUnitario: aNumero(producto.costo_promedio),
                cantidad,
                descuento: 0,
                stockDisponible: producto.stock,
              },
            ],
      );

      return { ok: true };
    },
    [permitirStockNegativo, aplicar],
  );

  const cambiarCantidad = useCallback(
    (productoId: string, cantidad: number) => {
      aplicar(
        cantidad <= 0
          ? lineasRef.current.filter((l) => l.productoId !== productoId)
          : lineasRef.current.map((l) => (l.productoId === productoId ? { ...l, cantidad } : l)),
      );
    },
    [aplicar],
  );

  const cambiarDescuentoLinea = useCallback(
    (productoId: string, descuento: number) => {
      aplicar(
        lineasRef.current.map((l) =>
          l.productoId === productoId
            ? { ...l, descuento: Math.max(0, Math.min(descuento, l.precioUnitario * l.cantidad)) }
            : l,
        ),
      );
    },
    [aplicar],
  );

  const quitar = useCallback(
    (productoId: string) => {
      aplicar(lineasRef.current.filter((l) => l.productoId !== productoId));
    },
    [aplicar],
  );

  const limpiar = useCallback(() => {
    aplicar([]);
    setDescuentoGlobalEstado(0);
  }, [aplicar]);

  const totales = useMemo(() => calcularTotales(lineas, descuentoGlobal), [lineas, descuentoGlobal]);

  const setDescuentoGlobal = useCallback((monto: number) => {
    const subtotal = calcularTotales(lineasRef.current, 0).subtotal;
    setDescuentoGlobalEstado(Math.max(0, Math.min(monto, subtotal)));
  }, []);

  return {
    lineas, descuentoGlobal, totales,
    agregar, cambiarCantidad, cambiarDescuentoLinea, quitar, setDescuentoGlobal, limpiar,
  };
}
