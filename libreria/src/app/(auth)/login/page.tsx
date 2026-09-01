import { redirect } from "next/navigation";
import { FormularioLogin } from "@/components/auth/formulario-login";
import { obtenerSesion } from "@/lib/supabase/sesion";

export const metadata = { title: "Ingresar · Librería" };

export default async function PaginaLogin({
  searchParams,
}: {
  searchParams: Promise<{ volver?: string }>;
}) {
  if (await obtenerSesion()) redirect("/pos");
  const { volver } = await searchParams;

  return (
    <main className="grid min-h-dvh place-items-center bg-muted p-4">
      <FormularioLogin volver={volver ?? "/pos"} />
    </main>
  );
}
