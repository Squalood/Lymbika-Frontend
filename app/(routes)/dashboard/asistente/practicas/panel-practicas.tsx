"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { practicasEquipo } from "../consulta/acciones";
import type { Practica } from "../consulta/tipos";

const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }) : "—");
const dia = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
const duracion = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`);
type Filtro = "todos" | "activos" | "en_camino";

/** Estado en vivo por doctor (su práctica más reciente) y tabla de todas, de la más nueva a la más vieja. */
export default function PanelPracticas({ inicial }: { inicial: Practica[] }) {
  const [lista, setLista] = useState(inicial);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [cargando, setCargando] = useState(false);

  async function recargar() {
    setCargando(true);
    const r = await practicasEquipo();
    setCargando(false);
    if (r.ok) setLista(r.data);
  }

  // Cada minuto, para ver llegar a los que van en camino sin recargar la página.
  useEffect(() => {
    const t = setInterval(() => void recargar(), 60_000);
    return () => clearInterval(t);
  }, []);

  const porDoctor = useMemo(() => {
    const m = new Map<string, Practica>();
    for (const p of lista) if (p.doctor && !m.has(p.doctor.documentId)) m.set(p.doctor.documentId, p);
    return [...m.values()];
  }, [lista]);
  const visibles = porDoctor.filter((p) => filtro === "todos" || (filtro === "activos" ? p.estado === "activa" : p.estado === "en_camino"));
  const tabla = filtro === "todos" ? lista : lista.filter((p) => visibles.some((v) => v.doctor?.documentId === p.doctor?.documentId));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-[#fd5704]">EQUIPO LYMBIKA</p>
          <h1 className="text-2xl font-extrabold text-[#021e59] sm:text-3xl">Prácticas de los doctores</h1>
          <p className="text-sm text-muted-foreground">A qué hora abre y cierra su práctica cada doctor, a qué hora dijo que llegaba y cuándo llegó. Últimos 7 días.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {([["todos", "Todos"], ["activos", "Activos"], ["en_camino", "En camino"]] as const).map(([v, t]) => (
            <button key={v} type="button" onClick={() => setFiltro(v)} aria-pressed={filtro === v} className={`h-10 rounded-full border-2 px-4 text-sm font-bold ${filtro === v ? "border-[#021e59] bg-[#021e59] text-white" : "border-slate-200 bg-background text-[#021e59]"}`}>
              {t}
            </button>
          ))}
          <button type="button" onClick={() => void recargar()} aria-label="Actualizar" className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-200 bg-background">
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="rounded-2xl bg-background p-5 text-sm text-muted-foreground">{lista.length ? "Nadie en este estado ahora." : "Todavía ningún doctor ha abierto su práctica en los últimos 7 días."}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visibles.map((p) => {
            const tono = p.estado === "activa" ? { c: "#0b7d6e", f: "#e3f5f2" } : p.estado === "en_camino" ? { c: "#c24a05", f: "#fff0e8" } : { c: "#5a6478", f: "#eef1f6" };
            const estado =
              p.estado === "activa"
                ? `● ${p.modalidad === "videollamada" ? "Videollamada" : "Activo"} desde ${hora(p.llegoEn ?? p.abiertaEn)}`
                : p.estado === "en_camino"
                  ? `En camino · llega ${hora(p.llegadaEstimada)}`
                  : "Desconectado";
            return (
              <div key={p.documentId} className="space-y-2 rounded-2xl border-t-[6px] bg-background p-4 shadow-sm" style={{ borderTopColor: tono.c }}>
                <p className="font-extrabold text-[#021e59]">{p.doctor?.nombre}</p>
                <span className="inline-block rounded-full px-2.5 py-1 text-xs font-extrabold" style={{ color: tono.c, background: tono.f }}>{estado}</span>
                <p className="text-xs text-muted-foreground">
                  {p.estado === "cerrada"
                    ? `Última: ${dia(p.abiertaEn)}, ${hora(p.llegoEn ?? p.abiertaEn)} a ${hora(p.cerradaEn)}`
                    : `Abrió a las ${hora(p.abiertaEn)}${p.retraso !== null ? ` · ${p.retraso > 0 ? `${p.retraso} min tarde` : "a tiempo"}` : ""}`}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl bg-background shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3">Doctor</th>
              <th scope="col" className="px-4 py-3">Día</th>
              <th scope="col" className="px-4 py-3">Abrió</th>
              <th scope="col" className="px-4 py-3">Dijo que llegaba</th>
              <th scope="col" className="px-4 py-3">Llegó</th>
              <th scope="col" className="px-4 py-3">Cerró</th>
              <th scope="col" className="px-4 py-3 text-right">Atendiendo</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {tabla.map((p) => (
              <tr key={p.documentId}>
                <th scope="row" className="px-4 py-3 text-left font-semibold text-[#021e59]">{p.doctor?.nombre ?? "—"}</th>
                <td className="px-4 py-3">{dia(p.abiertaEn)}</td>
                <td className="px-4 py-3">{hora(p.abiertaEn)} · {p.modalidad === "videollamada" ? "videollamada" : p.llegadaEstimada ? "en camino" : "consultorio"}</td>
                <td className="px-4 py-3">{p.llegadaEstimada ? hora(p.llegadaEstimada) : "—"}</td>
                <td className="px-4 py-3">
                  {hora(p.llegoEn)}
                  {p.retraso !== null && p.retraso > 5 && <span className="ml-1 text-xs font-bold text-[#c24a05]">+{p.retraso} min</span>}
                </td>
                <td className="px-4 py-3">{p.estado === "cerrada" ? `${hora(p.cerradaEn)}${p.cierreAutomatico ? " (sola)" : ""}` : <span className="font-bold text-[#0b7d6e]">abierta</span>}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{duracion(p.minutos)}</td>
              </tr>
            ))}
            {!tabla.length && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Sin prácticas.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
