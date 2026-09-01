"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { cerrarCaja } from "@/server/acciones/caja";
import { calcularArqueo } from "@/lib/negocio/arqueo-caja";
import type { ResumenCaja } from "@/lib/negocio/arqueo-caja";
import { formatearBs } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

/**
 * Cierre con arqueo (§5.4).
 *
 * El monto esperado se muestra recién DESPUÉS de que el cajero escribe lo
 * que contó. Enseñarlo antes invita a copiarlo, y entonces el arqueo deja
 * de servir para nada.
 */
export function DialogoCierre({ resumen }: { resumen: ResumenCaja }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [declarado, setDeclarado] = useState("");
  const [notas, setNotas] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [cerrando, iniciar] = useTransition();

  const montoDeclarado = Number(declarado.replace(",", "."));
  const valido = declarado !== "" && Number.isFinite(montoDeclarado) && montoDeclarado >= 0;
  const arqueo = valido ? calcularArqueo(montoDeclarado, resumen.efectivoEsperado) : null;

  function cerrar() {
    iniciar(async () => {
      const r = await cerrarCaja(montoDeclarado, notas || undefined);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Caja cerrada. El arqueo quedó guardado.");
      setAbierto(false);
      setDeclarado("");
      setNotas("");
      setConfirmado(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(v) => { setAbierto(v); if (!v) setConfirmado(false); }}
    >
      <DialogTrigger asChild>
        <Button><Lock /> Cerrar caja</Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cerrar caja con arqueo</DialogTitle>
          <DialogDescription>
            Contá el efectivo del cajón y escribí el total. Después te mostramos si cuadra.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="declarado">Efectivo contado (Bs)</Label>
            <Input
              id="declarado" inputMode="decimal" autoFocus placeholder="0,00"
              className="tabular h-14 text-2xl font-semibold"
              value={declarado}
              onChange={(e) => { setDeclarado(e.target.value); setConfirmado(false); }}
            />
          </div>

          {!confirmado && (
            <Button variant="secondary" disabled={!valido} onClick={() => setConfirmado(true)}>
              Comparar con el sistema
            </Button>
          )}

          {confirmado && arqueo && (
            <>
              <Separator />
              <dl className="flex flex-col gap-1.5 text-sm">
                <Fila termino="Monto inicial" valor={formatearBs(resumen.montoInicial)} />
                <Fila termino="Ventas en efectivo" valor={formatearBs(resumen.ventasEfectivo)} />
                {resumen.ingresosManuales > 0 && (
                  <Fila termino="Ingresos manuales" valor={`+${formatearBs(resumen.ingresosManuales)}`} />
                )}
                {resumen.egresosManuales > 0 && (
                  <Fila termino="Egresos manuales" valor={`−${formatearBs(resumen.egresosManuales)}`} />
                )}
                <Separator className="my-1" />
                <Fila termino="Esperado en caja" valor={formatearBs(arqueo.montoSistema)} fuerte />
                <Fila termino="Contaste" valor={formatearBs(arqueo.montoDeclarado)} fuerte />
              </dl>

              <Alert
                variant={arqueo.estado === "cuadrada" ? "success" : arqueo.estado === "sobrante" ? "warning" : "destructive"}
              >
                <AlertDescription>
                  {arqueo.estado === "cuadrada" && "La caja cuadra exactamente."}
                  {arqueo.estado === "sobrante" &&
                    `Sobran ${formatearBs(arqueo.diferencia)}. Puede ser un vuelto que no se dio o una venta sin registrar.`}
                  {arqueo.estado === "faltante" &&
                    `Faltan ${formatearBs(Math.abs(arqueo.diferencia))}. Revisá si hubo un egreso sin registrar antes de cerrar.`}
                </AlertDescription>
              </Alert>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="notas-cierre">
                  Observaciones {arqueo.estado !== "cuadrada" && <span className="text-muted-foreground">(recomendado)</span>}
                </Label>
                <Textarea
                  id="notas-cierre" rows={2}
                  placeholder="Qué explica la diferencia, si la hay"
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
          <Button onClick={cerrar} disabled={cerrando || !confirmado}>
            {cerrando && <Loader2 className="animate-spin" />}
            Cerrar caja
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Fila({ termino, valor, fuerte }: { termino: string; valor: string; fuerte?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={fuerte ? "font-medium" : "text-muted-foreground"}>{termino}</dt>
      <dd className={`tabular ${fuerte ? "font-semibold" : ""}`}>{valor}</dd>
    </div>
  );
}
