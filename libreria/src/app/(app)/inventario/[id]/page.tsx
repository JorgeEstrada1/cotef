import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirSesion } from "@/lib/supabase/sesion";
import { formatearBs, formatearFechaHora } from "@/lib/formato";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DialogoAjuste } from "@/components/inventario/dialogo-ajuste";

const ETIQUETA_MOVIMIENTO: Record<string, string> = {
  ingreso: "Ingreso",
  venta: "Venta",
  ajuste: "Ajuste",
  devolucion_cliente: "Devolución de cliente",
  devolucion_proveedor: "Devolución a proveedor",
  merma: "Merma",
  anulacion_venta: "Anulación de venta",
};

export default async function PaginaKardex({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await exigirSesion();
  const { id } = await params;
  const supabase = await crearClienteServidor();

  const { data: producto } = await supabase.from("productos").select("*").eq("id", id).single();
  if (!producto) notFound();

  const { data: movimientos } = await supabase
    .from("movimientos_inventario")
    .select("*")
    .eq("producto_id", id)
    .order("creado_en", { ascending: false })
    .limit(200);

  const kardex = movimientos ?? [];

  // El kardex tiene que cuadrar con el stock (criterio de aceptación del brief).
  // Si no cuadra hay que verlo, no esconderlo.
  const sumaKardex = kardex.reduce((s, m) => s + m.cantidad, 0);
  const kardexCompleto = kardex.length < 200;
  const cuadra = !kardexCompleto || sumaKardex === producto.stock;

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
          <Link href="/inventario"><ArrowLeft /> Volver al inventario</Link>
        </Button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{producto.titulo}</h1>
            <p className="text-sm text-muted-foreground">
              {producto.autor ? `${producto.autor} · ` : ""}
              <span className="font-mono">{producto.isbn ?? producto.sku}</span>
            </p>
          </div>

          {sesion.rol === "admin" && (
            <DialogoAjuste productoId={producto.id} titulo={producto.titulo} stockActual={producto.stock} />
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Stock actual" valor={String(producto.stock)} pie={`mínimo ${producto.stock_minimo}`} />
        <Dato titulo="Precio de venta" valor={formatearBs(producto.precio_venta)} />
        {sesion.rol === "admin" && (
          <>
            <Dato titulo="Costo promedio" valor={formatearBs(producto.costo_promedio)} />
            <Dato
              titulo="Valor en stock"
              valor={formatearBs(Number(producto.costo_promedio) * producto.stock)}
              pie={producto.en_consignacion ? "en consignación, no es capital propio" : "capital inmovilizado"}
            />
          </>
        )}
      </div>

      {!cuadra && (
        <Alert variant="destructive">
          <AlertDescription>
            El kardex suma {sumaKardex} pero el stock dice {producto.stock}. Avisá al administrador:
            algo modificó el stock sin pasar por un movimiento.
          </AlertDescription>
        </Alert>
      )}

      <div>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Kardex
        </h2>

        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Movimiento</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">Stock después</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {kardex.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    Este producto todavía no tuvo movimientos.
                  </TableCell>
                </TableRow>
              )}

              {kardex.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="tabular text-muted-foreground">
                    {formatearFechaHora(m.creado_en)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.cantidad > 0 ? "secondary" : "outline"}>
                      {ETIQUETA_MOVIMIENTO[m.tipo] ?? m.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-72 whitespace-normal text-muted-foreground">
                    {m.motivo ?? "—"}
                  </TableCell>
                  <TableCell
                    className={`tabular text-right font-semibold ${m.cantidad > 0 ? "text-success" : "text-destructive"}`}
                  >
                    {m.cantidad > 0 ? "+" : ""}{m.cantidad}
                  </TableCell>
                  <TableCell className="tabular text-right">{m.stock_resultante}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {!kardexCompleto && (
          <p className="mt-2 text-xs text-muted-foreground">
            Se muestran los últimos 200 movimientos.
          </p>
        )}
      </div>
    </div>
  );
}

function Dato({ titulo, valor, pie }: { titulo: string; valor: string; pie?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</div>
      <div className="tabular mt-0.5 text-2xl font-semibold tracking-tight">{valor}</div>
      {pie && <div className="text-xs text-muted-foreground">{pie}</div>}
    </div>
  );
}
