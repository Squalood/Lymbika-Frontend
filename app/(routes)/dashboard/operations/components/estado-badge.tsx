import { cn } from "@/lib/utils";
import { ESTADO_CONTACTO, ESTADO_COORDINADOR, PRIORIDAD, etapaDe, type Etapa } from "@/lib/case/labels";
import { CaseEstado, CaseEstadoContacto, CasePriority } from "@/types/case";

const COLOR_ETAPA: Record<Etapa, string> = {
  valoracion: "bg-indigo-100 text-indigo-800",
  decision: "bg-amber-100 text-amber-800",
  programacion: "bg-teal-100 text-teal-800",
  seguimiento: "bg-emerald-100 text-emerald-800",
  cerrado: "bg-gray-200 text-gray-700",
};

/** Etapa (de las 5) con el estado detallado debajo. */
export function EtapaBadge({ estado }: { estado: CaseEstado }) {
  const etapa = etapaDe(estado);
  return (
    <div className="space-y-0.5">
      <span
        className={cn(
          "inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
          COLOR_ETAPA[etapa.clave]
        )}
      >
        {etapa.label}
      </span>
      {etapa.estados.length > 1 && (
        <div className="text-xs text-muted-foreground">{ESTADO_COORDINADOR[estado]}</div>
      )}
    </div>
  );
}

const COLOR_ESTADO: Record<CaseEstado, string> = {
  new: "bg-blue-100 text-blue-800",
  in_coordination: "bg-indigo-100 text-indigo-800",
  in_assessment: "bg-violet-100 text-violet-800",
  in_decision: "bg-amber-100 text-amber-800",
  scheduled: "bg-teal-100 text-teal-800",
  in_surgery: "bg-cyan-100 text-cyan-800",
  in_follow_up: "bg-emerald-100 text-emerald-800",
  closed_won: "bg-green-100 text-green-800",
  closed_lost: "bg-gray-200 text-gray-700",
};

export function EstadoBadge({ estado }: { estado: CaseEstado }) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        COLOR_ESTADO[estado]
      )}
    >
      {ESTADO_COORDINADOR[estado]}
    </span>
  );
}

export function PrioridadBadge({ prioridad }: { prioridad: CasePriority | null }) {
  if (!prioridad || prioridad === "normal") return null;
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium",
        prioridad === "urgent" && "bg-red-100 text-red-800",
        prioridad === "high" && "bg-orange-100 text-orange-800",
        prioridad === "low" && "bg-gray-100 text-gray-600"
      )}
    >
      {PRIORIDAD[prioridad]}
    </span>
  );
}

const TONO_CONTACTO: Record<CaseEstadoContacto, string> = {
  agendado: "bg-emerald-100 text-emerald-800",
  esperando_respuesta: "bg-amber-100 text-amber-900",
  declino: "bg-gray-100 text-gray-600",
  escalado: "bg-red-100 text-red-800",
};

/** Estado del contacto de WhatsApp y, si la hay, la consulta agendada. */
export function ContactoBadge({ estado, cita }: { estado?: CaseEstadoContacto | null; cita?: string | null }) {
  if (!estado) return null;
  const hora = cita
    ? new Intl.DateTimeFormat("es-MX", { timeZone: "America/Ciudad_Juarez", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(cita))
    : null;
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONO_CONTACTO[estado])}>
      WhatsApp: {ESTADO_CONTACTO[estado]}
      {estado === "agendado" && hora ? ` · ${hora}` : ""}
    </span>
  );
}

export function UrgenteBadge() {
  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
      Posible emergencia
    </span>
  );
}
