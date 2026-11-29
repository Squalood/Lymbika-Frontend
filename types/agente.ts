/**
 * Contrato del servicio del asistente (Lymbika-Backend, `agente/servicio`).
 * Espejo de `PropuestaParaUI` en `src/servicios/propuestas.ts`: si allá cambia,
 * se actualiza aquí.
 */

export const CAMPOS_PROPUESTA = [
  "estado",
  "nextAction",
  "nextActionOwner",
  "nextActionDue",
  "blocker",
  "surgeryDate",
  "surgeryDateConfirmed",
  "channel",
  "nextReviewDate",
] as const;

export type CampoPropuesta = (typeof CAMPOS_PROPUESTA)[number];

/**
 * `nextActionOwner` llega como nombre visible, no como id. En propuestas que no
 * son de caso (estudio, tarea, alta) `campo` ya es una etiqueta legible.
 */
export type Cambio = { campo: CampoPropuesta | string; actual: unknown; propuesto: unknown };

export type TipoPropuesta = "caso" | "estudio" | "tarea" | "crear_caso";

export type PropuestaParaUI = {
  /** "P-" + 12 hex. Id corto que entiende el modelo. */
  propuestaId: string;
  tipo: TipoPropuesta;
  /** "Actualizar caso", "Registrar estudio", "Crear tarea", "Crear caso nuevo". */
  titulo: string;
  /** Token firmado (HMAC) que aplica la propuesta sin pasar por el modelo. */
  token: string;
  folio: string | null;
  casoDocumentId: string;
  cambios: Cambio[];
  nota: string;
  /** ISO; 24 h después de generarse. */
  expira: string;
};

export type EstadoPropuesta =
  | "pendiente"
  | "aplicando"
  | "aplicada"
  | "rechazada"
  | "reemplazada"
  | "error";

/** Códigos del sobre de error del servicio, más los locales de la conexión. */
export type CodigoErrorAgente =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "AMBIGUOUS"
  | "CONFLICT"
  | "STALE_DATA"
  | "APPROVAL_REQUIRED"
  | "EXPIRED"
  | "UNAVAILABLE"
  | "UNKNOWN_EFFECT"
  | "SIN_CONFIGURAR";

export type ErrorAgente = { ok: false; codigo: CodigoErrorAgente; error: string };

export type RespuestaChat =
  | { ok: true; respuesta: string; sesionId: string | null; propuestas: PropuestaParaUI[] }
  | ErrorAgente;

export type ResultadoAplicar =
  | { ok: true; folio: string | null; aplicados: Cambio[]; duplicado: boolean }
  | ErrorAgente;

/** Resultado de importar un chat de WhatsApp (sin IA; el chat no se guarda). */
export type AnalisisChat = {
  mensajes: number;
  desde: string | null;
  hasta: string | null;
  paciente: { nombre: string | null; telefonoTermina: string | null };
  estudios: Array<{ tipo: string; fecha: string | null }>;
  cotizacion: boolean;
  citas: string[];
  cirugia: string | null;
  pago: boolean;
  sintomas: boolean;
  etapaSugerida: string;
  siguientePaso: string;
  resumen: string;
};

export type RespuestaImportar =
  | {
      ok: true;
      caso: { folio: string | null; documentId: string } | null;
      candidatos: Array<{ folio: string | null; nombrePila: string; telefonoTermina: string | null }>;
      analisis: AnalisisChat;
      alerta: { folio: string; notificados: number } | null;
      propuestas: PropuestaParaUI[];
      siguiente: string;
    }
  | ErrorAgente;

// ── Panel "Hoy" (Strapi: GET /operacion/hoy) ────────────────────────────────

export type TareaHoy = {
  documentId: string;
  titulo: string;
  estado: string;
  prioridad: string;
  vencimiento: string | null;
  aceptacion: string;
  tipoTrabajo: string;
  confidencial: boolean;
  caso: { documentId: string; caseNumber: string } | null;
};

export type ItemEntrega = {
  texto: string;
  folio?: string | null;
  caso?: string | null;
  siguientePaso?: string;
  pregunta?: string;
};

export type EntregaHoy = {
  documentId: string;
  tipo: string;
  fecha: string;
  titulo: string;
  contenido: { titulo: string; items: ItemEntrega[]; notas?: string[] } | null;
};

export type PanelHoy = {
  fecha: string;
  persona: { nombre: string; horario: string; areas: string[]; nivel: string; veConfidencial: boolean } | null;
  vencidas: TareaHoy[];
  hoy: TareaHoy[];
  porAceptar: TareaHoy[];
  ultimoBrief: EntregaHoy | null;
  preguntasSinResponder: EntregaHoy[];
};
