"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Loader2, LockOpen, Wallet } from "lucide-react";
import { toast } from "sonner";
import type { CajaConResumen } from "@/server/acciones/caja";
import { abrirCaja } from "@/server/acciones/caja";
import type { Fila } from "@/lib/tipos/database";
import { formatearBs, formatearFecha, formatearFechaHora, formatearHora } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { DialogoMovimiento } from "./dialogo-movimiento";
import { DialogoCierre } from "./dialogo-cierre";

type Props = {
  abierta: CajaConResumen | null;
  historial: Fila<"cajas">[];
  nombreUsuario: string;
};

export function PanelCaja({ abierta, historial, nombreUsuario }: Props) {
  if (!abierta) return <AperturaCaja nombreUsuario={nombreUsuario} historial={historial} />;

  const { caja, resumen, movimientos, ventas } = abierta;
  const anuladas = ventas.filter((v) => v.estado === "anulada").length;

  return (
    <div className="flex flex-col gap-4 p-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Caja del turno</h1>
          <p className="text-sm text-muted-foreground">
            Abierta el {formatearFechaHora(caja.abierta_en)} con {formatearBs(caja.monto_inicial)}
          </p>
        </div>

        <div className="flex gap-2">
          <DialogoMovimiento tipo="ingreso" />
          <DialogoMovimiento tipo="egreso" />
          <DialogoCierre resumen={resumen} />
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra titulo="Monto inicial" valor={formatearBs(resumen.montoInicial)} pie="con lo que arrancó el turno" />
        <Cifra
          titulo="Ventas en efectivo"
          valor={formatearBs(resumen.ventasEfectivo)}
          pie={`${resumen.cantidadTransacciones} transacciones en total`}
        />
        <Cifra
          titulo="QR, tarjeta y transfer."
          valor={formatearBs(resumen.ventasQr + resumen.ventasTarjeta + resumen.ventasTransferencia)}
          pie="no pasa por el cajón"
        />
        <Cifra
          titulo="Efectivo esperado"
          valor={formatearBs(resumen.efectivoEsperado)}
          pie="contra esto se hace el arqueo"
          destacada
        />
      </div>

      {(resumen.ingresosManuales > 0 || resumen.egresosManuales > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Cifra titulo="Ingresos manuales" valor={formatearBs(resumen.ingresosManuales)} />
          <Cifra titulo="Egresos manuales" valor={`−${formatearBs(resumen.egresosManuales)}`} />
        </div>
      )}

      {movimientos.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Movimientos manuales
          </h2>
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movimientos.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="tabular text-muted-foreground">{formatearHora(m.creado_en)}</TableCell>
                    <TableCell>
                      <Badge variant={m.tipo === "ingreso" ? "secondary" : "outline"}>
                        {m.tipo === "ingreso" ? (
                          <><ArrowDownLeft className="mr-1 inline size-3" />Ingreso</>
                        ) : (
                          <><ArrowUpRight className="mr-1 inline size-3" />Egreso</>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-96 whitespace-normal">{m.motivo}</TableCell>
                    <TableCell
                      className={`tabular text-right font-semibold ${m.tipo === "ingreso" ? "text-success" : "text-destructive"}`}
                    >
                      {m.tipo === "ingreso" ? "+" : "−"}{formatearBs(m.monto)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Ventas del turno {anuladas > 0 && `· ${anuladas} anulada${anuladas > 1 ? "s" : ""}`}
        </h2>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N.º</TableHead>
                <TableHead>Hora</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ventas.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    Todavía no hay ventas en este turno.
                  </TableCell>
                </TableRow>
              )}
              {ventas.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-mono">#{v.numero}</TableCell>
                  <TableCell className="tabular text-muted-foreground">{formatearHora(v.fecha)}</TableCell>
                  <TableCell className="capitalize">{v.metodo_pago}</TableCell>
                  <TableCell className="tabular text-right font-semibold">{formatearBs(v.total)}</TableCell>
                  <TableCell>
                    {v.estado === "anulada"
                      ? <Badge variant="destructive">Anulada</Badge>
                      : <Badge variant="secondary">Completada</Badge>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}

function AperturaCaja({ nombreUsuario, historial }: { nombreUsuario: string; historial: Fila<"cajas">[] }) {
  const router = useRouter();
  const [monto, setMonto] = useState("");
  const [abriendo, iniciar] = useTransition();

  function abrir() {
    const valor = Number(monto.replace(",", "."));
    iniciar(async () => {
      const r = await abrirCaja(valor);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Caja abierta. Ya podés vender.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="mx-auto w-full max-w-md rounded-lg border border-border bg-card p-6">
        <div className="mb-4 grid size-11 place-items-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="size-6" />
        </div>

        <h1 className="text-lg font-semibold">Abrir caja</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hola {nombreUsuario}. Contá el efectivo con el que arrancás el turno; con ese número
          se compara el arqueo al cerrar.
        </p>

        <div className="mt-5 flex flex-col gap-1.5">
          <Label htmlFor="monto">Efectivo inicial (Bs)</Label>
          <Input
            id="monto" inputMode="decimal" autoFocus placeholder="0,00"
            className="tabular h-14 text-2xl font-semibold"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && monto && abrir()}
          />
        </div>

        <Button size="lg" className="mt-4 w-full" onClick={abrir} disabled={abriendo || monto === ""}>
          {abriendo ? <Loader2 className="animate-spin" /> : <LockOpen />}
          Abrir caja
        </Button>

        <p className="mt-3 text-center text-xs text-muted-foreground">
          Sin caja abierta el punto de venta queda bloqueado.
        </p>
      </div>

      {historial.length > 0 && (
        <section className="mx-auto w-full max-w-3xl">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Cierres anteriores
          </h2>
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Esperado</TableHead>
                  <TableHead className="text-right">Contado</TableHead>
                  <TableHead className="text-right">Diferencia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historial.map((c) => {
                  const dif = Number(c.diferencia ?? 0);
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="tabular">{formatearFecha(c.cerrada_en)}</TableCell>
                      <TableCell className="tabular text-right">{formatearBs(c.monto_sistema)}</TableCell>
                      <TableCell className="tabular text-right">{formatearBs(c.monto_declarado)}</TableCell>
                      <TableCell className="text-right">
                        {dif === 0 ? (
                          <Badge variant="success">Cuadrada</Badge>
                        ) : (
                          <Badge variant={dif > 0 ? "warning" : "destructive"}>
                            {dif > 0 ? "+" : "−"}{formatearBs(Math.abs(dif))}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </div>
  );
}

function Cifra({
  titulo, valor, pie, destacada,
}: {
  titulo: string; valor: string; pie?: string; destacada?: boolean;
}) {
  return (
    <div className={`rounded-lg border bg-card p-3 ${destacada ? "border-primary" : "border-border"}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</div>
      <div className={`tabular mt-0.5 text-2xl font-semibold tracking-tight ${destacada ? "text-primary" : ""}`}>
        {valor}
      </div>
      {pie && <div className="text-xs text-muted-foreground">{pie}</div>}
    </div>
  );
}
