"use client";

import { useEffect, useState } from "react";
import { ChevronDown, MessageCircleQuestion, Moon, PenLine, PlayCircle } from "lucide-react";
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
  /** documentId de quien entra y día: la clave de sus palomitas en el navegador. */
  yo: string | null;
  fecha: string;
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
  if (fueraDeJornada) {
    const faltan = (r?.esperados ?? []).filter((e) => e.hoy === 0);
    return faltan.length
      ? `Ya terminó tu horario. Solo te faltó registrar ${faltan.map((e) => e.etiqueta.toLowerCase()).join(", ")}: cuéntamelo en un mensaje y queda listo.`
      : "Ya terminó tu horario y no te falta nada. Descansa; mañana te digo por dónde empezar.";
  }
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

/**
 * Rutina por hitos: el documento de funciones trae "qué debe quedar hecho" en
 * lugar de horarios (ningún renglón empieza con hora). Entonces no hay "bloque
 * de ahora" y se habla de hitos, no de bloques.
 */
export function esPorHitos(bloques: Array<{ hora: string }> | null | undefined): boolean {
  return Boolean(bloques?.length) && bloques!.every((b) => !/^\d{1,2}:\d{2}/.test(b.hora.trim()));
}

/** Avance por bloques (o hitos) de la rutina (palomitas de "Tu día"), en una frase. */
export function fraseBloques(hechos: number, total: number, unidad: "bloques" | "hitos" = "bloques"): string {
  if (!total) return "";
  const p = Math.round((hechos / total) * 100);
  if (hechos >= total) return `¡Completaste los ${total} ${unidad} de tu día!`;
  if (hechos === 0) return `Llevas 0 de ${total} ${unidad}. Marca cada uno al ${unidad === "hitos" ? "cumplirlo" : "terminarlo"}.`;
  return `Llevas ${hechos} de ${total} ${unidad} de tu día (${p}%).`;
}

/** Palomitas del día en el navegador, por cuenta y día. Si no se puede guardar, solo duran la visita. */
function claveBloques(yo: string | null, fecha: string) {
  return yo ? `mi-jornada:v1:${yo}:${fecha}` : null;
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

export default function MiJornada({ yo, fecha, rutina, avance, vencidas, fueraDeJornada, onPedir, onContar }: Props) {
  const bloques = rutina?.bloques ?? [];
  const [verDia, setVerDia] = useState(true);
  const [hechos, setHechos] = useState<number[]>([]);
  const clave = claveBloques(yo, fecha);

  // Se lee después de montar: el servidor no conoce el navegador.
  useEffect(() => {
    if (!clave) return;
    try {
      const v = JSON.parse(localStorage.getItem(clave) ?? "[]");
      if (Array.isArray(v)) setHechos(v.filter((n) => Number.isInteger(n)));
    } catch {
      /* sin almacenamiento: solo dura la visita */
    }
  }, [clave]);

  function marcar(i: number) {
    setHechos((v) => {
      const sig = v.includes(i) ? v.filter((n) => n !== i) : [...v, i];
      try {
        if (clave) localStorage.setItem(clave, JSON.stringify(sig));
      } catch {
        /* sin almacenamiento */
      }
      return sig;
    });
  }

  const est = rutina ? estados(rutina) : [];
  const hechosValidos = hechos.filter((i) => i < bloques.length).length;
  const porBloques = bloques.length > 0;
  const unidad = esPorHitos(bloques) ? "hitos" : "bloques";
  const conMeta = Boolean(avance && avance.meta > 0 && !fueraDeJornada);
  const porcentaje = porBloques ? Math.round((hechosValidos / bloques.length) * 100) : conMeta ? avance!.porcentaje : null;
  const avanceTexto = [porBloques ? fraseBloques(hechosValidos, bloques.length, unidad) : null, fraseAvance(porBloques ? null : avance, vencidas, fueraDeJornada)]
    .filter(Boolean)
    .join(" ");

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
        {porcentaje != null && (
          <div className="flex flex-col items-center gap-1">
            <Anillo porcentaje={porcentaje} />
            {porBloques && (
              <span className="text-[11px] text-blue-100">
                {hechosValidos} de {bloques.length} {unidad}
              </span>
            )}
          </div>
        )}
      </div>

      {rutina && (rutina.mision || bloques.length > 0 || rutina.nota) && (
        <div className="px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setVerDia((v) => !v)}
            aria-expanded={verDia}
            className="flex w-full items-center justify-between gap-2 py-1 text-left text-sm font-semibold text-slate-800"
          >
            <span>Tu día{bloques.length ? ` (${bloques.length} ${unidad})` : ""}</span>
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
                    <li key={`${b.hora}-${i}`} className="flex items-start gap-2.5 py-2 text-sm">
                      <input
                        type="checkbox"
                        id={`bloque-${i}`}
                        checked={hechos.includes(i)}
                        onChange={() => marcar(i)}
                        className="mt-1 h-4 w-4 shrink-0 accent-primary"
                        aria-label={`Marcar como hecho: ${b.que}`}
                      />
                      <label htmlFor={`bloque-${i}`} className="min-w-0 cursor-pointer">
                        <span className={cn("block text-xs font-bold tracking-wide", est[i] === "ahora" ? "text-primary" : "text-slate-500")}>
                          {b.hora}
                          {est[i] === "ahora" && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">Ahora</span>}
                          {est[i] === "hecho" && !hechos.includes(i) && <span className="ml-2 text-[11px] font-medium text-amber-700">¿Ya quedó?</span>}
                        </span>
                        <span className={cn("block", hechos.includes(i) ? "text-muted-foreground line-through" : est[i] === "ahora" && "font-semibold text-slate-900")}>{b.que}</span>
                      </label>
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
