"use client";

import { CloudUpload, Loader2, Wifi, WifiOff } from "lucide-react";
import { useConexion } from "@/hooks/use-conexion";
import { cn } from "@/lib/utils";

/** Estado de conexión y ventas sin sincronizar, siempre visible (§7). */
export function IndicadorConexion() {
  const { enLinea, pendientes, sincronizando, sincronizar } = useConexion();

  if (!enLinea) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-destructive/10 px-2 py-1 text-xs font-semibold text-destructive">
        <WifiOff className="size-3.5" />
        Sin internet
        {pendientes > 0 && <span className="tabular">· {pendientes} por enviar</span>}
      </span>
    );
  }

  if (pendientes > 0) {
    return (
      <button
        onClick={sincronizar}
        disabled={sincronizando}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md bg-warning/15 px-2 py-1 text-xs font-semibold text-warning-foreground",
          "hover:bg-warning/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        {sincronizando ? <Loader2 className="size-3.5 animate-spin" /> : <CloudUpload className="size-3.5" />}
        <span className="tabular">{pendientes}</span>
        {sincronizando ? "enviando…" : "por sincronizar"}
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground">
      <Wifi className="size-3.5 text-success" />
      <span className="hidden sm:inline">En línea</span>
    </span>
  );
}
