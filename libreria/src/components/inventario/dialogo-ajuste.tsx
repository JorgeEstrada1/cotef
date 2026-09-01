"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Scale } from "lucide-react";
import { toast } from "sonner";
import { ajustarStock } from "@/server/acciones/productos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

/** Ajuste manual de stock. El motivo es obligatorio y queda en el kardex (§5.2). */
export function DialogoAjuste({
  productoId, titulo, stockActual,
}: {
  productoId: string;
  titulo: string;
  stockActual: number;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [contado, setContado] = useState(String(stockActual));
  const [motivo, setMotivo] = useState("");
  const [guardando, iniciar] = useTransition();

  const contadoNumero = Number(contado);
  const diferencia = Number.isFinite(contadoNumero) ? contadoNumero - stockActual : 0;

  function guardar() {
    iniciar(async () => {
      const r = await ajustarStock({
        producto_id: productoId,
        stock_contado: contadoNumero,
        motivo,
      });

      if (!r.ok) {
        toast.error(r.error);
        return;
      }

      toast.success(`Stock ajustado a ${contadoNumero}. Quedó registrado en el kardex.`);
      setAbierto(false);
      setMotivo("");
      router.refresh();
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline"><Scale /> Ajustar stock</Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajustar stock</DialogTitle>
          <DialogDescription>
            «{titulo}». El sistema dice {stockActual}. Escribí cuántos contaste de verdad.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="contado">Stock contado</Label>
            <Input
              id="contado" type="number" min="0" autoFocus
              value={contado}
              onChange={(e) => setContado(e.target.value)}
            />
            {diferencia !== 0 && Number.isFinite(contadoNumero) && (
              <p className={`text-sm font-medium ${diferencia > 0 ? "text-success" : "text-destructive"}`}>
                {diferencia > 0 ? `Sobran ${diferencia}` : `Faltan ${Math.abs(diferencia)}`} respecto al sistema.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motivo">Motivo</Label>
            <Textarea
              id="motivo" rows={3}
              placeholder="Ejemplo: recuento del estante B3, había dos ejemplares dañados"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Queda guardado en el kardex junto con tu nombre y la hora.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando || motivo.trim().length < 3 || diferencia === 0}>
            {guardando && <Loader2 className="animate-spin" />}
            Registrar ajuste
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
