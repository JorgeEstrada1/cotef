"use client";

import { useCallback, useEffect, useState } from "react";
import { contarPendientes, sincronizarPendientes } from "@/lib/offline/sincronizacion";

export type EstadoConexion = {
  enLinea: boolean;
  pendientes: number;
  sincronizando: boolean;
  sincronizar: () => Promise<void>;
  refrescarPendientes: () => Promise<void>;
};

/**
 * Estado de conexión y de la cola de ventas.
 *
 * Prefijo `use` por convención de React, igual que useCarrito.
 *
 * `navigator.onLine` sólo sabe si hay interfaz de red, no si Supabase
 * responde. Alcanza para el mostrador: cuando el envío falla igual, la
 * venta se queda en la cola y se reintenta.
 */
export function useConexion(): EstadoConexion {
  const [enLinea, setEnLinea] = useState(true);
  const [pendientes, setPendientes] = useState(0);
  const [sincronizando, setSincronizando] = useState(false);

  const refrescarPendientes = useCallback(async () => {
    setPendientes(await contarPendientes());
  }, []);

  const sincronizar = useCallback(async () => {
    if (sincronizando) return;
    setSincronizando(true);
    try {
      await sincronizarPendientes();
    } finally {
      setSincronizando(false);
      await refrescarPendientes();
    }
  }, [sincronizando, refrescarPendientes]);

  useEffect(() => {
    setEnLinea(navigator.onLine);
    void refrescarPendientes();

    const volvio = () => {
      setEnLinea(true);
      void sincronizar();
    };
    const cayo = () => setEnLinea(false);

    window.addEventListener("online", volvio);
    window.addEventListener("offline", cayo);

    // Red intermitente: reintentamos cada minuto mientras quede algo en cola.
    const reloj = setInterval(() => {
      if (navigator.onLine) void refrescarPendientes();
    }, 60_000);

    return () => {
      window.removeEventListener("online", volvio);
      window.removeEventListener("offline", cayo);
      clearInterval(reloj);
    };
    // `sincronizar` cambia con `sincronizando`; re-suscribirse por eso
    // dispararía sincronizaciones en cadena.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refrescarPendientes]);

  return { enLinea, pendientes, sincronizando, sincronizar, refrescarPendientes };
}
