"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { Fila, MetodoPago } from "@/lib/tipos/database";
import { useCarrito } from "@/hooks/use-carrito";
import { useConexion } from "@/hooks/use-conexion";
import { formatearBs } from "@/lib/formato";
import { calcularCambio } from "@/lib/negocio/totales-venta";
import { nuevaClave } from "@/lib/offline/db";
import { guardarPendiente } from "@/lib/offline/sincronizacion";
import { registrarVenta } from "@/server/acciones/ventas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BuscadorProductos } from "./buscador-productos";
import { DialogoCliente } from "./dialogo-cliente";
import { TicketVenta, type DatosTicket } from "./ticket-venta";

const METODOS: { valor: MetodoPago; etiqueta: string }[] = [
  { valor: "efectivo", etiqueta: "Efectivo" },
  { valor: "qr", etiqueta: "QR" },
  { valor: "tarjeta", etiqueta: "Tarjeta" },
  { valor: "transferencia", etiqueta: "Transfer." },
];

type Props = {
  hayCajaAbierta: boolean;
  permitirStockNegativo: boolean;
  configuracion: Fila<"configuracion"> | null;
  nombreCajero: string;
};

export function PuntoDeVenta({
  hayCajaAbierta, permitirStockNegativo, configuracion, nombreCajero,
}: Props) {
  const router = useRouter();
  const carrito = useCarrito(permitirStockNegativo);
  const { enLinea, refrescarPendientes } = useConexion();

  const [metodo, setMetodo] = useState<MetodoPago>("efectivo");
  const [recibido, setRecibido] = useState("");
  const [cliente, setCliente] = useState<Fila<"clientes"> | null>(null);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const [ticket, setTicket] = useState<DatosTicket | null>(null);

  const refBusqueda = useRef<HTMLInputElement>(null);
  const refRecibido = useRef<HTMLInputElement>(null);

  const { totales } = carrito;
  const montoRecibido = Number(recibido.replace(",", ".")) || 0;
  const cambio = calcularCambio(totales.total, montoRecibido);
  const efectivoAlcanza = metodo !== "efectivo" || montoRecibido >= totales.total;
  const puedeCobrar = hayCajaAbierta && carrito.lineas.length > 0 && efectivoAlcanza && !cobrando;

  const cobrar = useCallback(async () => {
    if (!hayCajaAbierta) {
      toast.error("No hay caja abierta. Abrí caja antes de vender.");
      return;
    }
    if (carrito.lineas.length === 0) return;
    if (metodo === "efectivo" && montoRecibido < totales.total) {
      toast.error(`Faltan ${formatearBs(totales.total - montoRecibido)}.`);
      refRecibido.current?.focus();
      return;
    }

    setCobrando(true);

    const clave = nuevaClave();
    const fecha = new Date().toISOString();
    // La cola offline guarda además el título, para poder reimprimir el
    // ticket de una venta que todavía no llegó al servidor.
    const itemsConTitulo = carrito.lineas.map((l) => ({
      producto_id: l.productoId,
      titulo: l.titulo,
      cantidad: l.cantidad,
      precio_unitario: l.precioUnitario,
      descuento: l.descuento,
    }));
    const items = itemsConTitulo.map((i) => ({
      producto_id: i.producto_id,
      cantidad: i.cantidad,
      precio_unitario: i.precio_unitario,
      descuento: i.descuento,
    }));

    const datosTicket: DatosTicket = {
      numero: null,
      fecha,
      lineas: carrito.lineas.map((l) => ({
        titulo: l.titulo, cantidad: l.cantidad, precioUnitario: l.precioUnitario,
        descuento: l.descuento,
        subtotal: l.precioUnitario * l.cantidad - l.descuento,
      })),
      subtotal: totales.subtotal,
      descuento: totales.descuentoGlobal,
      total: totales.total,
      metodoPago: metodo,
      montoRecibido: metodo === "efectivo" ? montoRecibido : null,
      cambio: metodo === "efectivo" ? cambio : null,
      cliente: cliente?.nombre ?? null,
      documentoCliente: cliente?.documento ?? null,
      cajero: nombreCajero,
      pendienteDeSincronizar: false,
      configuracion,
    };

    // Sin internet la venta se guarda en el equipo y sale sola al volver (§7).
    if (!enLinea) {
      try {
        await guardarPendiente({
          clave, fecha, items: itemsConTitulo,
          metodo_pago: metodo,
          pagos: [{ metodo, monto: totales.total }],
          cliente_id: cliente?.id ?? null,
          descuento_global: totales.descuentoGlobal,
          monto_recibido: metodo === "efectivo" ? montoRecibido : null,
          total: totales.total,
          notas: null,
          intentos: 0,
          ultimoError: null,
          creada_en: Date.now(),
        });

        setTicket({ ...datosTicket, pendienteDeSincronizar: true });
        carrito.limpiar();
        setRecibido("");
        setCliente(null);
        await refrescarPendientes();
        toast.success("Venta guardada en el equipo. Se envía sola cuando vuelva internet.");
      } catch {
        toast.error("No se pudo guardar la venta en el equipo. Anotala en papel y avisá.");
      } finally {
        setCobrando(false);
        refBusqueda.current?.focus();
      }
      return;
    }

    const r = await registrarVenta({
      clave_idempotencia: clave,
      items,
      metodo_pago: metodo,
      pagos: [{ metodo, monto: totales.total }],
      cliente_id: cliente?.id ?? null,
      descuento_global: totales.descuentoGlobal,
      monto_recibido: metodo === "efectivo" ? montoRecibido : null,
    });

    if (!r.ok) {
      toast.error(r.error);
      setCobrando(false);
      return;
    }

    setTicket({ ...datosTicket, numero: r.datos.numero });
    carrito.limpiar();
    setRecibido("");
    setCliente(null);
    setCobrando(false);
    toast.success(`Venta #${r.datos.numero} cobrada.`);
    router.refresh();
    refBusqueda.current?.focus();
  }, [
    hayCajaAbierta, carrito, metodo, montoRecibido, totales, cambio, cliente,
    enLinea, nombreCajero, configuracion, refrescarPendientes, router,
  ]);

  /* Atajos de teclado (§5.1). Se ignoran mientras hay un diálogo abierto. */
  useEffect(() => {
    function alPresionar(e: KeyboardEvent) {
      if (document.querySelector("[role=dialog]")) return;

      if (e.key === "F2") {
        e.preventDefault();
        void cobrar();
      } else if (e.key === "F4") {
        e.preventDefault();
        setBuscandoCliente(true);
      } else if (e.key === "Escape") {
        if (carrito.lineas.length > 0) {
          e.preventDefault();
          carrito.limpiar();
          setRecibido("");
          setCliente(null);
          refBusqueda.current?.focus();
        }
      }
    }

    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [cobrar, carrito]);

  if (!hayCajaAbierta) {
    return (
      <div className="grid h-full place-items-center p-6">
        <div className="max-w-sm text-center">
          <Lock className="mx-auto mb-3 size-10 text-muted-foreground" />
          <h1 className="text-lg font-semibold">La caja está cerrada</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            No se puede vender sin caja abierta: el arqueo del turno no cerraría.
          </p>
          <Button asChild size="lg" className="mt-4">
            <Link href="/caja">Abrir caja</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <section className="flex min-h-0 flex-1 flex-col">
        <BuscadorProductos
          ref={refBusqueda}
          permitirStockNegativo={permitirStockNegativo}
          onElegir={(producto) => {
            const r = carrito.agregar(producto);
            if (!r.ok) toast.error(r.motivo);
          }}
        />

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {carrito.lineas.length === 0 ? (
            <div className="grid h-full place-items-center text-center">
              <div className="max-w-xs text-muted-foreground">
                <ShoppingCart className="mx-auto mb-2 size-9" />
                <p className="text-sm">
                  Escaneá un código o escribí un título para empezar la venta.
                </p>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col">
              {carrito.lineas.map((l) => (
                <li
                  key={l.productoId}
                  className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-1 border-b border-border py-2.5"
                >
                  <span className="font-medium leading-tight">{l.titulo}</span>

                  <div className="flex items-center overflow-hidden rounded-md border border-input">
                    <button
                      className="h-10 w-9 text-lg font-semibold text-muted-foreground hover:bg-muted"
                      onClick={() => carrito.cambiarCantidad(l.productoId, l.cantidad - 1)}
                      aria-label={`Quitar uno de ${l.titulo}`}
                    >
                      −
                    </button>
                    <span className="tabular w-9 text-center font-semibold">{l.cantidad}</span>
                    <button
                      className="h-10 w-9 text-lg font-semibold text-muted-foreground hover:bg-muted"
                      onClick={() => carrito.cambiarCantidad(l.productoId, l.cantidad + 1)}
                      aria-label={`Agregar uno de ${l.titulo}`}
                    >
                      +
                    </button>
                  </div>

                  <span className="tabular min-w-24 text-right font-semibold">
                    {formatearBs(l.precioUnitario * l.cantidad - l.descuento)}
                  </span>

                  <button
                    className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => carrito.quitar(l.productoId)}
                    aria-label={`Quitar ${l.titulo} del carrito`}
                  >
                    <Trash2 className="size-4" />
                  </button>

                  <div className="col-start-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="tabular">{formatearBs(l.precioUnitario)} c/u</span>
                    {l.descuento > 0 && (
                      <span className="text-success">−{formatearBs(l.descuento)} desc.</span>
                    )}
                    <button
                      className="font-medium text-primary underline underline-offset-2"
                      onClick={() => {
                        const entrada = prompt(
                          `Descuento en Bs para "${l.titulo}"`,
                          String(l.descuento || ""),
                        );
                        if (entrada === null) return;
                        carrito.cambiarDescuentoLinea(l.productoId, Number(entrada.replace(",", ".")) || 0);
                      }}
                    >
                      {l.descuento > 0 ? "cambiar descuento" : "descuento"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <aside className="flex shrink-0 flex-col border-t border-border bg-card lg:w-96 lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-2 border-b border-border p-3">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Subtotal</span>
            <span className="tabular font-medium text-foreground">{formatearBs(totales.subtotal)}</span>
          </div>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Descuento global</span>
            <button
              className="tabular font-medium text-primary underline underline-offset-2"
              onClick={() => {
                const entrada = prompt("Descuento global en Bs", String(carrito.descuentoGlobal || ""));
                if (entrada === null) return;
                carrito.setDescuentoGlobal(Number(entrada.replace(",", ".")) || 0);
              }}
            >
              {carrito.descuentoGlobal > 0 ? `−${formatearBs(carrito.descuentoGlobal)}` : formatearBs(0)}
            </button>
          </div>

          <div className="flex items-baseline justify-between border-t border-border pt-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total</span>
            <span className="tabular text-3xl font-bold tracking-tight">{formatearBs(totales.total)}</span>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Forma de pago
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {METODOS.map((m) => (
                <button
                  key={m.valor}
                  aria-pressed={metodo === m.valor}
                  onClick={() => setMetodo(m.valor)}
                  className={`h-11 rounded-md border-2 text-sm font-semibold transition-colors ${
                    metodo === m.valor
                      ? "border-primary bg-accent text-primary"
                      : "border-input text-muted-foreground hover:border-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m.etiqueta}
                </button>
              ))}
            </div>
          </div>

          {metodo === "efectivo" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="recibido">Recibe</Label>
              <Input
                id="recibido" ref={refRecibido} inputMode="decimal" placeholder="0,00"
                className="tabular h-12 text-xl font-semibold"
                value={recibido}
                onChange={(e) => setRecibido(e.target.value)}
              />
              {recibido !== "" && (
                <div
                  className={`flex justify-between rounded-md px-3 py-2 font-semibold ${
                    cambio < 0 ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"
                  }`}
                >
                  <span>{cambio < 0 ? "Falta" : "Cambio"}</span>
                  <span className="tabular">{formatearBs(Math.abs(cambio))}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
            <span className="truncate">
              {cliente ? cliente.nombre : <span className="text-muted-foreground">Sin cliente</span>}
            </span>
            {cliente ? (
              <button
                onClick={() => setCliente(null)}
                className="text-muted-foreground hover:text-destructive"
                aria-label="Quitar cliente"
              >
                <X className="size-4" />
              </button>
            ) : (
              <button
                onClick={() => setBuscandoCliente(true)}
                className="shrink-0 font-medium text-primary underline underline-offset-2"
              >
                Buscar <kbd className="ml-0.5 rounded border border-border px-1 text-xs">F4</kbd>
              </button>
            )}
          </div>

          {!enLinea && (
            <Alert variant="warning">
              <AlertDescription>
                Sin internet. Podés seguir cobrando: la venta se guarda acá y sale sola al reconectar.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="p-3 pt-0">
          <Button
            size="pos"
            variant={enLinea ? "default" : "secondary"}
            className="w-full"
            onClick={cobrar}
            disabled={!puedeCobrar}
          >
            {cobrando && <Loader2 className="animate-spin" />}
            {enLinea ? "Cobrar" : "Cobrar sin conexión"}
            <kbd className="rounded border border-current/30 bg-current/10 px-1.5 py-0.5 text-xs">F2</kbd>
          </Button>
        </div>
      </aside>

      {buscandoCliente && (
        <DialogoCliente
          onElegir={(c) => { setCliente(c); setBuscandoCliente(false); }}
          onCerrar={() => setBuscandoCliente(false)}
        />
      )}

      {ticket && <TicketVenta datos={ticket} onCerrar={() => setTicket(null)} />}
    </div>
  );
}
