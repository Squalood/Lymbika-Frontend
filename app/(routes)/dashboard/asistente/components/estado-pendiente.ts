import type { EstadoPendiente } from "@/types/agente";

/**
 * Color reservado para estados: cada uno se distingue de un vistazo (punto,
 * etiqueta y borde). El resto de la pantalla es neutro y azul marino.
 */
export const ESTADO: Record<EstadoPendiente, { etiqueta: string; chip: string; punto: string; borde: string }> = {
  accionable: { etiqueta: "Para hoy", chip: "bg-navy/[0.07] text-navy ring-navy/15", punto: "bg-navy", borde: "border-l-navy" },
  por_tomar: { etiqueta: "Por tomar", chip: "bg-slate-100 text-slate-700 ring-slate-300", punto: "bg-slate-400", borde: "border-l-slate-300" },
  estudio_disponible: { etiqueta: "Estudio disponible", chip: "bg-sky-50 text-sky-800 ring-sky-200", punto: "bg-sky-500", borde: "border-l-sky-500" },
  en_espera: { etiqueta: "En espera de respuesta", chip: "bg-amber-50 text-amber-900 ring-amber-200", punto: "bg-amber-500", borde: "border-l-amber-400" },
  requiere_decision: { etiqueta: "Requiere decisión", chip: "bg-rose-50 text-rose-800 ring-rose-200", punto: "bg-rose-500", borde: "border-l-rose-500" },
};

/** Clave de operación nueva para una acción (se repite tal cual al reintentar). */
export const nuevaOpKey = (prefijo: string) => `mt:${prefijo}:${crypto.randomUUID()}`;

const FECHA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "America/Ciudad_Juarez" });
const FECHA_HORA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Ciudad_Juarez" });

export const fechaCorta = (iso: string | null | undefined) => (iso ? FECHA.format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)) : "");
export const fechaHora = (iso: string | null | undefined) => (iso ? FECHA_HORA.format(new Date(iso)) : "");

/** Confirmaciones de «Mi trabajo» arriba: abajo taparían el botón del pulgar en el teléfono. */
export const ARRIBA = { position: "top-center" } as const;
