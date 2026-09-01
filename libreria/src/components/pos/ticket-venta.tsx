"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import type { Fila, MetodoPago } from "@/lib/tipos/database";
import { formatearFechaHora, formatearNumero } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

export type DatosTicket = {
  numero: number | null;
  fecha: string;
  lineas: {
    titulo: string;
    cantidad: number;
    precioUnitario: number;
    descuento: number;
    subtotal: number;
  }[];
  subtotal: number;
  descuento: number;
  total: number;
  metodoPago: MetodoPago;
  montoRecibido: number | null;
  cambio: number | null;
  cliente: string | null;
  documentoCliente: string | null;
  cajero: string;
  pendienteDeSincronizar: boolean;
  configuracion: Fila<"configuracion"> | null;
};

const NOMBRE_METODO: Record<MetodoPago, string> = {
  efectivo: "EFECTIVO",
  qr: "QR",
  tarjeta: "TARJETA",
  transferencia: "TRANSFERENCIA",
  mixto: "MIXTO",
};

/**
 * Ticket para impresora térmica de 80 mm.
 *
 * Se imprime con el diálogo del navegador y las reglas `@media print` de
 * globals.css, que dejan visible sólo `#ticket` en un ancho de 72 mm. Así
 * funciona con cualquier térmica que tenga driver, sin instalar nada en el
 * mostrador ni hablar ESC/POS por USB.
 */
export function TicketVenta({ datos, onCerrar }: { datos: DatosTicket; onCerrar: () => void }) {
  const c = datos.configuracion;

  // El cajero espera imprimir; le ahorramos un clic.
  useEffect(() => {
    const t = setTimeout(() => window.print(), 250);
    return () => clearTimeout(t);
  }, []);

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {datos.numero ? `Venta #${datos.numero}` : "Venta guardada en el equipo"}
          </DialogTitle>
        </DialogHeader>

        <div
          id="ticket"
          className="mx-auto w-[280px] bg-white px-3 py-4 font-mono text-[11px] leading-relaxed text-black"
        >
          <div className="text-center font-semibold uppercase">
            {c?.nombre_libreria ?? "Librería"}
          </div>
          {c?.nit && <div className="text-center">NIT {c.nit}</div>}
          {c?.direccion && <div className="text-center">{c.direccion}</div>}
          {c?.telefono && <div className="text-center">Tel. {c.telefono}</div>}

          <Corte />

          <Fila izq="Venta" der={datos.numero ? `#${datos.numero}` : "sin enviar"} />
          <Fila izq="Fecha" der={formatearFechaHora(datos.fecha)} />
          <Fila izq="Cajero" der={datos.cajero} />
          {datos.cliente && <Fila izq="Cliente" der={datos.cliente} />}
          {datos.documentoCliente && <Fila izq="CI/NIT" der={datos.documentoCliente} />}

          <Corte />

          {datos.lineas.map((l, i) => (
            <div key={i} className="mt-1">
              <div>{l.titulo}</div>
              <Fila
                izq={`${l.cantidad} x ${formatearNumero(l.precioUnitario)}`}
                der={formatearNumero(l.subtotal)}
              />
              {l.descuento > 0 && <Fila izq="  descuento" der={`-${formatearNumero(l.descuento)}`} />}
            </div>
          ))}

          <Corte />

          {datos.descuento > 0 && (
            <>
              <Fila izq="Subtotal" der={formatearNumero(datos.subtotal)} />
              <Fila izq="Descuento" der={`-${formatearNumero(datos.descuento)}`} />
            </>
          )}
          <div className="text-[13px] font-semibold">
            <Fila izq="TOTAL" der={`Bs ${formatearNumero(datos.total)}`} />
          </div>

          <Fila izq="Pago" der={NOMBRE_METODO[datos.metodoPago]} />
          {datos.metodoPago === "efectivo" && datos.montoRecibido !== null && (
            <>
              <Fila izq="Efectivo" der={formatearNumero(datos.montoRecibido)} />
              <Fila izq="Cambio" der={formatearNumero(datos.cambio ?? 0)} />
            </>
          )}

          <Corte />

          <div className="text-center">{c?.mensaje_ticket ?? "¡Gracias por su compra!"}</div>
          {datos.pendienteDeSincronizar && (
            <div className="mt-2 text-center">* pendiente de sincronizar *</div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCerrar}>Cerrar</Button>
          <Button onClick={() => window.print()}>
            <Printer /> Imprimir de nuevo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Fila({ izq, der }: { izq: string; der: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="whitespace-pre">{izq}</span>
      <span className="whitespace-nowrap">{der}</span>
    </div>
  );
}

function Corte() {
  return <div className="my-1.5 border-t border-dashed border-neutral-400" />;
}
