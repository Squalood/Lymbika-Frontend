"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, FolderKanban, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { agregarRequisito, cambiarEstadoProyecto } from "@/app/data/actions/agente-actions";
import { fechaCorta } from "@/lib/case/operations";
import type { ProyectoHoy } from "@/types/agente";

/**
 * Proyectos abiertos (p. ej. Regulatorio Farma RC), arriba del panel de
 * supervisión y de dirección hasta que se cierren. Cada requisito lleva fecha
 * y se cierra con evidencia (desde la lista de tareas de quien lo tiene).
 * Supervisión y dirección capturan requisitos y cierran el proyecto: el
 * asistente no inventa trámites, por eso aquí no hay sugerencias.
 */
export default function ProyectosHoy({ proyectos, hoy, onCambio }: { proyectos: ProyectoHoy[]; hoy: string; onCambio: () => void }) {
  if (!proyectos.length) return null;
  return (
    <div className="space-y-2">
      {proyectos.map((p) => (
        <Proyecto key={p.clave} p={p} hoy={hoy} onCambio={onCambio} />
      ))}
    </div>
  );
}

function Proyecto({ p, hoy, onCambio }: { p: ProyectoHoy; hoy: string; onCambio: () => void }) {
  const [agregando, setAgregando] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [fecha, setFecha] = useState("");
  const [guardando, startTransition] = useTransition();
  const porcentaje = p.total ? Math.round((p.hechas / p.total) * 100) : 0;

  function agregar() {
    startTransition(async () => {
      const r = await agregarRequisito({ proyecto: p.clave, titulo, vencimiento: fecha });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Requisito agregado.");
      setTitulo("");
      setFecha("");
      setAgregando(false);
      onCambio();
    });
  }

  function cerrar() {
    startTransition(async () => {
      const r = await cambiarEstadoProyecto(p.clave, "cerrado");
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${p.nombre} cerrado.`);
      onCambio();
    });
  }

  return (
    <section aria-label={`Proyecto ${p.nombre}`} className="rounded-xl border border-indigo-200 bg-indigo-50/50 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-indigo-900">
          <FolderKanban className="h-4 w-4" aria-hidden />
          {p.nombre}
        </h2>
        <span className="text-xs text-indigo-900/80">
          {p.total ? `${p.hechas} de ${p.total} listos` : "Sin requisitos capturados"}
          {p.vencidas > 0 && <span className="ml-2 font-semibold text-red-700">{p.vencidas} vencido{p.vencidas === 1 ? "" : "s"}</span>}
          {p.sinEvidencia > 0 && <span className="ml-2 font-semibold text-amber-700">{p.sinEvidencia} sin evidencia</span>}
        </span>
      </div>
      {p.total > 0 && (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-indigo-100" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-indigo-500" style={{ width: `${porcentaje}%` }} />
        </div>
      )}
      {p.tareas.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {p.tareas.map((t) => {
            const hecha = t.estado === "hecha";
            return (
              <li key={t.documentId} className="flex flex-wrap items-baseline gap-x-2">
                {hecha ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Listo" /> : <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-400" aria-hidden />}
                <span className={cn(hecha && "text-muted-foreground line-through decoration-slate-300")}>{t.titulo}</span>
                <span className={cn("text-xs", t.diasAtraso ? "font-medium text-red-700" : "text-muted-foreground")}>
                  {hecha
                    ? t.evidencia
                      ? `evidencia: ${t.evidencia.slice(0, 60)}`
                      : "sin evidencia"
                    : t.diasAtraso
                      ? `${t.diasAtraso} día${t.diasAtraso === 1 ? "" : "s"} de atraso`
                      : t.vencimiento
                        ? t.vencimiento === hoy
                          ? "vence hoy"
                          : `vence ${fechaCorta(t.vencimiento)}`
                        : ""}
                  {t.responsable && !hecha ? ` · ${t.responsable}` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {p.puedeCapturar && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {!agregando && (
            <Button type="button" size="sm" variant="outline" className="h-8 border-indigo-200 bg-background text-indigo-800" onClick={() => setAgregando(true)}>
              <Plus className="mr-1 h-4 w-4" aria-hidden />
              Agregar requisito
            </Button>
          )}
          {p.cerrable && !agregando && (
            <Button type="button" size="sm" className="h-8 bg-indigo-600 hover:bg-indigo-700" onClick={cerrar} disabled={guardando}>
              {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : null}
              Cerrar proyecto
            </Button>
          )}
          {agregando && (
            <form
              className="flex w-full flex-wrap items-center gap-2"
              onSubmit={(ev) => {
                ev.preventDefault();
                agregar();
              }}
            >
              <label htmlFor={`req-${p.clave}`} className="sr-only">
                Requisito
              </label>
              <Input
                id={`req-${p.clave}`}
                value={titulo}
                onChange={(ev) => setTitulo(ev.target.value)}
                maxLength={200}
                placeholder="Requisito, tal como lo pide el trámite"
                className="h-9 min-w-[12rem] flex-1 bg-background"
                autoFocus
                required
              />
              <label htmlFor={`req-fecha-${p.clave}`} className="sr-only">
                Fecha
              </label>
              <Input id={`req-fecha-${p.clave}`} type="date" value={fecha} onChange={(ev) => setFecha(ev.target.value)} min={hoy} className="h-9 w-40 bg-background" required />
              <Button type="submit" size="sm" disabled={guardando || !titulo.trim() || !fecha}>
                {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : null}
                Guardar
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setAgregando(false)} disabled={guardando}>
                Cancelar
              </Button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
