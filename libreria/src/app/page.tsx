import { redirect } from "next/navigation";

export default function Inicio() {
  // El mostrador es la pantalla que se usa todo el día.
  redirect("/pos");
}
