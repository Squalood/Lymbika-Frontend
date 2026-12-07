"use client";

import Link from "next/link";
import { BarChart3, ClipboardCheck, Eye, FileText, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CumplimientoPersona, IndicadorDireccion, PendienteRosa, ReporteHoy } from "@/types/agente";
import { enLinea, hrefCaso } from "./texto-seguro";
import { sinFolio } from "./sin-folio";

/**
 * Lo que solo ven control (Rosa: a quién revisar y la supervisión de las
 * 17:30) y dirección (cumplimiento por persona con evidencia, contactos
 * registrados por persona y canal, casos sin movimiento y falta de captura).
 * Solo nombres del equipo: nunca nombres de pacientes ni folios (el folio es
 * interno; los enlaces a casos van por documentId).
 */

const horas = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ""}`.trim() : `${min} min`);

function Reporte({ r, icono: Icono, clase }: { r: ReporteHoy; icono: typeof FileText; clase: string }) {
  const c = r.contenido;
  if (!c) return null;
  return (
    <details className={cn("group rounded-xl border p-3", clase)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold">
        <Icono className="h-4 w-4" aria-hidden />
        {c.titulo || r.titulo}
        <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">Ver</span>
      </summary>
      <ul className="mt-2 space-y-1.5 text-sm">
        {c.items.map((i, n) => (
          <li key={n}>
            {enLinea(i.texto, `${r.documentId}-${n}`)}
            {i.siguientePaso && <span className="block text-xs text-muted-foreground">→ {i.siguientePaso}</span>}
          </li>
        ))}
      </ul>
      {c.notas?.map((n, k) => (
        <p key={k} className="mt-2 text-xs text-muted-foreground">
          {n}
        </p>
      ))}
    </details>
  );
}

export function ListaRosa({ rosa, supervision }: { rosa: PendienteRosa[]; supervision: ReporteHoy | null }) {
  if (!rosa.length && !supervision) return null;
  return (
    <div className="space-y-2 rounded-xl border border-orange-200 bg-orange-50/50 px-3 py-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-orange-900">
        <Eye className="h-4 w-4" aria-hidden /> Para revisar con el equipo
      </h2>
      {rosa.length > 0 && (
        <ul className="divide-y divide-black/5">
          {rosa.map((p, i) => (
            <li key={`${p.persona}-${i}`} className="py-2 text-sm">
              <span className="font-semibold">{p.persona}</span>: {p.motivo}
              {p.minutos != null && <span className="text-orange-800"> ({horas(p.minutos)})</span>}
              {p.siguiente && <span className="block text-xs text-muted-foreground">→ Siguiente: {p.siguiente}</span>}
            </li>
          ))}
        </ul>
      )}
      {supervision && <Reporte r={supervision} icono={ClipboardCheck} clase="border-orange-200 bg-background" />}
    </div>
  );
}

function FilaCumplimiento({ c }: { c: CumplimientoPersona }) {
  const color = c.porcentaje >= 80 ? "bg-blue-500" : c.porcentaje >= 50 ? "bg-amber-500" : "bg-red-500";
  return (
    <li className="py-2 text-sm">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 flex-1 font-medium">{c.persona}</span>
          {c.faltaCaptura && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200">Falta de captura</span>}
          <span className="tabular-nums text-xs text-muted-foreground">
            {c.completadas}/{c.meta} · {c.registros} reg.
          </span>
          <span className="w-10 text-right font-semibold tabular-nums">{c.porcentaje}%</span>
        </summary>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
          <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, c.porcentaje)}%` }} />
        </div>
        {c.evidencia.length > 0 ? (
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {c.evidencia.map((e, i) => (
              <li key={i}>
                ✓ {sinFolio(e.titulo)}
                {e.evidencia && <span className="block pl-3 italic">“{e.evidencia}”</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Sin tareas completadas hoy.</p>
        )}
      </details>
    </li>
  );
}

export function IndicadorDelDia({ d, cierre }: { d: IndicadorDireccion; cierre: ReporteHoy | null }) {
  const canales = Object.entries(d.contactos.porCanal);
  return (
    <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 px-3 py-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
        <BarChart3 className="h-4 w-4" aria-hidden /> Indicador del día (dirección)
      </h2>

      <section aria-label="Cumplimiento por persona">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-900/70">Cumplimiento</h3>
        {d.cumplimiento.length ? (
          <ul className="divide-y divide-black/5">
            {d.cumplimiento.map((c) => (
              <FilaCumplimiento key={c.persona} c={c} />
            ))}
          </ul>
        ) : (
          <p className="py-1 text-xs text-muted-foreground">Nadie del equipo tiene jornada capturada (Configuración › Equipo).</p>
        )}
      </section>

      <section aria-label="Contactos registrados">
        <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-indigo-900/70">
          <Users className="h-3.5 w-3.5" aria-hidden /> Contactos registrados hoy: {d.contactos.total}
        </h3>
        {canales.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {canales.map(([canal, n]) => (
              <span key={canal} className="rounded-full bg-white px-2 py-0.5 text-xs ring-1 ring-indigo-200">
                {canal}: <b>{n}</b>
              </span>
            ))}
          </div>
        )}
        {d.contactos.porPersona.length > 0 && (
          <ul className="mt-1 text-xs">
            {d.contactos.porPersona.map((p) => (
              <li key={p.persona}>
                {p.persona}: <b>{p.total}</b>{" "}
                <span className="text-muted-foreground">
                  ({Object.entries(p.canales)
                    .map(([c, n]) => `${c} ${n}`)
                    .join(", ")})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Casos sin movimiento">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-900/70">Casos abiertos sin movimiento hoy: {d.sinMovimiento.total}</h3>
        {d.sinMovimiento.casos.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
            {/* El servicio solo manda documentId y folio: sin nombre, se numeran (el folio no se pinta). */}
            {d.sinMovimiento.casos.slice(0, 30).map((c, n) => (
              <Link key={c.documentId} href={hrefCaso(c.folio, c.documentId)} className="rounded bg-white px-1.5 py-0.5 font-medium text-primary ring-1 ring-indigo-200 hover:underline">
                Caso {n + 1}
              </Link>
            ))}
            {d.sinMovimiento.total > 30 && <span className="text-muted-foreground">y {d.sinMovimiento.total - 30} más</span>}
          </p>
        )}
      </section>

      {d.faltaCaptura.length > 0 && (
        <p className="text-xs text-red-800">
          <b>Falta de captura:</b> {d.faltaCaptura.join(", ")}
        </p>
      )}

      {cierre && <Reporte r={cierre} icono={FileText} clase="border-indigo-200 bg-background" />}
    </div>
  );
}
