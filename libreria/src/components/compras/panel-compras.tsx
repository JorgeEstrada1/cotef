"use client";

import { useState } from "react";
import { PackagePlus } from "lucide-react";
import type { Fila } from "@/lib/tipos/database";
import type { CompraListada } from "@/server/acciones/compras";
import { formatearBs, formatearFecha } from "@/lib/formato";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { FormularioIngreso } from "./formulario-ingreso";

export function PanelCompras({
  compras, proveedores,
}: {
  compras: CompraListada[];
  proveedores: Fila<"proveedores">[];
}) {
  const [registrando, setRegistrando] = useState(false);

  if (registrando) {
    return <FormularioIngreso proveedores={proveedores} onSalir={() => setRegistrando(false)} />;
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Ingresos de mercadería</h1>
          <p className="text-sm text-muted-foreground">
            Cada ingreso recalcula el costo promedio ponderado y suma stock por el kardex.
          </p>
        </div>
        <Button onClick={() => setRegistrando(true)}>
          <PackagePlus /> Registrar ingreso
        </Button>
      </header>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Unidades</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {compras.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Todavía no registraste ningún ingreso de mercadería.
                </TableCell>
              </TableRow>
            )}

            {compras.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="tabular">{formatearFecha(c.fecha)}</TableCell>
                <TableCell>{c.proveedor ?? <span className="text-muted-foreground">—</span>}</TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {c.numero_documento ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={c.tipo === "consignacion" ? "outline" : "secondary"}>
                    {c.tipo === "consignacion" ? "Consignación" : "Compra"}
                  </Badge>
                </TableCell>
                <TableCell className="tabular text-right">{c.cantidad_items}</TableCell>
                <TableCell className="tabular text-right font-semibold">{formatearBs(c.total)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
