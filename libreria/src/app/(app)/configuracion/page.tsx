import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirAdmin } from "@/lib/supabase/sesion";
import { PanelConfiguracion } from "@/components/configuracion/panel-configuracion";

export const metadata = { title: "Configuración · Librería" };

export default async function PaginaConfiguracion() {
  const sesion = await exigirAdmin();
  const supabase = await crearClienteServidor();

  const [{ data: configuracion }, { data: usuarios }, { data: categorias }, { data: proveedores }] =
    await Promise.all([
      supabase.from("configuracion").select("*").single(),
      supabase.from("perfiles").select("*").order("nombre"),
      supabase.from("categorias").select("*").order("nombre"),
      supabase.from("proveedores").select("*").order("nombre"),
    ]);

  return (
    <PanelConfiguracion
      configuracion={configuracion ?? null}
      usuarios={usuarios ?? []}
      categorias={categorias ?? []}
      proveedores={proveedores ?? []}
      miUsuarioId={sesion.usuarioId}
    />
  );
}
