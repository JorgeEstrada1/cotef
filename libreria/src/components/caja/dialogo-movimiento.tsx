"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { registrarMovimientoCaja } from "@/server/acciones/caja";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

const TEXTOS = {
  ingreso: {
    titulo: "Registrar ingreso",
    descripcion: "Plata que entra a la caja y no viene de una venta.",
    ejemplo: "Ejemplo: aporte del dueño, cobro de una deuda",
    boton: "Registrar ingreso",
  },
  egreso: {
    titulo: "Registrar egreso",
    descripcion: "Plata que sale de la caja durante el turno.",
    ejemplo: "Ejemplo: taxi al proveedor, compra de insumos, vuelto para el día",
    boton: "Registrar egreso",
  },
} as const;

export function DialogoMovimiento({ tipo }: { tipo: "ingreso" | "egreso" }) {
  const router = useRouter();
  const t = TEXTOS[tipo];
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [guardando, iniciar] = useTransition();

  function guardar() {
    iniciar(async () => {
      const r = await registrarMovimientoCaja({
        tipo,
        monto: Number(monto.replace(",", ".")),
        motivo,
      });

      if (!r.ok) {
        toast.error(r.error);
        return;
      }

      toast.success(`${tipo === "ingreso" ? "Ingreso" : "Egreso"} registrado.`);
      setAbierto(false);
      setMonto("");
      setMotivo("");
      router.refresh();
    });
  }

  const valido = Number(monto.replace(",", ".")) > 0 && motivo.trim().length >= 3;

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline">
          {tipo === "ingreso" ? <ArrowDownLeft /> : <ArrowUpRight />}
          {tipo === "ingreso" ? "Ingreso" : "Egreso"}
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.titulo}</DialogTitle>
          <DialogDescription>{t.descripcion}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="monto-mov">Monto (Bs)</Label>
            <Input
              id="monto-mov" inputMode="decimal" autoFocus placeholder="0,00"
              className="tabular h-12 text-xl font-semibold"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motivo-mov">Motivo</Label>
            <Input
              id="motivo-mov"
              placeholder={t.ejemplo}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && valido && guardar()}
            />
            <p className="text-xs text-muted-foreground">
              Sin motivo el arqueo no se puede explicar después.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setAbierto(false)}>Cancelar</Button>
          <Button onClick={guardar} disabled={guardando || !valido}>
            {guardando && <Loader2 className="animate-spin" />}
            {t.boton}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
