import { BookOpen, ExternalLink } from "lucide-react";
import { hayConfiguracion } from "@/lib/supabase/config";
import { redirect } from "next/navigation";

export const metadata = { title: "Configurar · Librería" };

/**
 * Pantalla que aparece cuando faltan las credenciales de Supabase.
 * Existe para que un despliegue recién hecho explique qué falta, en vez de
 * mostrar un error de servidor.
 */
export default function PaginaConfigurar() {
  if (hayConfiguracion()) redirect("/pos");

  return (
    <main className="grid min-h-dvh place-items-center bg-muted p-4">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6">
        <div className="mb-4 grid size-11 place-items-center rounded-lg bg-primary text-primary-foreground">
          <BookOpen className="size-6" />
        </div>

        <h1 className="text-lg font-semibold">Falta conectar la base de datos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          El sistema está desplegado pero todavía no sabe dónde guardar los datos.
          Son tres pasos y se hacen una sola vez.
        </p>

        <ol className="mt-5 flex flex-col gap-4 text-sm">
          <li className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">1</span>
            <div>
              <p className="font-medium">Creá un proyecto en Supabase</p>
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 text-primary underline underline-offset-2"
              >
                supabase.com/dashboard <ExternalLink className="size-3" />
              </a>
              <p className="mt-0.5 text-muted-foreground">El plan gratuito alcanza de sobra.</p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">2</span>
            <div>
              <p className="font-medium">Cargá el esquema</p>
              <p className="text-muted-foreground">
                Pegá en el editor SQL, en orden, los archivos de{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">supabase/migrations/</code>.
              </p>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">3</span>
            <div>
              <p className="font-medium">Copiá las dos claves</p>
              <p className="text-muted-foreground">
                Están en <em>Project Settings → API</em>. Van como variables de entorno:
              </p>
              <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 text-xs leading-relaxed">
{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...`}
              </pre>
              <p className="mt-1 text-muted-foreground">
                En Vercel: <em>Settings → Environment Variables</em>. En tu máquina: el archivo{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">.env.local</code>.
              </p>
            </div>
          </li>
        </ol>

        <p className="mt-5 border-t border-border pt-4 text-sm text-muted-foreground">
          Cuando las guardes, volvé a desplegar y esta pantalla desaparece sola.
        </p>
      </div>
    </main>
  );
}
