"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BookOpen, Loader2 } from "lucide-react";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

const esquema = z.object({
  email: z.string().min(1, "Escribí tu correo").email("Ese correo no parece válido"),
  password: z.string().min(1, "Escribí tu contraseña"),
});

type Campos = z.infer<typeof esquema>;

export function FormularioLogin({ volver }: { volver: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Campos>({ resolver: zodResolver(esquema) });

  async function ingresar(campos: Campos) {
    setError(null);
    const supabase = crearClienteNavegador();
    const { error: fallo } = await supabase.auth.signInWithPassword(campos);

    if (fallo) {
      // El mensaje de Supabase viene en inglés y no dice nada útil al cajero.
      setError(
        fallo.message.includes("Invalid login")
          ? "Correo o contraseña incorrectos."
          : "No se pudo ingresar. Revisá tu conexión e intentá de nuevo.",
      );
      return;
    }

    router.push(volver);
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="items-center text-center">
        <div className="mx-auto mb-2 grid size-11 place-items-center rounded-lg bg-primary text-primary-foreground">
          <BookOpen className="size-6" />
        </div>
        <CardTitle className="text-lg">Sistema de Librería</CardTitle>
        <CardDescription>Ingresá para abrir el mostrador</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(ingresar)} className="flex flex-col gap-4" noValidate>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              autoFocus
              placeholder="vos@libreria.com"
              aria-invalid={!!errors.email}
              {...register("email")}
            />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.password}
              {...register("password")}
            />
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>

          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {isSubmitting ? "Ingresando…" : "Ingresar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
