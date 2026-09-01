"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Fila, Rol } from "@/lib/tipos/database";
import {
  alternarUsuarioActivo, cambiarRol, eliminarCategoria, guardarConfiguracion,
} from "@/server/acciones/configuracion";
import { crearCategoria } from "@/server/acciones/productos";
import { crearProveedor } from "@/server/acciones/compras";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type Props = {
  configuracion: Fila<"configuracion"> | null;
  usuarios: Fila<"perfiles">[];
  categorias: Fila<"categorias">[];
  proveedores: Fila<"proveedores">[];
  miUsuarioId: string;
};

export function PanelConfiguracion({
  configuracion, usuarios, categorias, proveedores, miUsuarioId,
}: Props) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Configuración</h1>
        <p className="text-sm text-muted-foreground">
          Datos de la librería, usuarios, categorías y proveedores.
        </p>
      </header>

      <Tabs defaultValue="libreria">
        <TabsList>
          <TabsTrigger value="libreria">Librería</TabsTrigger>
          <TabsTrigger value="usuarios">Usuarios</TabsTrigger>
          <TabsTrigger value="categorias">Categorías</TabsTrigger>
          <TabsTrigger value="proveedores">Proveedores</TabsTrigger>
        </TabsList>

        <TabsContent value="libreria">
          <FormularioLibreria configuracion={configuracion} />
        </TabsContent>
        <TabsContent value="usuarios">
          <TablaUsuarios usuarios={usuarios} miUsuarioId={miUsuarioId} />
        </TabsContent>
        <TabsContent value="categorias">
          <PanelCategorias categorias={categorias} />
        </TabsContent>
        <TabsContent value="proveedores">
          <PanelProveedores proveedores={proveedores} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FormularioLibreria({ configuracion }: { configuracion: Fila<"configuracion"> | null }) {
  const router = useRouter();
  const [datos, setDatos] = useState({
    nombre_libreria: configuracion?.nombre_libreria ?? "",
    nit: configuracion?.nit ?? "",
    direccion: configuracion?.direccion ?? "",
    telefono: configuracion?.telefono ?? "",
    mensaje_ticket: configuracion?.mensaje_ticket ?? "",
    permitir_stock_negativo: configuracion?.permitir_stock_negativo ?? false,
  });
  const [guardando, guardar] = useTransition();

  function enviar() {
    guardar(async () => {
      const r = await guardarConfiguracion(datos);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Configuración guardada.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos de la librería</CardTitle>
        <CardDescription>Se imprimen en el encabezado de cada ticket.</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre" valor={datos.nombre_libreria}
            alCambiar={(v) => setDatos({ ...datos, nombre_libreria: v })} />
          <Campo etiqueta="NIT" valor={datos.nit}
            alCambiar={(v) => setDatos({ ...datos, nit: v })} />
          <Campo etiqueta="Dirección" valor={datos.direccion}
            alCambiar={(v) => setDatos({ ...datos, direccion: v })} />
          <Campo etiqueta="Teléfono" valor={datos.telefono}
            alCambiar={(v) => setDatos({ ...datos, telefono: v })} />
        </div>

        <Campo etiqueta="Mensaje al pie del ticket" valor={datos.mensaje_ticket}
          alCambiar={(v) => setDatos({ ...datos, mensaje_ticket: v })} />

        <div className="flex flex-col gap-2 rounded-md border border-border p-3">
          <label className="flex items-start gap-2.5 text-sm font-medium">
            <Checkbox
              checked={datos.permitir_stock_negativo}
              onCheckedChange={(v) => setDatos({ ...datos, permitir_stock_negativo: v === true })}
            />
            <span>
              Permitir vender sin stock
              <span className="block font-normal text-muted-foreground">
                El POS dejará cobrar aunque el stock llegue a cero o quede negativo.
              </span>
            </span>
          </label>

          {datos.permitir_stock_negativo && (
            <Alert variant="warning">
              <AlertDescription>
                Con esto activado el stock puede quedar en negativo. Cada venta bajo cero igual
                queda registrada en el kardex, pero el inventario dejará de ser confiable hasta
                que hagas un ajuste.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <Button onClick={enviar} disabled={guardando} className="self-start">
          {guardando && <Loader2 className="animate-spin" />}
          Guardar cambios
        </Button>
      </CardContent>
    </Card>
  );
}

function TablaUsuarios({ usuarios, miUsuarioId }: { usuarios: Fila<"perfiles">[]; miUsuarioId: string }) {
  const router = useRouter();
  const [, aplicar] = useTransition();

  function alCambiarRol(id: string, rol: Rol) {
    aplicar(async () => {
      const r = await cambiarRol(id, rol);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Rol actualizado.");
      router.refresh();
    });
  }

  function alAlternar(id: string, activo: boolean) {
    aplicar(async () => {
      const r = await alternarUsuarioActivo(id, activo);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(activo ? "Usuario reactivado." : "Usuario desactivado.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usuarios</CardTitle>
        <CardDescription>
          Los usuarios se crean desde Supabase (Authentication → Users). El primero que se registra
          queda como administrador; el resto entra como cajero.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className="overflow-hidden rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead className="w-44">Rol</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {usuarios.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.nombre}
                    {u.id === miUsuarioId && (
                      <Badge variant="outline" className="ml-2">vos</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={u.rol}
                      onValueChange={(v) => alCambiarRol(u.id, v as Rol)}
                      disabled={u.id === miUsuarioId}
                    >
                      <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Administrador</SelectItem>
                        <SelectItem value="cajero">Cajero</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {u.activo
                      ? <Badge variant="secondary">Activo</Badge>
                      : <Badge variant="destructive">Desactivado</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost" size="sm"
                      disabled={u.id === miUsuarioId}
                      onClick={() => alAlternar(u.id, !u.activo)}
                    >
                      {u.activo ? "Desactivar" : "Reactivar"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function PanelCategorias({ categorias }: { categorias: Fila<"categorias">[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [trabajando, aplicar] = useTransition();

  function agregar() {
    aplicar(async () => {
      const r = await crearCategoria(nombre);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Categoría creada.");
      setNombre("");
      router.refresh();
    });
  }

  function borrar(id: string) {
    aplicar(async () => {
      const r = await eliminarCategoria(id);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Categoría eliminada.");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Categorías</CardTitle>
        <CardDescription>Sirven para filtrar el inventario y agrupar los reportes.</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <div className="flex gap-2">
          <Input
            placeholder="Narrativa, Infantil, Papelería…"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && nombre.trim() && agregar()}
          />
          <Button onClick={agregar} disabled={trabajando || !nombre.trim()}>
            <Plus /> Agregar
          </Button>
        </div>

        {categorias.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Todavía no hay categorías.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {categorias.map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-1.5 rounded-md border border-border py-1 pl-3 pr-1 text-sm"
              >
                {c.nombre}
                <button
                  onClick={() => borrar(c.id)}
                  className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Eliminar ${c.nombre}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function PanelProveedores({ proveedores }: { proveedores: Fila<"proveedores">[] }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState({
    nombre: "", nit: "", telefono: "", es_consignacion: false, porcentaje_libreria: 30,
  });
  const [trabajando, aplicar] = useTransition();

  function agregar() {
    aplicar(async () => {
      const r = await crearProveedor(nuevo);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Proveedor creado.");
      setNuevo({ nombre: "", nit: "", telefono: "", es_consignacion: false, porcentaje_libreria: 30 });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Proveedores</CardTitle>
        <CardDescription>
          Los de consignación necesitan el porcentaje que se queda la librería: sin ese número
          no se puede liquidar.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid items-end gap-3 sm:grid-cols-4">
          <Campo etiqueta="Nombre" valor={nuevo.nombre}
            alCambiar={(v) => setNuevo({ ...nuevo, nombre: v })} />
          <Campo etiqueta="NIT" valor={nuevo.nit}
            alCambiar={(v) => setNuevo({ ...nuevo, nit: v })} />
          <Campo etiqueta="Teléfono" valor={nuevo.telefono}
            alCambiar={(v) => setNuevo({ ...nuevo, telefono: v })} />
          <Button onClick={agregar} disabled={trabajando || !nuevo.nombre.trim()}>
            <Plus /> Agregar
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-md border border-border p-3">
          <label className="flex items-center gap-2.5 text-sm font-medium">
            <Checkbox
              checked={nuevo.es_consignacion}
              onCheckedChange={(v) => setNuevo({ ...nuevo, es_consignacion: v === true })}
            />
            Trabaja en consignación
          </label>

          {nuevo.es_consignacion && (
            <div className="flex items-center gap-2">
              <Label htmlFor="pct" className="whitespace-nowrap">% para la librería</Label>
              <Input
                id="pct" type="number" min="0" max="100" className="tabular h-9 w-24"
                value={nuevo.porcentaje_libreria}
                onChange={(e) => setNuevo({ ...nuevo, porcentaje_libreria: Number(e.target.value) })}
              />
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>NIT</TableHead>
                <TableHead>Teléfono</TableHead>
                <TableHead>Modalidad</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {proveedores.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Todavía no hay proveedores.
                  </TableCell>
                </TableRow>
              )}
              {proveedores.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.nombre}</TableCell>
                  <TableCell className="text-muted-foreground">{p.nit ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{p.telefono ?? "—"}</TableCell>
                  <TableCell>
                    {p.es_consignacion
                      ? <Badge variant="outline">Consignación · {p.porcentaje_libreria}%</Badge>
                      : <Badge variant="secondary">Compra en firme</Badge>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function Campo({
  etiqueta, valor, alCambiar,
}: {
  etiqueta: string; valor: string; alCambiar: (v: string) => void;
}) {
  const id = `campo-${etiqueta.toLowerCase().replace(/[^a-z]/g, "-")}`;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <Input id={id} value={valor} onChange={(e) => alCambiar(e.target.value)} />
    </div>
  );
}
