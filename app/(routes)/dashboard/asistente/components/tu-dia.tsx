"use client";

import { Flame, Trophy } from "lucide-react";
import type { PanelHoy as Panel } from "@/types/agente";
import type { Accion } from "./acciones-rapidas";
import Herramientas from "./herramientas";

/**
 * "Tu día": cuánto llevas (anillo de avance con una frase que anima) y tus
 * atajos de un toque. Sustituye a la sección de rutina e indicadores, que
 * se sentía burocrática; el detalle sigue a un toque más abajo.
 */
function frase(p: number) {
  if (p >= 100) return { titulo: "Meta del día cumplida", texto: "Lo que sigue suma de más. Gracias por empujar.", icono: Trophy };
  if (p >= 70) return { titulo: "Ya casi", texto: "Unas cuantas más y cierras el día.", icono: Flame };
  if (p >= 30) return { titulo: "Vas tomando ritmo", texto: "Sigue con lo siguiente de arriba.", icono: Flame };
  return { titulo: "Arranquemos", texto: "El primer pendiente es el más fácil: está arriba.", icono: Flame };
}

export default function TuDia({ panel, onHerramienta }: { panel: Panel | null; onHerramienta: (h: Pick<Accion, "mensaje" | "plantilla" | "atender" | "foto">) => void }) {
  if (!panel) return null;
  const a = panel.avance;
  const p = a && a.meta > 0 ? Math.min(100, Math.round(a.porcentaje)) : null;
  const f = frase(p ?? 0);
  const Icono = f.icono;
  const R = 26;
  const C = 2 * Math.PI * R;
  return (
    <section aria-label="Tu día" className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80">
      {p != null && a && (
        <div className="flex items-center gap-4 bg-gradient-to-r from-amber-50 via-white to-emerald-50 px-5 py-4 sm:px-6">
          <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r={R} fill="none" stroke="currentColor" strokeWidth="7" className="text-slate-100" />
            <circle
              cx="32"
              cy="32"
              r={R}
              fill="none"
              stroke="url(#avance)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - p / 100)}
              className="transition-all duration-700"
            />
            <defs>
              <linearGradient id="avance" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
          </svg>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[17px] font-extrabold text-slate-900">
              <Icono className="h-5 w-5 text-amber-500" aria-hidden /> {f.titulo}
            </p>
            <p className="text-[15px] text-slate-600">
              Llevas <b className="text-slate-900">{a.completadas}</b> de {a.meta} hoy. {f.texto}
            </p>
          </div>
        </div>
      )}
      <div className="px-4 py-4 sm:px-6">
        <Herramientas panel={panel} onHerramienta={onHerramienta} />
      </div>
    </section>
  );
}
