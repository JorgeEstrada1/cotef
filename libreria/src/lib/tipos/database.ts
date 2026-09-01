/**
 * Tipos de la base de datos.
 *
 * Escritos a mano para que coincidan con supabase/migrations. Una vez que
 * tengas el proyecto levantado, regeneralos con:
 *
 *     npm run db:tipos
 *
 * que corre `supabase gen types typescript` y sobreescribe este archivo.
 */

export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type Rol = "admin" | "cajero";
export type TipoProducto = "libro" | "articulo";
export type TipoCompra = "compra" | "consignacion";
export type MetodoPago = "efectivo" | "qr" | "tarjeta" | "transferencia" | "mixto";
export type MetodoPagoSimple = Exclude<MetodoPago, "mixto">;
export type EstadoVenta = "completada" | "anulada";
export type EstadoCaja = "abierta" | "cerrada";
export type TipoMovimientoCaja = "ingreso" | "egreso";
export type TipoMovimientoInventario =
  | "ingreso" | "venta" | "ajuste"
  | "devolucion_cliente" | "devolucion_proveedor" | "merma" | "anulacion_venta";

type Perfil = {
  id: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  creado_en: string;
};

type Configuracion = {
  id: boolean;
  nombre_libreria: string;
  nit: string | null;
  direccion: string | null;
  telefono: string | null;
  mensaje_ticket: string | null;
  logo_url: string | null;
  permitir_stock_negativo: boolean;
  actualizado_en: string;
};

type Categoria = {
  id: string;
  nombre: string;
  creado_en: string;
};

type Proveedor = {
  id: string;
  nombre: string;
  nit: string | null;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  es_consignacion: boolean;
  porcentaje_libreria: number | null;
  notas: string | null;
  activo: boolean;
  creado_en: string;
};

type Producto = {
  id: string;
  tipo: TipoProducto;
  sku: string;
  isbn: string | null;
  titulo: string;
  autor: string | null;
  editorial: string | null;
  anio_edicion: number | null;
  idioma: string | null;
  categoria_id: string | null;
  descripcion: string | null;
  imagen_url: string | null;
  ubicacion: string | null;
  costo_promedio: number;
  precio_venta: number;
  stock: number;
  stock_minimo: number;
  en_consignacion: boolean;
  proveedor_consignacion_id: string | null;
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
};

type Compra = {
  id: string;
  proveedor_id: string | null;
  numero_documento: string | null;
  fecha: string;
  total: number;
  tipo: TipoCompra;
  notas: string | null;
  usuario_id: string;
  creado_en: string;
};

type CompraItem = {
  id: string;
  compra_id: string;
  producto_id: string;
  cantidad: number;
  costo_unitario: number;
  subtotal: number;
};

type Cliente = {
  id: string;
  nombre: string;
  documento: string | null;
  telefono: string | null;
  email: string | null;
  notas: string | null;
  creado_en: string;
};

type Caja = {
  id: string;
  usuario_apertura: string;
  monto_inicial: number;
  abierta_en: string;
  usuario_cierre: string | null;
  monto_declarado: number | null;
  monto_sistema: number | null;
  diferencia: number | null;
  notas_cierre: string | null;
  cerrada_en: string | null;
  estado: EstadoCaja;
};

type MovimientoCaja = {
  id: string;
  caja_id: string;
  tipo: TipoMovimientoCaja;
  monto: number;
  motivo: string;
  usuario_id: string;
  creado_en: string;
};

type Venta = {
  id: string;
  numero: number;
  caja_id: string | null;
  cliente_id: string | null;
  fecha: string;
  subtotal: number;
  descuento: number;
  total: number;
  metodo_pago: MetodoPago;
  monto_recibido: number | null;
  cambio: number | null;
  estado: EstadoVenta;
  usuario_id: string;
  notas: string | null;
  clave_idempotencia: string;
  anulada_en: string | null;
  anulada_por: string | null;
  motivo_anulacion: string | null;
};

