import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirAdmin } from "@/lib/supabase/sesion";
import { listarCompras } from "@/server/acciones/compras";
import { PanelCompras } from "@/components/compras/panel-compras";

export const metadata = { title: "Ingresos · Librería" };

export default async function PaginaCompras() {
  await exigirAdmin();
  const supabase = await crearClienteServidor();

  const [compras, { data: proveedores }] = await Promise.all([
    listarCompras(),
    supabase.from("proveedores").select("*").eq("activo", true).order("nombre"),
  ]);

  return <PanelCompras compras={compras} proveedores={proveedores ?? []} />;
}
