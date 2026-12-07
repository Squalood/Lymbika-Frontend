"use client";

import { useState } from "react";
import { CalendarClock, ChevronRight, Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PanelHoy, TareaHoy } from "@/types/agente";
import { recordarPaciente, sinFolio } from "./sin-folio";

/**
 * "Tu día": las tareas del panel (escalados, vencidas, confidenciales y de hoy) como
 * tarjetas que se leen de un vistazo: paciente, qué hacer, para cuándo y, si va
 * tarde, los días de atraso en rojo. Solo pinta lo que ya trae `GET
 * /operacion/hoy`; no pide ni cambia nada. Tocar una tarjeta abre el detalle
 * de la bandeja si la tarea está ahí; "Ayúdame" se lo pide al asistente en el
 * chat (salvo las confidenciales: su título no va al modelo).
 */

const VISIBLES = 4;

function diasEntre(desde: string, hasta: string) {
  return Math.round((new Date(`${hasta}T12:00:00`).getTime() - new Date(`${desde}T12:00:00`).getTime()) / 86_400_000);
}

function paraCuando(t: TareaHoy, hoy: string): { texto: string; atraso: number } {
  const fecha = t.vencimiento?.slice(0, 10) ?? null;
  const atraso = t.diasAtraso ?? (fecha && fecha < hoy ? diasEntre(fecha, hoy) : 0);
  if (atraso > 0) return { texto: atraso === 1 ? "1 día de atraso" : `${atraso} días de atraso`, atraso };
  if (!fecha || fecha === hoy) return { texto: "Para hoy", atraso: 0 };
  const d = new Date(`${fecha}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
  return { texto: `Para el ${d}`, atraso: 0 };
}

export default function TuDiaTareas({
  panel,
  hoy,
  puedeAbrir,
  onAbrir,
  onPedir,
}: {
  panel: PanelHoy | null;
  hoy: string;
  puedeAbrir: (documentId: string) => boolean;
  onAbrir: (documentId: string) => void;
  onPedir: (texto: string) => void;
}) {
  const [todas, setTodas] = useState(false);
  if (!panel) return null;

  // Las de captura ("¿ya registraste…?") van en la pregunta rápida, no aquí.
  const vistas = new Set<string>();
  // Escalados arriba; luego lo demás (incluidas las confidenciales de quien las ve) de más a menos atraso.
  const tareas = [
    ...(panel.escalados ?? []),
    ...[...(panel.vencidas ?? []), ...(panel.confidenciales ?? []), ...(panel.hoy ?? [])]
      .map((t, i) => ({ t, i, atraso: paraCuando(t, hoy).atraso }))
      .sort((a, b) => b.atraso - a.atraso || a.i - b.i)
      .map((x) => x.t),
  ].filter((t) => !t.captura && !vistas.has(t.documentId) && vistas.add(t.documentId));
  const avance = panel.avance;
  if (!tareas.length && !avance) return null;
  const mostradas = todas ? tareas : tareas.slice(0, VISIBLES);

  return (
    <section aria-labelledby="titulo-tu-dia" className="space-y-3 border-b border-slate-100 px-4 py-5 sm:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titulo-tu-dia" className="text-lg font-bold text-slate-900">
          Tu día
        </h2>
        {tareas.length > 0 && (
          <span className="text-sm text-slate-500">
            {tareas.length} {tareas.length === 1 ? "tarea" : "tareas"}
          </span>
        )}
      </div>

      {avance && avance.meta > 0 && (
        <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/80">
          <div className="flex items-baseline justify-between gap-2 text-[15px]">
            <span className="font-semibold text-slate-800">Avance de hoy</span>
            <span className="tabular-nums font-bold text-navy">
              {avance.completadas} de {avance.meta}
            </span>
          </div>
          <div
            className="mt-2 h-3 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label="Avance de hoy"
            aria-valuemin={0}
            aria-valuemax={avance.meta}
            aria-valuenow={avance.completadas}
          >
            <div className="h-full rounded-full bg-navy transition-all duration-500" style={{ width: `${Math.min(100, Math.max(avance.completadas ? 4 : 0, avance.porcentaje))}%` }} />
          </div>
          <p className="mt-1.5 text-sm text-slate-500">{avance.faltan > 0 ? `Te ${avance.faltan === 1 ? "falta 1" : `faltan ${avance.faltan}`} para tu meta.` : "Llegaste a tu meta del día."}</p>
        </div>
      )}

      {tareas.length > 0 && (
        <ul className="grid gap-2.5 md:grid-cols-2">
          {mostradas.map((t, i) => {
            const c = paraCuando(t, hoy);
            // El folio es interno: el caso se reconoce por paciente y acción.
            recordarPaciente(t.caso?.caseNumber, t.caso?.paciente);
            const titulo = sinFolio(t.titulo) || "Tarea";
            const paciente = t.caso ? (t.caso.paciente ?? "Paciente") : "Sin caso";
            const servicio = t.caso?.servicio ?? null;
            const deQuien = t.caso?.paciente ? ` de ${t.caso.paciente}${servicio ? ` (${servicio})` : ""}` : servicio ? ` (${servicio})` : "";
            const abrir = puedeAbrir(t.documentId);
            const contenido = (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-navy/[0.06] px-2 py-0.5 text-xs font-semibold text-navy">{paciente}</span>
                  {t.confidencial && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                      <Lock className="h-3 w-3" aria-hidden /> Confidencial
                    </span>
                  )}
                  <span className={cn("ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", c.atraso > 0 ? "bg-red-50 text-red-700 ring-1 ring-red-200" : "bg-slate-100 text-slate-700")}>
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                    {c.texto}
                  </span>
                </div>
                <p className="mt-2 text-[16px] font-semibold leading-snug text-slate-900">{titulo}</p>
                {servicio && <p className="mt-0.5 truncate text-sm text-slate-500">{servicio}</p>}
              </>
            );
            const borde = c.atraso > 0 ? "ring-red-200" : "ring-slate-200";
            return (
              <li
                key={t.documentId}
                className="relative motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:fill-mode-both motion-safe:duration-500"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                {abrir ? (
                  <button
                    type="button"
                    onClick={() => onAbrir(t.documentId)}
                    className={cn(
                      "group relative block h-full w-full rounded-2xl bg-white p-4 pb-14 pr-9 text-left shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-navy/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.99]",
                      borde
                    )}
                  >
                    {contenido}
                    <ChevronRight className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-navy" aria-hidden />
                  </button>
                ) : (
                  <div className={cn("h-full rounded-2xl bg-white p-4 pb-14 shadow-sm ring-1", borde)}>{contenido}</div>
                )}
                {!t.confidencial && (
                  <button
                    type="button"
                    onClick={() => onPedir(`Ayúdame con esta tarea${deQuien}: «${titulo}». ¿Qué hago primero? Dímelo en 2 o 3 líneas.`)}
                    className="absolute bottom-3 left-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-navy/[0.06] px-3 text-sm font-semibold text-navy transition hover:bg-navy hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden /> Ayúdame
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {tareas.length > VISIBLES && (
        <button type="button" onClick={() => setTodas((v) => !v)} className="h-11 w-full rounded-full text-[15px] font-semibold text-primary ring-1 ring-slate-200 hover:bg-slate-50">
          {todas ? "Ver menos" : `Ver las ${tareas.length}`}
        </button>
      )}
    </section>
  );
}
