"use client";

import { useState, useTransition } from "react";
import { Loader2, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { Fila } from "@/lib/tipos/database";
import { buscarClientes, crearCliente } from "@/server/acciones/ventas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

export function DialogoCliente({
  onElegir, onCerrar,
}: {
  onElegir: (cliente: Fila<"clientes">) => void;
  onCerrar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<Fila<"clientes">[]>([]);
  const [buscando, buscar] = useTransition();
  const [creando, setCreando] = useState(false);
  const [nuevo, setNuevo] = useState({ nombre: "", documento: "", telefono: "" });
  const [guardando, guardar] = useTransition();

  function lanzarBusqueda(valor: string) {
    setTexto(valor);
    if (valor.trim().length < 2) {
      setResultados([]);
      return;
    }
    buscar(async () => setResultados(await buscarClientes(valor)));
  }

  function altaCliente() {
    guardar(async () => {
      const r = await crearCliente(nuevo);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Cliente dado de alta.");
      onElegir(r.datos);
    });
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{creando ? "Nuevo cliente" : "Buscar cliente"}</DialogTitle>
          <DialogDescription>
            {creando
              ? "Con el documento se puede emitir factura después."
              : "Buscá por nombre, CI o NIT."}
          </DialogDescription>
        </DialogHeader>

        {creando ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="c-nombre">Nombre</Label>
              <Input
                id="c-nombre" autoFocus value={nuevo.nombre}
                onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="c-doc">CI o NIT</Label>
                <Input
                  id="c-doc" value={nuevo.documento}
                  onChange={(e) => setNuevo({ ...nuevo, documento: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="c-tel">Teléfono</Label>
                <Input
                  id="c-tel" value={nuevo.telefono}
                  onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })}
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setCreando(false)}>
                Volver a buscar
              </Button>
              <Button
                className="flex-1"
                onClick={altaCliente}
                disabled={guardando || nuevo.nombre.trim() === ""}
              >
                {guardando && <Loader2 className="animate-spin" />}
                Dar de alta
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
              <Input
                autoFocus value={texto} className="pl-9"
                placeholder="Nombre, CI o NIT"
                onChange={(e) => lanzarBusqueda(e.target.value)}
              />
            </div>

            <ul className="max-h-64 overflow-y-auto rounded-md border border-border">
              {buscando && (
                <li className="px-3 py-6 text-center text-sm text-muted-foreground">Buscando…</li>
              )}

              {!buscando && resultados.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {texto.trim().length < 2
                    ? "Escribí al menos dos letras."
                    : "Ningún cliente coincide."}
                </li>
              )}

              {resultados.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => onElegir(c)}
                    className="w-full border-b border-border px-3 py-2 text-left last:border-b-0 hover:bg-accent"
                  >
                    <div className="font-medium">{c.nombre}</div>
                    <div className="text-xs text-muted-foreground">
                      {[c.documento, c.telefono].filter(Boolean).join(" · ") || "Sin datos de contacto"}
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            <Button
              variant="outline"
              onClick={() => { setCreando(true); setNuevo({ ...nuevo, nombre: texto }); }}
            >
              <UserPlus /> Cliente nuevo
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
