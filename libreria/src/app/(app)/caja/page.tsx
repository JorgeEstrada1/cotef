import { historialCajas, obtenerCajaAbierta } from "@/server/acciones/caja";
import { exigirSesion } from "@/lib/supabase/sesion";
import { PanelCaja } from "@/components/caja/panel-caja";

export const metadata = { title: "Caja · Librería" };

export default async function PaginaCaja() {
  const sesion = await exigirSesion();
  const [abierta, historial] = await Promise.all([obtenerCajaAbierta(), historialCajas()]);

  return <PanelCaja abierta={abierta} historial={historial} nombreUsuario={sesion.nombre} />;
}
