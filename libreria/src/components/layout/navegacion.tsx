"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen, ShoppingCart, Wallet, PackagePlus, Settings, Handshake, BarChart3,
} from "lucide-react";
import type { Rol } from "@/lib/supabase/sesion";
import { cn } from "@/lib/utils";

type Entrada = {
  href: string;
  etiqueta: string;
  Icono: typeof BookOpen;
  soloAdmin?: boolean;
  /** Módulos de Fase 2: se ven deshabilitados para que no parezcan rotos. */
  proximamente?: boolean;
};

const ENTRADAS: Entrada[] = [
  { href: "/pos", etiqueta: "Vender", Icono: ShoppingCart },
  { href: "/inventario", etiqueta: "Inventario", Icono: BookOpen },
  { href: "/caja", etiqueta: "Caja", Icono: Wallet },
  { href: "/compras", etiqueta: "Ingresos", Icono: PackagePlus, soloAdmin: true },
  { href: "/consignaciones", etiqueta: "Consigna.", Icono: Handshake, soloAdmin: true, proximamente: true },
  { href: "/reportes", etiqueta: "Reportes", Icono: BarChart3, soloAdmin: true, proximamente: true },
  { href: "/configuracion", etiqueta: "Ajustes", Icono: Settings, soloAdmin: true },
];

export function Navegacion({ rol }: { rol: Rol }) {
  const ruta = usePathname();
  const visibles = ENTRADAS.filter((e) => !e.soloAdmin || rol === "admin");

  return (
    <nav
      aria-label="Secciones"
      className="flex shrink-0 gap-0.5 border-t border-border bg-card p-1.5 md:w-[104px] md:flex-col md:border-r md:border-t-0 md:p-2"
    >
      {visibles.map(({ href, etiqueta, Icono, proximamente }) => {
        const activa = ruta.startsWith(href);

        if (proximamente) {
          return (
            <span
              key={href}
              title="Llega en la Fase 2"
              aria-disabled="true"
              className="flex flex-1 cursor-not-allowed flex-col items-center gap-1 rounded-md px-1 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/40 md:flex-none"
            >
              <Icono className="size-5" />
              {etiqueta}
            </span>
          );
        }

        return (
          <Link
            key={href}
            href={href}
            aria-current={activa ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 rounded-md px-1 py-2.5 text-[11px] font-semibold uppercase tracking-wide transition-colors md:flex-none",
              activa
                ? "bg-accent text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icono className="size-5" />
            {etiqueta}
          </Link>
        );
      })}
    </nav>
  );
}
