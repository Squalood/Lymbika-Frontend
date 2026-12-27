"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Inbox, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PendienteTrabajo } from "@/types/agente";
import { suma, type PanoramaRapido } from "./panorama-rapido";

/**
 * Columna derecha de Lymbika IA en computadora (dic-2026, «versión de
 * escritorio»): en pantalla ancha sobraba espacio a los lados del chat. Aquí
 * va lo que toca (los primeros pendientes, con «Ayúdame») y, para quien lo
 * puede ver, cuatro cifras del día. Las cifras salen de GET /operacion/panorama
 * (sin IA); si Strapi no se lo da a esta persona, el bloque no aparece.
 * Solo se pide en pantallas anchas: en el teléfono esta columna no existe.
 */

function Cifra({ titulo, valor, alerta }: { titulo: string; valor: string; alerta?: boolean }) {
  return (
    <div className={cn("rounded-2xl px-3 py-2", alerta ? "bg-[#FFF1EC] ring-1 ring-[#FFD3C4]" : "bg-[#F4F8FF] ring-1 ring-[#E3EAF7]")}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className={cn("text-base font-extrabold leading-tight", alerta ? "text-[#D9481C]" : "text-navy")}>{valor}</p>
    </div>
  );
}

export default function ResumenLateral({
  pendientes,
  destacado,
  porHacer,
  deshabilitado,
  onAyuda,
  onVerTrabajo,
  onPanorama,
  className,
}: {
  pendientes: PendienteTrabajo[];
  destacado?: boolean;
  porHacer: number;
  deshabilitado: boolean;
  onAyuda: (p: PendienteTrabajo) => void;
  onVerTrabajo: () => void;
  onPanorama: () => void;
  className?: string;
}) {
  const [cifras, setCifras] = useState<PanoramaRapido | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(min-width: 1280px)").matches) return;
    const control = new AbortController();
    fetch("/api/agente/panorama", { cache: "no-store", signal: control.signal })
      .then((r) => (r.status === 200 ? r.json() : null))
      .then((j) => {
        const p = j?.data as PanoramaRapido | null;
        if (p?.ventas && p?.pacientes) setCifras(p);
      })
      .catch(() => {});
    return () => control.abort();
  }, []);

  const primeros = pendientes.slice(0, 3);

  return (
    <aside aria-label="Resumen del día" className={cn("w-72 shrink-0 flex-col gap-4", className)}>
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-bold text-navy">
            <Inbox className="h-4 w-4 text-[#2F6BFF]" aria-hidden /> {destacado ? "Otros pendientes" : "Lo que te toca"}
          </p>
          {!destacado && porHacer > 0 && <span className="min-w-6 rounded-full bg-[#c8d630] px-1.5 text-center text-xs font-bold leading-6 text-navy">{porHacer}</span>}
        </div>
        {primeros.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
            <CheckCircle2 className="h-4 w-4 text-[#0E9AA7]" aria-hidden /> {destacado ? "Sin otros pendientes." : "Nada pendiente por ahora."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {primeros.map((p) => (
              <li key={p.id} className="rounded-2xl bg-[#F4F8FF] p-3 ring-1 ring-[#E3EAF7]">
                <p className="line-clamp-2 text-sm font-semibold leading-snug text-navy">{p.accion || p.titulo}</p>
                {(p.paciente || p.motivoHoy) && (
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{[p.paciente, p.motivoHoy].filter(Boolean).join(" · ")}</p>
                )}
                <button
                  type="button"
                  onClick={() => onAyuda(p)}
                  disabled={deshabilitado}
                  className="mt-2 inline-flex h-8 items-center gap-1 rounded-full bg-[#2F6BFF] px-3 text-xs font-bold text-white transition hover:bg-[#245AE0] disabled:opacity-50"
                >
                  Ayúdame <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={onVerTrabajo} className="mt-3 text-sm font-semibold text-[#1F4FD1] underline-offset-4 hover:underline">
          Ver todo en Mi trabajo
        </button>
      </section>

      {cifras && (
        <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <p className="flex items-center gap-2 text-sm font-bold text-navy">
            <TrendingUp className="h-4 w-4 text-[#0E9AA7]" aria-hidden /> Hoy en Lymbika
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Cifra titulo="Ventas hoy" valor={suma(cifras.ventas.total.hoy)} />
            <Cifra titulo="Consultas hoy" valor={String(cifras.pacientes.consultasHoy)} />
            <Cifra titulo="Tareas atrasadas" valor={String(cifras.noCumplido.vencidas)} alerta={cifras.noCumplido.vencidas > 0} />
            <Cifra titulo="Casos sin siguiente paso" valor={String(cifras.pacientes.casosSinSiguienteAccion)} alerta={cifras.pacientes.casosSinSiguienteAccion > 0} />
          </div>
          <button
            type="button"
            onClick={onPanorama}
            disabled={deshabilitado}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-[#2F6BFF] text-sm font-bold text-white transition hover:bg-[#245AE0] disabled:opacity-50"
          >
            ¿Cómo vamos? Ver detalle y consejo
          </button>
        </section>
      )}
    </aside>
  );
}
