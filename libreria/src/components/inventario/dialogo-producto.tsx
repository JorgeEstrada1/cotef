"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { Fila } from "@/lib/tipos/database";
import {
  esquemaProducto, isbnValido,
  type DatosProducto, type ProductoValidado,
} from "@/lib/validaciones/producto";
import { actualizarProducto, crearProducto } from "@/server/acciones/productos";
import type { DatosLibro } from "@/lib/openlibrary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type Props = {
  producto: Fila<"productos"> | null;
  categorias: Fila<"categorias">[];
  proveedores: Fila<"proveedores">[];
  onCerrar: () => void;
};

const SIN_VALOR = "__ninguno__";

export function DialogoProducto({ producto, categorias, proveedores, onCerrar }: Props) {
  const editando = !!producto;
  const [guardando, iniciarGuardado] = useTransition();
  const [buscandoIsbn, setBuscandoIsbn] = useState(false);

  // Zod aplica defaults, así que el tipo de entrada del formulario y el de
  // salida del esquema no son el mismo. React Hook Form necesita ambos.
  const {
    register, handleSubmit, setValue, watch, formState: { errors },
  } = useForm<DatosProducto, unknown, ProductoValidado>({
    resolver: zodResolver(esquemaProducto),
    defaultValues: producto ? valoresDesde(producto) : VALORES_NUEVOS,
  });

  const tipo = watch("tipo");
  const enConsignacion = watch("en_consignacion");

  /**
   * Autocompletado por ISBN (§5.2).
   * Nunca bloquea el formulario: si falla, se avisa y se sigue a mano.
   */
  async function autocompletar() {
    const isbn = String(watch("isbn") ?? "").trim();
    if (!isbn) {
      toast.error("Escribí primero el ISBN.");
      return;
    }
    if (!isbnValido(isbn)) {
      toast.error("Ese ISBN no es válido. Revisá los dígitos.");
      return;
    }

    setBuscandoIsbn(true);
    try {
      const r = await fetch(`/api/isbn/${encodeURIComponent(isbn)}`);
      const cuerpo = (await r.json()) as { encontrado: boolean; datos?: DatosLibro; mensaje?: string };

      if (!cuerpo.encontrado || !cuerpo.datos) {
        toast.info(cuerpo.mensaje ?? "No encontramos ese ISBN. Cargá los datos a mano.");
        return;
      }

      const { titulo, autor, editorial, anio, portada } = cuerpo.datos;
      // Sólo rellenamos lo que está vacío: nunca pisamos lo que ya escribió
      // el usuario, que sabe más que Open Library sobre su propio ejemplar.
      if (titulo && !watch("titulo")) setValue("titulo", titulo, { shouldValidate: true });
      if (autor && !watch("autor")) setValue("autor", autor);
      if (editorial && !watch("editorial")) setValue("editorial", editorial);
      if (anio && !watch("anio_edicion")) setValue("anio_edicion", anio);
      if (portada && !watch("imagen_url")) setValue("imagen_url", portada);

      toast.success(titulo ? `Encontramos «${titulo}»` : "Datos completados.");
    } catch {
      toast.info("Open Library no responde. Cargá los datos a mano.");
    } finally {
      setBuscandoIsbn(false);
    }
  }

  function guardar(campos: ProductoValidado) {
    iniciarGuardado(async () => {
      const r = editando
        ? await actualizarProducto(producto.id, campos)
        : await crearProducto(campos);

      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(editando ? "Producto actualizado." : "Producto dado de alta.");
      onCerrar();
    });
  }

  return (
    <Dialog open onOpenChange={(abierto) => !abierto && onCerrar()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editando ? "Editar producto" : "Nuevo producto"}</DialogTitle>
          <DialogDescription>
            {editando
              ? "El stock no se edita acá: se mueve con un ajuste, para que quede en el kardex."
              : "Si es un libro con ISBN, buscalo y se completa solo."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(guardar)} className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tipo">Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setValue("tipo", v as "libro" | "articulo")}>
                <SelectTrigger id="tipo"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="libro">Libro</SelectItem>
                  <SelectItem value="articulo">Artículo (papelería, regalo)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sku">Código interno</Label>
              <Input id="sku" placeholder="Se genera solo si lo dejás vacío" {...register("sku")} />
              {errors.sku && <p className="text-sm text-destructive">{errors.sku.message}</p>}
            </div>
          </div>

          {tipo === "libro" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="isbn">ISBN</Label>
              <div className="flex gap-2">
                <Input id="isbn" placeholder="978-84-376-0494-7" className="font-mono" {...register("isbn")} />
                <Button type="button" variant="outline" onClick={autocompletar} disabled={buscandoIsbn}>
                  {buscandoIsbn ? <Loader2 className="animate-spin" /> : <Sparkles />}
                  Buscar
                </Button>
              </div>
              {errors.isbn && <p className="text-sm text-destructive">{errors.isbn.message}</p>}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="titulo">Título</Label>
            <Input id="titulo" {...register("titulo")} />
            {errors.titulo && <p className="text-sm text-destructive">{errors.titulo.message}</p>}
          </div>

          {tipo === "libro" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="autor">Autor</Label>
                <Input id="autor" {...register("autor")} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="anio">Año</Label>
                <Input id="anio" type="number" {...register("anio_edicion", { valueAsNumber: true })} />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-3">
                <Label htmlFor="editorial">Editorial</Label>
                <Input id="editorial" {...register("editorial")} />
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="precio">Precio de venta (Bs)</Label>
              <Input
                id="precio" type="number" step="0.01" min="0"
                {...register("precio_venta", { valueAsNumber: true })}
              />
              {errors.precio_venta && <p className="text-sm text-destructive">{errors.precio_venta.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="minimo">Stock mínimo</Label>
              <Input id="minimo" type="number" min="0" {...register("stock_minimo", { valueAsNumber: true })} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ubicacion">Ubicación</Label>
              <Input id="ubicacion" placeholder="Estante B3" {...register("ubicacion")} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="categoria">Categoría</Label>
            <Select
              value={watch("categoria_id") ?? SIN_VALOR}
              onValueChange={(v) => setValue("categoria_id", v === SIN_VALOR ? null : v)}
            >
              <SelectTrigger id="categoria"><SelectValue placeholder="Sin categoría" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={SIN_VALOR}>Sin categoría</SelectItem>
                {categorias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3 rounded-md border border-border p-3">
            <label className="flex items-center gap-2.5 text-sm font-medium">
              <Checkbox
                checked={!!enConsignacion}
                onCheckedChange={(v) => setValue("en_consignacion", v === true)}
              />
              Está en consignación
            </label>

            {enConsignacion && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="proveedor">Proveedor</Label>
                <Select
                  value={watch("proveedor_consignacion_id") ?? SIN_VALOR}
                  onValueChange={(v) => setValue("proveedor_consignacion_id", v === SIN_VALOR ? null : v)}
                >
                  <SelectTrigger id="proveedor"><SelectValue placeholder="Elegí el proveedor" /></SelectTrigger>
                  <SelectContent>
                    {proveedores.filter((p) => p.es_consignacion).map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nombre} · {p.porcentaje_libreria}% para la librería
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.proveedor_consignacion_id && (
                  <p className="text-sm text-destructive">{errors.proveedor_consignacion_id.message}</p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="descripcion">Notas</Label>
            <Textarea id="descripcion" rows={2} {...register("descripcion")} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>Cancelar</Button>
            <Button type="submit" disabled={guardando}>
              {guardando && <Loader2 className="animate-spin" />}
              {editando ? "Guardar cambios" : "Dar de alta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const VALORES_NUEVOS: DatosProducto = {
  tipo: "libro",
  sku: "",
  isbn: "",
  titulo: "",
  idioma: "es",
  precio_venta: 0,
  stock_minimo: 1,
  en_consignacion: false,
  activo: true,
};

/**
 * Pasa una fila de la base a valores de formulario.
 *
 * En la base los campos opcionales son `null`; en el formulario tienen que
 * ser `undefined` o cadena vacía, o React los trata como campos no
 * controlados y avisa por consola en cada tecla.
 */
function valoresDesde(p: Fila<"productos">): DatosProducto {
  return {
    tipo: p.tipo,
    sku: p.sku,
    isbn: p.isbn ?? "",
    titulo: p.titulo,
    autor: p.autor ?? "",
    editorial: p.editorial ?? "",
    anio_edicion: p.anio_edicion ?? undefined,
    idioma: p.idioma ?? "es",
    categoria_id: p.categoria_id ?? undefined,
    descripcion: p.descripcion ?? "",
    imagen_url: p.imagen_url ?? "",
    ubicacion: p.ubicacion ?? "",
    precio_venta: Number(p.precio_venta),
    stock_minimo: p.stock_minimo,
    en_consignacion: p.en_consignacion,
    proveedor_consignacion_id: p.proveedor_consignacion_id ?? undefined,
    activo: p.activo,
  };
}
