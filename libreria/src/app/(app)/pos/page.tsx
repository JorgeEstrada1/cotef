import { crearClienteServidor } from "@/lib/supabase/servidor";
import { exigirSesion } from "@/lib/supabase/sesion";
import { estadoDelMostrador } from "@/server/acciones/ventas";
import { PuntoDeVenta } from "@/components/pos/punto-de-venta";

export const metadata = { title: "Vender · Librería" };

export default async function PaginaPos() {
  const sesion = await exigirSesion();
  const [estado, supabase] = await Promise.all([estadoDelMostrador(), crearClienteServidor()]);

  const { data: configuracion } = await supabase.from("configuracion").select("*").single();

  return (
    <PuntoDeVenta
      hayCajaAbierta={estado.hayCajaAbierta}
      permitirStockNegativo={estado.permitirStockNegativo}
      configuracion={configuracion ?? null}
      nombreCajero={sesion.nombre}
    />
  );
}
