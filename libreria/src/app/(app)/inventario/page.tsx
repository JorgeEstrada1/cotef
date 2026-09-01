import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirSesion } from "@/lib/supabase/sesion";
import { TablaInventario } from "@/components/inventario/tabla-inventario";

export const metadata = { title: "Inventario · Librería" };

export default async function PaginaInventario() {
  const sesion = await exigirSesion();
  const supabase = await crearClienteServidor();

  const [{ data: productos }, { data: categorias }, { data: proveedores }] = await Promise.all([
    supabase.from("productos").select("*").order("titulo").limit(500),
    supabase.from("categorias").select("*").order("nombre"),
    // El cajero no ve proveedores: la política RLS los deja fuera y acá
    // simplemente llegará vacío, que es lo correcto.
    supabase.from("proveedores").select("*").eq("activo", true).order("nombre"),
  ]);

  return (
    <TablaInventario
      productos={productos ?? []}
      categorias={categorias ?? []}
      proveedores={proveedores ?? []}
      esAdmin={sesion.rol === "admin"}
    />
  );
}