type VentaItem = {
  id: string;
  venta_id: string;
  producto_id: string;
  cantidad: number;
  precio_unitario: number;
  costo_unitario: number;
  descuento: number;
  subtotal: number;
  en_consignacion: boolean;
  proveedor_consignacion_id: string | null;
};

type VentaPago = {
  id: string;
  venta_id: string;
  metodo: MetodoPagoSimple;
  monto: number;
};

type MovimientoInventario = {
  id: string;
  producto_id: string;
  tipo: TipoMovimientoInventario;
  cantidad: number;
  stock_resultante: number;
  referencia_id: string | null;
  motivo: string | null;
  usuario_id: string;
  creado_en: string;
};

/** Row = lo que se lee; Insert = lo que se escribe (las columnas con default son opcionales). */
type Tabla<Fila, Requeridos extends keyof Fila> = {
  Row: Fila;
  Insert: Pick<Fila, Requeridos> & Partial<Omit<Fila, Requeridos>>;
  Update: Partial<Fila>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      perfiles: Tabla<Perfil, "id" | "nombre">;
      configuracion: Tabla<Configuracion, never>;
      categorias: Tabla<Categoria, "nombre">;
      proveedores: Tabla<Proveedor, "nombre">;
      productos: Tabla<Producto, "tipo" | "sku" | "titulo" | "precio_venta">;
      compras: Tabla<Compra, "tipo" | "usuario_id">;
      compra_items: Tabla<CompraItem, "compra_id" | "producto_id" | "cantidad" | "costo_unitario" | "subtotal">;
      clientes: Tabla<Cliente, "nombre">;
      cajas: Tabla<Caja, "usuario_apertura" | "monto_inicial">;
      movimientos_caja: Tabla<MovimientoCaja, "caja_id" | "tipo" | "monto" | "motivo" | "usuario_id">;
      ventas: Tabla<Venta, "subtotal" | "total" | "metodo_pago" | "usuario_id" | "clave_idempotencia">;
      venta_items: Tabla<VentaItem, "venta_id" | "producto_id" | "cantidad" | "precio_unitario" | "costo_unitario" | "subtotal">;
      venta_pagos: Tabla<VentaPago, "venta_id" | "metodo" | "monto">;
      movimientos_inventario: Tabla<MovimientoInventario, "producto_id" | "tipo" | "cantidad" | "stock_resultante" | "usuario_id">;
    };
    Views: Record<string, never>;
    Functions: {
      buscar_productos: {
        Args: { p_texto: string; p_limite?: number; p_solo_activos?: boolean };
        Returns: Producto[];
      };
      registrar_venta: {
        Args: {
          p_clave_idempotencia: string;
          p_items: Json;
          p_metodo_pago: MetodoPago;
          p_pagos?: Json;
          p_cliente_id?: string | null;
          p_descuento_global?: number;
          p_monto_recibido?: number | null;
          p_notas?: string | null;
          p_fecha?: string | null;
        };
        Returns: Venta;
      };
      anular_venta: { Args: { p_venta_id: string; p_motivo: string }; Returns: Venta };
      registrar_compra: {
        Args: {
          p_proveedor_id: string | null;
          p_tipo: TipoCompra;
          p_items: Json;
          p_numero_documento?: string | null;
          p_fecha?: string | null;
          p_notas?: string | null;
        };
        Returns: Compra;
      };
      ajustar_stock: {
        Args: { p_producto_id: string; p_stock_contado: number; p_motivo: string };
        Returns: MovimientoInventario;
      };
      abrir_caja: { Args: { p_monto_inicial: number }; Returns: Caja };
      cerrar_caja: { Args: { p_monto_declarado: number; p_notas?: string | null }; Returns: Caja };
      registrar_movimiento_caja: {
        Args: { p_tipo: TipoMovimientoCaja; p_monto: number; p_motivo: string };
        Returns: MovimientoCaja;
      };
      calcular_efectivo_esperado: { Args: { p_caja_id: string }; Returns: number };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

/** Atajos para no repetir `Database["public"]["Tables"][...]` en toda la app. */
export type Fila<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type Insertar<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
