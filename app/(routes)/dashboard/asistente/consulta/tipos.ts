/** Tipos del consultorio (Strapi `api::consulta.consulta`). */

export type LineaReceta = {
  producto: string | null;
  nombre: string;
  presentacion: string | null;
  dosis: string | null;
  via: string | null;
  frecuencia: string | null;
  duracion: string | null;
  cantidad: number;
  indicaciones: string | null;
};

export type TipoDocumento = "certificado" | "constancia" | "incapacidad" | "justificante" | "referencia" | "estudios" | "nota";
export type Documento = { tipo: TipoDocumento; titulo: string; texto: string; creadoEn: string };
export type Seguimiento = { fecha: string; mensaje: string; creadoEn: string; tarea: string | null };
export type Membrete = Partial<Record<"nombre" | "especialidad" | "cedula" | "cedulaEspecialidad" | "universidad" | "telefono" | "direccion" | "correo", string>>;
export type Signos = Partial<Record<"ta" | "fc" | "fr" | "temp" | "spo2" | "peso" | "talla" | "glucosa" | "imc" | "perimetro", string>>;

export type Consulta = {
  documentId: string;
  folio: string;
  estado: "borrador" | "cerrada";
  fecha: string;
  pacienteNombre: string | null;
  pacienteEdad: string | null;
  pacienteSexo: "F" | "M" | "otro" | null;
  pacienteTelefono: string | null;
  signos: Signos | null;
  alergias: string | null;
  antecedentes: string | null;
  motivo: string | null;
  exploracion: string | null;
  diagnostico: string | null;
  plan: string | null;
  indicaciones: string | null;
  receta: LineaReceta[] | null;
  documentos: Documento[] | null;
  membrete: Membrete | null;
  seguimientos: Seguimiento[] | null;
  pedidoEstado: "sin_pedido" | "pendiente" | "surtido" | "cancelado";
  pedidoEn: string | null;
  surtidoEn: string | null;
  farmacia: { documentId: string; nombre: string } | null;
  cobroConsulta: { documentId: string; price: number | null } | null;
};

export type ResumenConsulta = Pick<Consulta, "documentId" | "folio" | "fecha" | "estado" | "pacienteNombre" | "pacienteEdad" | "diagnostico" | "pedidoEstado">;

export type DatosConsultorio = {
  membrete: Membrete;
  farmacias: { documentId: string; nombre: string }[];
  cobros: { documentId: string; nombre: string; precio: number | null }[];
};

export type ProductoReceta = {
  documentId: string;
  nombre: string;
  sal: string | null;
  presentacion: string | null;
  precio: number | null;
  precioMiembro: number | null;
  conReceta: boolean;
  posologia: string | null;
  existencia: number;
};

export type Dictado = {
  campos: Partial<Record<"motivo" | "antecedentes" | "alergias" | "exploracion" | "diagnostico" | "plan" | "indicaciones", string>>;
  signos: Signos | null;
  receta: LineaReceta[];
  faltan: string[];
};
