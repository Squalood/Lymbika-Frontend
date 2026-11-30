"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, Circle, MessageCircleQuestion, Moon, PenLine, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AvanceDia, RutinaHoy } from "@/types/agente";

/**
 * "Mi jornada": lo primero que ve cada quien. El asistente trabaja para el
 * equipo, no al revés: aquí se le dice en palabras qué toca ahora, qué sigue y
 * cómo va, y los botones le piden al asistente que prepare el trabajo (en vez
 * de pedirle a la persona que capture para él).
 *
 * Todo sale de datos (GET /operacion/hoy: rutina del documento de funciones y
 * avance del día), sin IA: si el modelo falla, la tarjeta sigue diciendo qué
 * toca. Sin nombres de pacientes.
 */

export const PEDIDOS = {
  queHago: "¿Qué hago ahora? Prepárame lo que necesito.",
  cierre: "Cierra mi día: qué quedó hecho, qué falta y qué sigue mañana.",
} as const;

type Props = {
  rutina: RutinaHoy | null;
  avance: AvanceDia | null;
  vencidas: number;
  fueraDeJornada: boolean;
  /** Manda el pedido al chat del asistente. */
  onPedir: (texto: string) => void;
  /** Abre la plantilla para contarle al asistente lo que hizo (él lo registra). */
  onContar: () => void;
};

/** Lo que toca ahora, en una frase. */
export function fraseAhora(r: RutinaHoy | null, fueraDeJornada: boolean): string {
  if (r?.ahora) return `Ahora te toca: ${r.ahora.que}`;
  if (r?.siguiente) return `Tu siguiente bloque empieza a las ${horaInicio(r.siguiente.hora)}: ${r.siguiente.que}`;
  if (fueraDeJornada) return "Estás fuera de tu horario. Descansa; mañana te digo por dónde empezar.";
  return "Pregúntame qué sigue y te lo dejo preparado.";
}

/** Cómo va, en una frase (sin regaños). */
export function fraseAvance(a: AvanceDia | null, vencidas: number, fueraDeJornada: boolean): string | null {
  const v = vencidas > 0 ? ` Hay ${vencidas === 1 ? "1 pendiente vencido" : `${vencidas} pendientes vencidos`}; empecemos por ahí.` : "";
  if (fueraDeJornada || !a || a.meta <= 0) return v.trim() || null;
  const { completadas: c, meta: m, faltan: f, porcentaje: p } = a;
  if (p >= 100) return `¡Cumpliste lo de hoy! Llevas ${c} de ${m}.${v}`;
  if (p >= 60) return `Vas bien: llevas ${c} de ${m}, te ${f === 1 ? "falta 1" : `faltan ${f}`}.${v}`;
  if (p >= 30) return `Vas a medio camino: llevas ${c} de ${m}.${v}`;
  return `Llevas ${c} de ${m}. Pídeme por dónde empezar y te lo dejo listo.${v}`;
}

/** "08:00–09:00" → "08:00"; un texto sin hora queda igual. */
function horaInicio(hora: string) {
  return /^\d{1,2}:\d{2}/.exec(hora)?.[0] ?? hora;
}

type EstadoBloque = "hecho" | "ahora" | "pendiente" | null;

/** Estado de cada bloque según el que toca ahora (o el siguiente). Sin referencia, sin estado. */
function estados(r: RutinaHoy): EstadoBloque[] {
  const bloques = r.bloques ?? [];
  const igual = (x: { hora: string; que: string } | null) => (b: { hora: string; que: string }) => Boolean(x && b.hora === x.hora && b.que === x.que);
  const iAhora = bloques.findIndex(igual(r.ahora));
  const iSig = bloques.findIndex(igual(r.siguiente));
  const ref = iAhora >= 0 ? iAhora : iSig;
  if (ref < 0) return bloques.map(() => null);
  return bloques.map((_, i) => (i < ref ? "hecho" : i === iAhora ? "ahora" : "pendiente"));
}

