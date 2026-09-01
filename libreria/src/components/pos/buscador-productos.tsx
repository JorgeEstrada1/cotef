"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { Fila } from "@/lib/tipos/database";
import { buscarProductos } from "@/server/acciones/productos";
import { isbnValido, normalizarIsbn } from "@/lib/validaciones/producto";
import { formatearBs } from "@/lib/formato";
import { Input } from "@/components/ui/input";

type Props = {
  onElegir: (producto: Fila<"productos">) => void;
  permitirStockNegativo: boolean;
};

/**
 * Buscador del POS.
 *
 * Siempre enfocado, y con una regla clave: si lo tecleado es un ISBN válido
 * y existe un único producto con ese ISBN, se agrega solo. Eso es lo que
 * permite usar el lector de código de barras, que escribe los dígitos y
 * termina con Enter.
 */
export const BuscadorProductos = forwardRef<HTMLInputElement, Props>(function BuscadorProductos(
  { onElegir, permitirStockNegativo },
  refExterna,
) {
  const [texto, setTexto] = useState("");
  const [seleccion, setSeleccion] = useState(0);
  const refInterna = useRef<HTMLInputElement>(null);

  useImperativeHandle(refExterna, () => refInterna.current as HTMLInputElement);

  // El foco vuelve al buscador: en el mostrador nunca debería haber que
  // buscarlo con el mouse.
  useEffect(() => { refInterna.current?.focus(); }, []);

  const consulta = texto.trim();
  const { data: resultados = [], isFetching } = useQuery({
    queryKey: ["productos", consulta],
    queryFn: () => buscarProductos(consulta, 12),
    enabled: consulta.length >= 2,
    staleTime: 30_000,
    placeholderData: (previo) => previo,
  });

  // Escáner: ISBN completo y válido → directo al carrito.
  useEffect(() => {
    const limpio = normalizarIsbn(consulta);
    if ((limpio.length !== 13 && limpio.length !== 10) || !isbnValido(limpio)) return;

    const exacto = resultados.find((p) => p.isbn === limpio);
    if (!exacto) return;

    onElegir(exacto);
    setTexto("");
    setSeleccion(0);
    // `onElegir` cambia en cada render del padre; incluirlo re-dispararía
    // el efecto y agregaría el producto dos veces.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consulta, resultados]);

  function elegir(producto: Fila<"productos">) {
    onElegir(producto);
    setTexto("");
    setSeleccion(0);
    refInterna.current?.focus();
  }

  function alTeclear(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (resultados.length === 0) return;
      const paso = e.key === "ArrowDown" ? 1 : -1;
      setSeleccion((s) => (s + paso + resultados.length) % resultados.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const elegido = resultados[seleccion];
      if (elegido) elegir(elegido);
    }
  }

  const mostrarPanel = consulta.length >= 2 && resultados.length > 0;

  return (
    <div className="relative shrink-0 border-b border-border bg-card p-3">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 size-5 text-muted-foreground" />
        <Input
          ref={refInterna}
          value={texto}
          onChange={(e) => { setTexto(e.target.value); setSeleccion(0); }}
          onKeyDown={alTeclear}
          placeholder="ISBN, código, título o autor…"
          autoComplete="off"
          spellCheck={false}
          aria-label="Buscar producto"
          className="h-14 border-2 pl-10 text-lg font-medium"
        />
      </div>

      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span><Tecla>F2</Tecla> cobrar</span>
        <span><Tecla>F4</Tecla> cliente</span>
        <span><Tecla>Esc</Tecla> limpiar</span>
        <span>Un ISBN completo entra directo al carrito</span>
      </div>

      {mostrarPanel && (
        <ul
          role="listbox"
          className="absolute inset-x-3 top-full z-30 max-h-[45vh] overflow-y-auto rounded-md border border-input bg-popover shadow-lg"
        >
          {resultados.map((p, i) => {
            const sinStock = p.stock <= 0;
            return (
              <li key={p.id}>
                <button
                  role="option"
                  aria-selected={i === seleccion}
                  onClick={() => elegir(p)}
                  onMouseEnter={() => setSeleccion(i)}
                  disabled={sinStock && !permitirStockNegativo}
                  className={`grid w-full grid-cols-[1fr_auto] items-center gap-x-4 border-b border-border px-3 py-2 text-left last:border-b-0 disabled:opacity-45 ${
                    i === seleccion ? "bg-accent" : ""
                  }`}
                >
                  <span className="font-medium leading-tight">{p.titulo}</span>
                  <span className="tabular row-span-2 font-semibold">{formatearBs(p.precio_venta)}</span>
                  <span className="col-start-1 text-xs text-muted-foreground">
                    {p.autor ? `${p.autor} · ` : ""}
                    <span className="font-mono">{p.isbn ?? p.sku}</span>
                    {" · "}
                    <span className={sinStock ? "font-semibold text-destructive" : ""}>
                      {sinStock ? "sin stock" : `${p.stock} en stock`}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {consulta.length >= 2 && resultados.length === 0 && !isFetching && (
        <p className="absolute inset-x-3 top-full z-30 rounded-md border border-input bg-popover px-3 py-2.5 text-sm text-muted-foreground shadow-lg">
          Ningún producto coincide con «{consulta}».
        </p>
      )}
    </div>
  );
});

function Tecla({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-input bg-muted px-1 py-0.5 font-mono text-[11px] font-semibold">
      {children}
    </kbd>
  );
}
