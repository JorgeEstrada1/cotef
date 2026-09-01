"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import type { Fila } from "@/lib/tipos/database";
import { formatearBs } from "@/lib/formato";
import { calcularMargen } from "@/lib/negocio/costo-promedio";
import { aNumero } from "@/lib/negocio/dinero";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { DialogoProducto } from "./dialogo-producto";

type Props = {
  productos: Fila<"productos">[];
  categorias: Fila<"categorias">[];
  proveedores: Fila<"proveedores">[];
  esAdmin: boolean;
};

type FiltroStock = "todos" | "bajo" | "sin" | "consignacion";

export function TablaInventario({ productos, categorias, proveedores, esAdmin }: Props) {
  const [texto, setTexto] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [filtroStock, setFiltroStock] = useState<FiltroStock>("todos");
  const [editando, setEditando] = useState<Fila<"productos"> | null>(null);
  const [creando, setCreando] = useState(false);

  const visibles = useMemo(() => {
    const busqueda = texto.trim().toLowerCase();

    return productos.filter((p) => {
      if (busqueda) {
        const coincide =
          p.titulo.toLowerCase().includes(busqueda) ||
          p.autor?.toLowerCase().includes(busqueda) ||
          p.sku.toLowerCase().includes(busqueda) ||
          p.isbn?.includes(busqueda);
        if (!coincide) return false;
      }
      if (categoria !== "todas" && p.categoria_id !== categoria) return false;

      switch (filtroStock) {
        case "bajo": return p.stock <= p.stock_minimo && p.stock > 0;
        case "sin": return p.stock <= 0;
        case "consignacion": return p.en_consignacion;
        default: return true;
      }
    });
  }, [productos, texto, categoria, filtroStock]);

  const nombreCategoria = (id: string | null) =>
    categorias.find((c) => c.id === id)?.nombre ?? "—";

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Inventario</h1>
          <p className="text-sm text-muted-foreground">
            {visibles.length === productos.length
              ? `${productos.length} productos en catálogo`
              : `${visibles.length} de ${productos.length} productos`}
          </p>
        </div>

        {esAdmin && (
          <Button onClick={() => setCreando(true)}>
            <Plus /> Nuevo producto
          </Button>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Título, autor, ISBN o código…"
            className="pl-9"
            aria-label="Buscar en el inventario"
          />
        </div>

        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Categoría" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las categorías</SelectItem>
            {categorias.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filtroStock} onValueChange={(v) => setFiltroStock(v as FiltroStock)}>
          <SelectTrigger className="w-44">
            <SlidersHorizontal className="size-4 opacity-60" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todo el stock</SelectItem>
            <SelectItem value="bajo">Bajo el mínimo</SelectItem>
            <SelectItem value="sin">Sin stock</SelectItem>
            <SelectItem value="consignacion">En consignación</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>ISBN / Código</TableHead>
              <TableHead>Categoría</TableHead>
              {esAdmin && <TableHead className="text-right">Costo</TableHead>}
              <TableHead className="text-right">Precio</TableHead>
              {esAdmin && <TableHead className="text-right">Margen</TableHead>}
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>

          <TableBody>
            {visibles.length === 0 && (
              <TableRow>
                <TableCell colSpan={esAdmin ? 9 : 6} className="py-10 text-center text-muted-foreground">
                  {productos.length === 0
                    ? "Todavía no hay productos. Empezá dando de alta el primero."
                    : "Ningún producto coincide con esos filtros."}
                </TableCell>
              </TableRow>
            )}

            {visibles.map((p) => {
              const sinStock = p.stock <= 0;
              const bajo = !sinStock && p.stock <= p.stock_minimo;

              return (
                <TableRow key={p.id}>
                  <TableCell className="tit-celda max-w-72 whitespace-normal">
                    <div className="font-medium leading-tight">{p.titulo}</div>
                    {p.autor && <div className="text-xs text-muted-foreground">{p.autor}</div>}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {p.isbn ?? p.sku}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{nombreCategoria(p.categoria_id)}</TableCell>
                  {esAdmin && (
                    <TableCell className="tabular text-right">{formatearBs(p.costo_promedio)}</TableCell>
                  )}
                  <TableCell className="tabular text-right font-medium">{formatearBs(p.precio_venta)}</TableCell>
                  {esAdmin && (
                    <TableCell className="tabular text-right text-muted-foreground">
                      {calcularMargen(aNumero(p.precio_venta), aNumero(p.costo_promedio)).toFixed(0)}%
                    </TableCell>
                  )}
                  <TableCell className="tabular text-right font-semibold">{p.stock}</TableCell>
                  <TableCell>
                    {p.en_consignacion ? (
                      <Badge variant="outline">Consignación</Badge>
                    ) : sinStock ? (
                      <Badge variant="destructive">Sin stock</Badge>
                    ) : bajo ? (
                      <Badge variant="warning">Bajo mínimo</Badge>
                    ) : (
                      <Badge variant="secondary">Normal</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/inventario/${p.id}`}>Kardex</Link>
                      </Button>
                      {esAdmin && (
                        <Button variant="ghost" size="sm" onClick={() => setEditando(p)}>
                          Editar
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {esAdmin && (creando || editando) && (
        <DialogoProducto
          producto={editando}
          categorias={categorias}
          proveedores={proveedores}
          onCerrar={() => { setCreando(false); setEditando(null); }}
        />
      )}
    </div>
  );
}
