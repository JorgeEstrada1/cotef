import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Proveedores } from "@/components/proveedores";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sistema de Librería",
  description: "Catálogo, inventario, punto de venta y caja",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Librería" },
};

export const viewport: Viewport = {
  themeColor: "#1f3f8f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-BO">
      <body>
        <Proveedores>{children}</Proveedores>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
