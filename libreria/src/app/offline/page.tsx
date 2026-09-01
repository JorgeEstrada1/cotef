import { WifiOff } from "lucide-react";

export const metadata = { title: "Sin conexión · Librería" };

export default function PaginaOffline() {
  return (
    <main className="grid min-h-dvh place-items-center bg-muted p-4">
      <div className="max-w-sm text-center">
        <WifiOff className="mx-auto mb-3 size-9 text-muted-foreground" />
        <h1 className="text-lg font-semibold">Esta pantalla necesita internet</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          El punto de venta sí funciona sin conexión. Volvé a{" "}
          <a href="/pos" className="text-primary underline underline-offset-2">Vender</a> y
          seguí cobrando: las ventas se guardan en el equipo y se sincronizan solas.
        </p>
      </div>
    </main>
  );
}
