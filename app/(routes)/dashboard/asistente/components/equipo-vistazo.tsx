"use client";

import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PanelHoy as Panel } from "@/types/agente";

/**
 * "El equipo de un vistazo" (dirección y control): una fila por persona con
 * semáforo, una sola frase y su avance. Sustituye leer listas largas: tocar a
 * alguien le pregunta al asistente qué pedirle. Sale de los datos del panel
 * (indicador de dirección y lista de control), sin IA.
 */

type Fila = { persona: string; color: "rojo" | "ambar" | "verde"; frase: string; porcentaje: number | null };

const SEMAFORO = {
  rojo: { punto: "bg-rose-500", barra: "bg-rose-500", fondo: "bg-rose-50/60" },
  ambar: { punto: "bg-amber-400", barra: "bg-amber-400", fondo: "bg-amber-50/50" },
  verde: { punto: "bg-emerald-500", barra: "bg-emerald-500", fondo: "bg-white" },
} as const;

export function filasEquipo(p: Panel): Fila[] {
  const cumplimiento = p.direccion?.cumplimiento ?? [];
  const alertas = p.rosa ?? [];
  const nombres = new Set<string>([...cumplimiento.map((c) => c.persona), ...alertas.map((a) => a.persona)]);
  const orden = { rojo: 0, ambar: 1, verde: 2 };
  return [...nombres]
    .map((persona): Fila => {
      const c = cumplimiento.find((x) => x.persona === persona);
      const suyas = alertas.filter((a) => a.persona === persona);
      const grave = suyas.find((a) => /vencid|sin avance|sin registrar nada/i.test(a.motivo));
      const leve = suyas[0];
      const porcentaje = c && c.meta > 0 ? Math.round(c.porcentaje) : null;
      if (grave) return { persona, color: "rojo", frase: /sin registrar nada/i.test(grave.motivo) ? "Sin registro hoy" : grave.motivo, porcentaje };
      if (leve) return { persona, color: "ambar", frase: leve.motivo, porcentaje };
      if (c?.faltaCaptura) return { persona, color: "ambar", frase: "Sin registro hoy", porcentaje };
      if (porcentaje != null && porcentaje < 50) return { persona, color: "ambar", frase: `Lleva ${c!.completadas} de ${c!.meta}`, porcentaje };
      return { persona, color: "verde", frase: c && c.meta > 0 ? `Lleva ${c.completadas} de ${c.meta}` : "Al día", porcentaje };
    })
    .sort((a, b) => orden[a.color] - orden[b.color] || a.persona.localeCompare(b.persona, "es"));
}

export default function EquipoVistazo({ panel, onPedir }: { panel: Panel; onPedir: (texto: string) => void }) {
  const filas = filasEquipo(panel);
  if (!filas.length) return null;
  const rojos = filas.filter((f) => f.color === "rojo").length;
  return (
    <section aria-label="El equipo de un vistazo" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">El equipo de un vistazo</p>
        <p className="text-xs text-slate-500">{rojos ? `${rojos} necesita${rojos === 1 ? "" : "n"} atención` : "Todo en orden"}</p>
      </div>
      <ul className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        {filas.map((f) => {
          const s = SEMAFORO[f.color];
          return (
            <li key={f.persona} className="border-b border-slate-100 last:border-0">
              <button
                type="button"
                onClick={() => onPedir(`¿Qué le pido hoy a ${f.persona}? Dime en 2 o 3 puntos y déjale la tarea si te digo que sí.`)}
                className={cn("flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50", s.fondo)}
              >
                <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", s.punto)} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{f.persona}</span>
                  <span className="block truncate text-xs text-slate-600">{f.frase}</span>
                </span>
                {f.porcentaje != null && (
                  <span className="hidden w-24 shrink-0 sm:block" aria-label={`Avance ${f.porcentaje}%`}>
                    <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <span className={cn("block h-full rounded-full", s.barra)} style={{ width: `${Math.min(100, f.porcentaje)}%` }} />
                    </span>
                  </span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
