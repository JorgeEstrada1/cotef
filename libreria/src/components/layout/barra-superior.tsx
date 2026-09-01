"use client";

import { useRouter } from "next/navigation";
import { BookOpen, LogOut, User } from "lucide-react";
import type { Sesion } from "@/lib/supabase/sesion";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { IndicadorConexion } from "./indicador-conexion";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function BarraSuperior({ sesion }: { sesion: Sesion }) {
  const router = useRouter();

  async function salir() {
    await crearClienteNavegador().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-border bg-card px-3 py-2">
      <div className="mr-auto flex min-w-0 items-center gap-2">
        <BookOpen className="size-5 shrink-0 text-primary" />
        <span className="truncate font-semibold">Librería</span>
      </div>

      <IndicadorConexion />

      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <User className="size-4" />
          <span className="hidden max-w-32 truncate sm:inline">{sesion.nombre}</span>
          <Badge variant={sesion.rol === "admin" ? "default" : "secondary"}>
            {sesion.rol === "admin" ? "Administrador" : "Cajero"}
          </Badge>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-medium">{sesion.nombre}</div>
            <div className="text-xs text-muted-foreground">{sesion.email}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={salir}>
            <LogOut className="size-4" />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
