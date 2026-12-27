"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { recargarResumenContactos } from "@/app/data/actions/contactos-actions";
import type { ResumenContactos } from "@/app/data/services/case-admin-service";
import { cn } from "@/lib/utils";

const CANAL: Record<string, string> = { whatsapp: "WhatsApp", phone: "Llamada", in_person: "Presencial", web: "Web", sin_canal: "Sin canal" };

/**
 * Cierre del día (Fase 1). Solo cifras verificables de los casos (en el alcance de quien lo ve):
 * casos nuevos de hoy por canal (todas las entradas: página, asistente, Operación y esta
 * captura) y lo que pide acción en los abiertos. Mensajes y conversaciones de WhatsApp no llegan
 * al sistema todavía: se dice así en vez de mostrar un número.
 */
export default function CierreContactos({ inicial, onVerBandeja }: { inicial: ResumenContactos | null; onVerBandeja: (() => void) | null }) {
  const [r, setR] = useState(inicial);
  const [cargando, setCargando] = useState(false);
  if (!r) return null;
  const excepciones = [
    { n: r.paraHoy, t: "para hoy", tono: "azul" },
    { n: r.seguimientosVencidos, t: "vencidos", tono: "ambar" },
    { n: r.sinResponsable, t: "sin responsable", tono: "ambar" },
    { n: r.sinSiguientePaso, t: "sin siguiente paso", tono: "ambar" },
  ];
  const canales = Object.entries(r.nuevosPorCanal)
    .map(([c, n]) => `${n} ${CANAL[c] ?? c}`)
    .join(" · ");
  return (
    <section className="rounded-3xl bg-gradient-to-br from-[#eef3ff] to-[#e6f7f5] p-4 ring-1 ring-[#1f4fd8]/10" aria-label="Hoy en casos">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-[#1f4fd8]">Hoy</h2>
        <button
          type="button"
          aria-label="Actualizar"
          onClick={async () => {
            setCargando(true);
            setR((await recargarResumenContactos()) ?? r);
            setCargando(false);
          }}
          className="rounded-full p-1.5 text-[#1f4fd8]/70 hover:bg-white/60"
        >
          <RefreshCw className={cn("h-4 w-4", cargando && "animate-spin")} aria-hidden />
        </button>
      </div>
      <div className="mt-1 flex flex-wrap items-end gap-x-6 gap-y-2">
        <p className="text-2xl font-bold text-slate-900">
          {r.nuevosHoy} <span className="text-base font-medium text-slate-600">{r.nuevosHoy === 1 ? "caso nuevo" : "casos nuevos"}</span>
          {canales && <span className="ml-2 text-sm font-medium text-slate-500">{canales}</span>}
        </p>
        <ul className="flex flex-wrap gap-2">
          {excepciones.map((e) => (
            <li
              key={e.t}
              className={cn(
                "rounded-full px-3 py-1 text-sm font-semibold",
                !e.n ? "bg-white/70 text-slate-500" : e.tono === "azul" ? "bg-[#1f4fd8] text-white" : "bg-amber-100 text-amber-900"
              )}
            >
              {e.n} {e.t}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        De {r.abiertos} casos abiertos{r.incompleto ? " (se revisaron los primeros 500)" : ""}; los nuevos incluyen todas las entradas. Mensajes de WhatsApp: sin captura automática todavía.
        {onVerBandeja && excepciones.slice(1).some((e) => e.n) && (
          <>
            {" "}
            <button type="button" onClick={onVerBandeja} className="font-semibold text-[#1f4fd8] hover:underline">
              Resolver en la bandeja →
            </button>
          </>
        )}
      </p>
    </section>
  );
}
