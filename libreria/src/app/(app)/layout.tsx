import { exigirSesion } from "@/lib/supabase/sesion";
import { Navegacion } from "@/components/layout/navegacion";
import { BarraSuperior } from "@/components/layout/barra-superior";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const sesion = await exigirSesion();

  return (
    <div className="flex h-dvh flex-col">
      <BarraSuperior sesion={sesion} />
      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        <Navegacion rol={sesion.rol} />
        <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
