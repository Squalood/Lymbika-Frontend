import { ESTADO_COORDINADOR } from "@/lib/case/labels";
import type { PendienteBandeja } from "@/types/agente";

/**
 * Jornada guiada (LOS-002 v1.5, modo sombra N0–N1): ordena lo que ya está en la
 * bandeja y dice, en una línea, qué necesita la persona y qué se destraba al
 * resolverlo. No decide ni registra nada: el registro sigue siendo de la persona
 * con los controles existentes. Sin IA y solo con datos que ya trae la bandeja.
 *
 * Orden (LOS-002 §7, §8 y OM-4): 1) urgencias registradas, 2) bloqueos de
 * cirugías de los próximos 7 días, 3) avances hacia consulta, estudios o
 * cotización, 4) lo demás. Dentro de cada nivel, lo que vence antes.
 */

export type Nivel = "urgencia" | "cirugia" | "avance" | "resto";
export type Prioridad = { t: PendienteBandeja; nivel: Nivel; necesita: string; destraba: string };

const DIA = 86_400_000;
const AVANCE = new Set(["cita_especialidad", "agenda", "estudio", "cotizacion"]);

/** Días de hoy a la cirugía (null si no hay fecha). */
function diasACirugia(t: PendienteBandeja, hoy: string): number | null {
  const f = t.detalleCaso?.cirugia?.slice(0, 10) ?? t.titulo.match(/Cirugía[^(]*\((\d{4}-\d{2}-\d{2})/i)?.[1];
  if (!f) return null;
  return Math.round((Date.parse(`${f}T12:00:00`) - Date.parse(`${hoy}T12:00:00`)) / DIA);
}

export function nivelDe(t: PendienteBandeja, hoy: string): Nivel {
  if (t.prioridad === "urgente" || t.origen === "escalamiento" || /urgen|emergencia/i.test(t.titulo)) return "urgencia";
  const d = diasACirugia(t, hoy);
  if ((d !== null && d >= 0 && d <= 7) || /cirug[ií]a en riesgo/i.test(t.titulo)) return "cirugia";
  if (AVANCE.has(t.tipoTrabajo)) return "avance";
  return "resto";
}

/** Qué se destraba al resolverlo: lo que sigue en la ruta quirúrgica (LOS-002 §8). */
function destrabaDe(t: PendienteBandeja, nivel: Nivel, hoy: string): string {
  if (nivel === "urgencia") return "Quien debe atenderlo se entera hoy y el paciente no se queda esperando.";
  if (nivel === "cirugia") {
    const d = diasACirugia(t, hoy);
    return `La cirugía${d !== null ? (d === 0 ? " de hoy" : ` en ${d} ${d === 1 ? "día" : "días"}`) : ""} puede confirmarse sin bloqueos.`;
  }
  switch (t.tipoTrabajo) {
    case "estudio":
      return "Con el estudio listo, el caso pasa a cotización o a programación.";
    case "cotizacion":
      return "Con la cotización presentada, el paciente puede decidir y pasar a programación.";
    case "cita_especialidad":
    case "agenda":
      return "Con la cita confirmada, el paciente llega a su consulta.";
    default:
      return t.detalleCaso?.siguientePaso ? `El caso avanza a: ${t.detalleCaso.siguientePaso}.` : "El caso queda con su siguiente paso claro.";
  }
}

const ORDEN: Record<Nivel, number> = { urgencia: 0, cirugia: 1, avance: 2, resto: 3 };

export function priorizar(
  tareas: PendienteBandeja[],
  hoy: string,
  necesitaDe: (t: PendienteBandeja) => string,
  retomar?: string | null
): Prioridad[] {
  return tareas
    .map((t) => {
      const nivel = nivelDe(t, hoy);
      return { t, nivel, necesita: necesitaDe(t), destraba: destrabaDe(t, nivel, hoy) };
    })
    .sort((a, b) => {
      // Lo que la persona dejó a medias va primero, salvo que haya una urgencia.
      const ra = a.t.documentId === retomar && a.nivel !== "urgencia" && b.nivel !== "urgencia" ? -1 : 0;
      const rb = b.t.documentId === retomar && a.nivel !== "urgencia" && b.nivel !== "urgencia" ? -1 : 0;
      if (ra !== rb) return ra - rb;
      if (ORDEN[a.nivel] !== ORDEN[b.nivel]) return ORDEN[a.nivel] - ORDEN[b.nivel];
      return (a.t.vencimiento ?? "9999").localeCompare(b.t.vencimiento ?? "9999");
    });
}

/** Paquete de relevo (LOS-002 §9): ID, etapa, responsable y fecha; marca lo que falte. */
/**
 * `folio` solo va en el texto que se copia al grupo de WhatsApp (sin nombres de
 * pacientes); en pantalla la fila se reconoce por `paciente` y `que`.
 */
export type FilaRelevo = { folio: string; paciente: string; que: string; etapa: string; responsable: string | null; fecha: string | null };

export function relevoDe(tareas: PendienteBandeja[], necesitaDe: (t: PendienteBandeja) => string): FilaRelevo[] {
  return tareas.map((t) => ({
    folio: t.caso?.caseNumber ?? "Sin caso",
    paciente: t.caso ? (t.detalleCaso?.paciente ?? (t.detalleCaso?.servicio ? `Paciente · ${t.detalleCaso.servicio}` : "Paciente")) : "Sin caso",
    que: necesitaDe(t),
    etapa: (t.detalleCaso?.estado && ESTADO_COORDINADOR[t.detalleCaso.estado as keyof typeof ESTADO_COORDINADOR]) || t.detalleCaso?.estado || "—",
    responsable: t.detalleCaso?.responsableCaso?.nombre ?? t.responsable?.nombre ?? null,
    fecha: t.detalleCaso?.fechaSiguiente?.slice(0, 10) ?? t.vencimiento?.slice(0, 10) ?? null,
  }));
}

/** Texto del relevo para pegar en el grupo de coordinación: ID interno, sin datos clínicos ni nombres. */
export function textoRelevo(filas: FilaRelevo[], de: string | null): string {
  const lineas = filas.map(
    (f) => `• ${f.folio} · ${f.etapa} · ${f.responsable ?? "SIN RESPONSABLE"} · ${f.fecha ?? "SIN FECHA"}`
  );
  return [`Relevo${de ? ` de ${de}` : ""}: ${filas.length} ${filas.length === 1 ? "pendiente abierto" : "pendientes abiertos"}.`, ...lineas, "Responde «recibido» para tomarlos."].join("\n");
}