function Anillo({ porcentaje }: { porcentaje: number }) {
  const p = Math.max(0, Math.min(100, Math.round(porcentaje)));
  const radio = 34;
  const vuelta = 2 * Math.PI * radio;
  return (
    <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24" role="img" aria-label={`Avance del día: ${p}%`}>
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={radio} fill="none" strokeWidth="8" className="stroke-white/20" />
        <circle
          cx="40"
          cy="40"
          r={radio}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="stroke-white transition-all duration-700"
          strokeDasharray={vuelta}
          strokeDashoffset={vuelta * (1 - p / 100)}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xl font-extrabold">{p}%</span>
    </div>
  );
}

export default function MiJornada({ rutina, avance, vencidas, fueraDeJornada, onPedir, onContar }: Props) {
  const [verDia, setVerDia] = useState(false);
  const bloques = rutina?.bloques ?? [];
  const est = rutina ? estados(rutina) : [];
  const conMeta = Boolean(avance && avance.meta > 0 && !fueraDeJornada);
  const avanceTexto = fraseAvance(avance, vencidas, fueraDeJornada);

  return (
    <section aria-label="Mi jornada" className="overflow-hidden rounded-2xl border bg-background">
      <div className="flex items-center gap-4 bg-gradient-to-br from-primary to-blue-600 px-4 py-4 text-white sm:px-5">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-100">Mi jornada{rutina?.puesto ? ` · ${rutina.puesto}` : ""}</p>
          <p className="text-lg font-semibold leading-snug sm:text-xl">{fraseAhora(rutina, fueraDeJornada)}</p>
          {rutina?.ahora && <p className="text-sm text-blue-100">{rutina.ahora.hora}</p>}
          {avanceTexto && <p className="text-sm text-white/90">{avanceTexto}</p>}
          {rutina?.ahora && rutina.siguiente && (
            <p className="text-xs text-blue-100">
              Después, {horaInicio(rutina.siguiente.hora)}: {rutina.siguiente.que}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onPedir(PEDIDOS.queHago)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-primary shadow-sm hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <PlayCircle className="h-4 w-4" aria-hidden />
              ¿Qué hago ahora?
            </button>
            <button
              type="button"
              onClick={onContar}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <PenLine className="h-4 w-4" aria-hidden />
              Cuéntame qué hiciste
            </button>
            <button
              type="button"
              onClick={() => onPedir(PEDIDOS.cierre)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Moon className="h-4 w-4" aria-hidden />
              Cierra mi día
            </button>
          </div>
        </div>
        {conMeta && <Anillo porcentaje={avance!.porcentaje} />}
      </div>

      {rutina && (rutina.mision || bloques.length > 0 || rutina.nota) && (
        <div className="px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setVerDia((v) => !v)}
            aria-expanded={verDia}
            className="flex w-full items-center justify-between gap-2 py-1 text-left text-sm font-semibold text-slate-800"
          >
            <span>Tu día{bloques.length ? ` (${bloques.length} bloques)` : ""}</span>
            <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", verDia && "rotate-180")} aria-hidden />
          </button>
          {verDia && (
            <div className="space-y-2 pb-2">
              {rutina.mision && (
                <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-950">
                  <b>Tu misión:</b> {rutina.mision}
                </p>
              )}
              {rutina.nota && <p className="text-xs text-muted-foreground">{rutina.nota}</p>}
              {bloques.length > 0 && (
                <ol className="divide-y">
                  {bloques.map((b, i) => (
                    <li key={`${b.hora}-${i}`} className={cn("flex items-start gap-2.5 py-2 text-sm", est[i] === "hecho" && "text-muted-foreground")}>
                      {est[i] === "hecho" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Ya pasó" />
                      ) : est[i] === "ahora" ? (
                        <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-label="Ahora" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                      )}
                      <div className="min-w-0">
                        <p className={cn("text-xs font-bold tracking-wide", est[i] === "ahora" ? "text-primary" : "text-slate-500")}>
                          {b.hora}
                          {est[i] === "ahora" && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">Ahora</span>}
                        </p>
                        <p className={cn(est[i] === "ahora" && "font-semibold text-slate-900")}>{b.que}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              <button
                type="button"
                onClick={() => onPedir("¿Dónde encuentro la información que necesito para lo que me toca ahora y a quién le pregunto?")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <MessageCircleQuestion className="h-4 w-4" aria-hidden />
                ¿Dónde encuentro lo que necesito?
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
