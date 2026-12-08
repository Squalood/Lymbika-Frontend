"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { decidirPropuestaSemana, decidirReparto } from "@/app/data/actions/configuracion-actions";
import type { DatosSemana, EstadoDecision, PersonaReparto, PropuestasSemana, RepartoSemana } from "@/types/configuracion";
import { fechaHoraJuarez } from "./campos";

const ETIQUETA_ESTADO: Record<EstadoDecision, { texto: string; clase: string }> = {
  propuesta: { texto: "Por decidir", clase: "bg-amber-100 text-amber-900" },
  aprobada: { texto: "Aprobada", clase: "bg-emerald-100 text-emerald-900" },
  rechazada: { texto: "Rechazada", clase: "bg-slate-100 text-slate-700" },
};

function Estado({ estado }: { estado: EstadoDecision }) {
  const e = ETIQUETA_ESTADO[estado] ?? ETIQUETA_ESTADO.propuesta;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${e.clase}`}>{e.texto}</span>;
}

/**
 * La semana de construir empresa: el reparto del lunes (quién lleva qué
 * objetivo; Aprobar, Editar o Rechazar) y las propuestas del viernes
 * (Aprobar o Rechazar cada una). Nada cambia solo: lo aprobado alimenta al
 * planeador, y un cambio al contexto aprobado aún se acepta en Contexto.
 */
export default function SeccionSemana({ datos }: { datos: DatosSemana | null }) {
  if (!datos) return <p className="text-sm text-muted-foreground">No pude cargar la semana. Si el backend aún no tiene esta función, se activa al desplegarlo.</p>;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Cada lunes el planeador propone cómo repartir la semana de construir empresa; cada viernes, 3 cambios. Nada se aplica sin tu decisión.
      </p>
      <Reparto reparto={datos.reparto} equipo={datos.equipo} puede={datos.puedeDecidirReparto} />
      <Propuestas propuestas={datos.propuestas} />
    </div>
  );
}

type Edicion = Array<{ documentId: string; objetivos: string[]; enfoque: string; horas: number }>;

function Reparto({ reparto, equipo, puede }: { reparto: RepartoSemana | null; equipo: DatosSemana["equipo"]; puede: boolean }) {
  const router = useRouter();
  const [editando, setEditando] = useState<Edicion | null>(null);
  const [guardando, startTransition] = useTransition();

  if (!reparto) {
    return (
      <section aria-labelledby="sem-reparto" className="space-y-2">
        <h3 id="sem-reparto" className="font-semibold text-slate-900">
          Reparto de la semana
        </h3>
        <p className="text-sm text-muted-foreground">Todavía no hay reparto propuesto. Llega el lunes a las 8:00 si hay contexto de empresa capturado.</p>
      </section>
    );
  }

  const nombreDe = (doc: string) => equipo.find((m) => m.documentId === doc)?.nombre ?? reparto.personas.find((p) => p.documentId === doc)?.nombre ?? "Persona";
  const pendiente = reparto.estado === "propuesta";

  function decidir(accion: "aprobar" | "editar" | "rechazar") {
    startTransition(async () => {
      const r = await decidirReparto(reparto!.documentId, accion, reparto!.firma, accion === "editar" ? editando ?? [] : undefined).catch(() => ({ ok: false as const, error: "No se pudo guardar." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success(accion === "rechazar" ? "Reparto rechazado: el planeador sigue solo con el contexto." : "Reparto aprobado: el planeador lo usa desde mañana.");
      setEditando(null);
      router.refresh();
    });
  }

  const empezarEdicion = () => setEditando(reparto.personas.map((p) => ({ documentId: p.documentId, objetivos: [...p.objetivos], enfoque: p.enfoque, horas: p.horas })));
  const cambiar = (i: number, parcial: Partial<Edicion[number]>) => setEditando((l) => l && l.map((x, j) => (j === i ? { ...x, ...parcial } : x)));
  const sinAsignar = equipo.filter((m) => !editando?.some((x) => x.documentId === m.documentId));

  return (
    <section aria-labelledby="sem-reparto" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="sem-reparto" className="font-semibold text-slate-900">
          Reparto de la semana del {reparto.semana}
        </h3>
        <Estado estado={reparto.estado} />
      </div>
      <p className="text-sm">{reparto.resumen}</p>

      {!editando ? (
        <ul className="divide-y rounded-xl border bg-background">
          {reparto.personas.map((p: PersonaReparto) => (
            <li key={p.documentId} className="space-y-1 p-3 text-sm">
              <p className="font-medium">
                {p.nombre} <span className="font-normal text-muted-foreground">· ~{p.horas} h</span>
              </p>
              <p className="text-slate-700">{p.objetivos.join(" · ")}</p>
              <p className="text-muted-foreground">{p.enfoque}</p>
            </li>
          ))}
          {reparto.personas.length === 0 && <li className="p-3 text-sm text-muted-foreground">Sin personas en el reparto.</li>}
        </ul>
      ) : (
        <div className="space-y-3">
          {editando.map((x, i) => {
            const m = equipo.find((e) => e.documentId === x.documentId);
            return (
              <fieldset key={x.documentId} className="space-y-2 rounded-xl border bg-background p-3">
                <legend className="px-1 text-sm font-medium">{nombreDe(x.documentId)}</legend>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`Objetivos de ${nombreDe(x.documentId)}`}>
                  {(m?.objetivos ?? x.objetivos).map((o) => {
                    const activo = x.objetivos.includes(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => cambiar(i, { objetivos: activo ? x.objetivos.filter((y) => y !== o) : [...x.objetivos, o].slice(0, 3) })}
                        className={`rounded-full border px-2.5 py-1 text-left text-xs ${activo ? "border-primary bg-primary/10 text-primary" : "border-slate-200 text-slate-700"}`}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
                <label className="block text-xs text-muted-foreground" htmlFor={`enf-${x.documentId}`}>
                  Enfoque (qué debe quedar hecho)
                </label>
                <Input id={`enf-${x.documentId}`} value={x.enfoque} maxLength={300} onChange={(e) => cambiar(i, { enfoque: e.target.value })} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm" htmlFor={`horas-${x.documentId}`}>
                    Horas en la semana
                    <Input id={`horas-${x.documentId}`} type="number" inputMode="decimal" min={0.5} step={0.5} max={m?.horas} className="w-20" value={x.horas} onChange={(e) => cambiar(i, { horas: Number(e.target.value) })} />
                    {m && <span className="text-xs text-muted-foreground">máx. {m.horas}</span>}
                  </label>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditando((l) => l && l.filter((_, j) => j !== i))}>
                    <Trash2 className="mr-1 h-4 w-4" aria-hidden />
                    Quitar
                  </Button>
                </div>
              </fieldset>
            );
          })}
          {sinAsignar.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Agregar:</span>
              {sinAsignar.map((m) => (
                <Button
                  key={m.documentId}
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!m.objetivos.length}
                  onClick={() => setEditando((l) => [...(l ?? []), { documentId: m.documentId, objetivos: m.objetivos.slice(0, 1), enfoque: "", horas: Math.min(2, m.horas) }])}
                >
                  <Plus className="mr-1 h-4 w-4" aria-hidden />
                  {m.nombre}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {pendiente && puede && (
        <div className="flex flex-wrap justify-end gap-2">
          {editando ? (
            <>
              <Button type="button" variant="ghost" onClick={() => setEditando(null)} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="button" onClick={() => decidir("editar")} disabled={guardando || !editando.length}>
                {guardando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
                Guardar y aprobar
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="ghost" onClick={() => decidir("rechazar")} disabled={guardando}>
                <X className="mr-1 h-4 w-4" aria-hidden />
                Rechazar
              </Button>
              <Button type="button" variant="outline" onClick={empezarEdicion} disabled={guardando}>
                <Pencil className="mr-1 h-4 w-4" aria-hidden />
                Editar
              </Button>
              <Button type="button" onClick={() => decidir("aprobar")} disabled={guardando}>
                {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-1 h-4 w-4" aria-hidden />}
                Aprobar
              </Button>
            </>
          )}
        </div>
      )}
      {pendiente && !puede && <p className="text-xs text-muted-foreground">El reparto lo aprueba dirección general.</p>}
      {!pendiente && reparto.decididoPor && (
        <p className="text-xs text-muted-foreground">
          {reparto.estado === "aprobada" ? (reparto.editado ? "Editado y aprobado" : "Aprobado") : "Rechazado"} por {reparto.decididoPor.nombre}
          {reparto.decididoEn ? ` · ${fechaHoraJuarez(reparto.decididoEn)}` : ""}
        </p>
      )}
    </section>
  );
}

function Propuestas({ propuestas }: { propuestas: PropuestasSemana | null }) {
  const router = useRouter();
  const [guardando, startTransition] = useTransition();
  const [enCurso, setEnCurso] = useState<number | null>(null);

  if (!propuestas || !propuestas.propuestas.length) {
    return (
      <section aria-labelledby="sem-propuestas" className="space-y-2">
        <h3 id="sem-propuestas" className="font-semibold text-slate-900">
          Propuestas del viernes
        </h3>
        <p className="text-sm text-muted-foreground">Todavía no hay propuestas. Llegan el viernes antes del WBR.</p>
      </section>
    );
  }

  function decidir(id: number, accion: "aprobar" | "rechazar") {
    setEnCurso(id);
    startTransition(async () => {
      const r = await decidirPropuestaSemana(propuestas!.documentId, id, accion, propuestas!.firma).catch(() => ({ ok: false as const, error: "No se pudo guardar." }));
      setEnCurso(null);
      if (!r.ok) return void toast.error(r.error);
      toast.success(accion === "rechazar" ? "Propuesta rechazada." : r.destino?.startsWith("propuesta de contexto") ? `Aprobada: quedó como ${r.destino}; acéptala en Contexto para que entre.` : "Aprobada: ya es un aprendizaje del asistente.");
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="sem-propuestas" className="space-y-3">
      <h3 id="sem-propuestas" className="font-semibold text-slate-900">
        Propuestas de la semana del {propuestas.semana}
      </h3>
      <ul className="space-y-2">
        {propuestas.propuestas.map((p) => (
          <li key={p.id} className="space-y-2 rounded-xl border bg-background p-3 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-medium">{p.texto}</p>
              <Estado estado={p.estado} />
            </div>
            <p className="text-muted-foreground">
              {p.tipo === "contexto" ? `Agregar a ${p.seccion ?? "contexto"}: ` : "Aprendizaje: "}
              <span className="text-slate-700">{p.cambio}</span>
            </p>
            {p.estado === "propuesta" ? (
              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => decidir(p.id, "rechazar")} disabled={guardando}>
                  Rechazar
                </Button>
                <Button type="button" size="sm" onClick={() => decidir(p.id, "aprobar")} disabled={guardando}>
                  {enCurso === p.id && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
                  Aprobar
                </Button>
              </div>
            ) : (
              p.decididoPor && (
                <p className="text-xs text-muted-foreground">
                  {p.estado === "aprobada" ? "Aprobada" : "Rechazada"} por {p.decididoPor.nombre}
                  {p.contextoPropuesta ? ` · propuesta de contexto v${p.contextoPropuesta} (acéptala en Contexto)` : ""}
                </p>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
