"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Fila, TipoCompra } from "@/lib/tipos/database";
import { registrarCompra } from "@/server/acciones/compras";
import { buscarProductos } from "@/server/acciones/productos";
import { calcularCostoPromedio } from "@/lib/negocio/costo-promedio";
import { aNumero, multiplicar, sumar } from "@/lib/negocio/dinero";
import { fechaHoyISO, formatearBs } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type Linea = {
  producto: Fila<"productos">;
  cantidad: number;
  costoUnitario: number;
};

const SIN_PROVEEDOR = "__ninguno__";

export function FormularioIngreso({
  proveedores, onSalir,
}: {
  proveedores: Fila<"proveedores">[];
  onSalir: () => void;
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoCompra>("compra");
  const [proveedorId, setProveedorId] = useState<string>(SIN_PROVEEDOR);
  const [documento, setDocumento] = useState("");
  const [fecha, setFecha] = useState(fechaHoyISO());
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<Fila<"productos">[]>([]);
  const [buscando, buscar] = useTransition();
  const [guardando, guardar] = useTransition();

  const total = sumar(...lineas.map((l) => multiplicar(l.costoUnitario, l.cantidad)));

  function lanzarBusqueda(texto: string) {
    setBusqueda(texto);
    if (texto.trim().length < 2) {
      setResultados([]);
      return;
    }
    buscar(async () => setResultados(await buscarProductos(texto, 8)));
  }

  function agregar(producto: Fila<"productos">) {
    setLineas((actuales) =>
      actuales.some((l) => l.producto.id === producto.id)
        ? actuales.map((l) =>
            l.producto.id === producto.id ? { ...l, cantidad: l.cantidad + 1 } : l,
          )
        : [...actuales, { producto, cantidad: 1, costoUnitario: aNumero(producto.costo_promedio) }],
    );
    setBusqueda("");
    setResultados([]);
  }

  function actualizar(id: string, campos: Partial<Linea>) {
    setLineas((actuales) =>
      actuales.map((l) => (l.producto.id === id ? { ...l, ...campos } : l)),
    );
  }

  function registrar() {
    guardar(async () => {
      const r = await registrarCompra({
        proveedor_id: proveedorId === SIN_PROVEEDOR ? null : proveedorId,
        tipo,
        items: lineas.map((l) => ({
          producto_id: l.producto.id,
          cantidad: l.cantidad,
          costo_unitario: l.costoUnitario,
        })),
        numero_documento: documento || null,
        fecha,
        notas: notas || null,
      });

      if (!r.ok) {
        toast.error(r.error);
        return;
      }

      toast.success(`Ingreso registrado por ${formatearBs(r.datos.total)}. El stock ya subió.`);
      router.refresh();
      onSalir();
    });
  }

  const proveedoresVisibles =
    tipo === "consignacion" ? proveedores.filter((p) => p.es_consignacion) : proveedores;

  const listoParaGuardar =
    lineas.length > 0 && (tipo !== "consignacion" || proveedorId !== SIN_PROVEEDOR);

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <Button variant="ghost" size="sm" className="-ml-2 mb-1" onClick={onSalir}>
          <ArrowLeft /> Volver a los ingresos
        </Button>
        <h1 className="text-xl font-semibold tracking-tight">Registrar ingreso</h1>
      </div>

      <div className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tipo-ingreso">Tipo</Label>
          <Select
            value={tipo}
            onValueChange={(v) => {
              setTipo(v as TipoCompra);
              setProveedorId(SIN_PROVEEDOR);
            }}
          >
            <SelectTrigger id="tipo-ingreso"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="compra">Compra en firme</SelectItem>
              <SelectItem value="consignacion">Consignación</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="proveedor-ingreso">Proveedor</Label>
          <Select value={proveedorId} onValueChange={setProveedorId}>
            <SelectTrigger id="proveedor-ingreso">
              <SelectValue placeholder="Elegí el proveedor" />
            </SelectTrigger>
            <SelectContent>
              {tipo === "compra" && <SelectItem value={SIN_PROVEEDOR}>Sin proveedor</SelectItem>}
              {proveedoresVisibles.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="documento">Documento</Label>
          <Input
            id="documento" placeholder="N.º de factura o remito"
            value={documento} onChange={(e) => setDocumento(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fecha">Fecha</Label>
          <Input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
      </div>

      {tipo === "consignacion" && (
        <Alert>
          <AlertDescription>
            Los productos de este ingreso quedan marcados como consignación: no cuentan como
            capital propio y se liquidan al proveedor según el porcentaje acordado.
          </AlertDescription>
        </Alert>
      )}

      <div className="rounded-lg border border-border bg-card p-4">
        <Label htmlFor="buscar-producto">Agregar producto</Label>
        <Input
          id="buscar-producto"
          className="mt-1.5"
          placeholder="ISBN, código o título…"
          value={busqueda}
          onChange={(e) => lanzarBusqueda(e.target.value)}
        />

        {busqueda.trim().length >= 2 && (
          <ul className="mt-2 max-h-56 overflow-y-auto rounded-md border border-border">
            {buscando && (
              <li className="px-3 py-4 text-center text-sm text-muted-foreground">Buscando…</li>
            )}
            {!buscando && resultados.length === 0 && (
              <li className="px-3 py-4 text-center text-sm text-muted-foreground">
                Ningún producto coincide. Dalo de alta primero desde Inventario.
              </li>
            )}
            {resultados.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => agregar(p)}
                  className="flex w-full items-center justify-between gap-4 border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-accent"
                >
                  <span>
                    <span className="font-medium">{p.titulo}</span>
                    <span className="block text-xs text-muted-foreground">
                      <span className="font-mono">{p.isbn ?? p.sku}</span> · stock {p.stock} ·
                      costo {formatearBs(p.costo_promedio)}
                    </span>
                  </span>
                  <Plus className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead className="w-28">Cantidad</TableHead>
              <TableHead className="w-32">Costo unit.</TableHead>
              <TableHead className="text-right">Subtotal</TableHead>
              <TableHead className="text-right">Costo prom. resultante</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>

          <TableBody>
            {lineas.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Buscá arriba los productos que llegaron.
                </TableCell>
              </TableRow>
            )}

            {lineas.map((l) => {
              // Se muestra antes de guardar para que se vea qué va a pasar
              // con el costo. Es la misma fórmula que aplica el servidor.
              const nuevoCosto =
                l.cantidad > 0
                  ? calcularCostoPromedio({
                      stockActual: l.producto.stock,
                      costoActual: l.producto.costo_promedio,
                      cantidadIngreso: l.cantidad,
                      costoIngreso: l.costoUnitario,
                    })
                  : aNumero(l.producto.costo_promedio);

              const costoAnterior = aNumero(l.producto.costo_promedio);

              return (
                <TableRow key={l.producto.id}>
                  <TableCell className="max-w-72 whitespace-normal">
                    <div className="font-medium leading-tight">{l.producto.titulo}</div>
                    <div className="text-xs text-muted-foreground">
                      stock actual {l.producto.stock} · costo {formatearBs(costoAnterior)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number" min="1" className="tabular h-9"
                      value={l.cantidad}
                      onChange={(e) => actualizar(l.producto.id, { cantidad: Number(e.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number" min="0" step="0.01" className="tabular h-9"
                      value={l.costoUnitario}
                      onChange={(e) => actualizar(l.producto.id, { costoUnitario: Number(e.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell className="tabular text-right font-semibold">
                    {formatearBs(multiplicar(l.costoUnitario, l.cantidad))}
                  </TableCell>
                  <TableCell className="tabular text-right">
                    <span className={nuevoCosto !== costoAnterior ? "font-semibold text-primary" : ""}>
                      {formatearBs(nuevoCosto)}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      onClick={() => setLineas((a) => a.filter((x) => x.producto.id !== l.producto.id))}
                      className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Quitar ${l.producto.titulo}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="notas-ingreso">Notas</Label>
          <Textarea
            id="notas-ingreso" rows={2}
            value={notas} onChange={(e) => setNotas(e.target.value)}
          />
        </div>

        <div className="flex items-end gap-4">
          <div className="text-right">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total del ingreso
            </div>
            <div className="tabular text-2xl font-bold tracking-tight">{formatearBs(total)}</div>
          </div>
          <Button size="lg" onClick={registrar} disabled={guardando || !listoParaGuardar}>
            {guardando && <Loader2 className="animate-spin" />}
            Registrar ingreso
          </Button>
        </div>
      </div>
    </div>
  );
}
