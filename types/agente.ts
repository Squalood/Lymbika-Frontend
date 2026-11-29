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

/** `nextActionOwner` llega como nombre visible, no como id. */
export type Cambio = { campo: CampoPropuesta; actual: unknown; propuesto: unknown };

export type PropuestaParaUI = {
  /** "P-" + 12 hex. Id corto que entiende el modelo. */
  propuestaId: string;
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
