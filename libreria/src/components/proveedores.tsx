"use client";

import { useState, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** Proveedores de contexto de toda la app (TanStack Query + service worker). */
export function Proveedores({ children }: { children: React.ReactNode }) {
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // El mostrador tolera datos de un minuto; lo que no tolera es
            // una pantalla en blanco cada vez que cambia de pestaña.
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Sin service worker el sistema sigue funcionando online. No molestamos.
    });
  }, []);

  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}
