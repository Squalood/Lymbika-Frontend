"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardList, Inbox, Loader2, Lock, MessageSquareReply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { aceptarTarea, recargarPanelHoy, responderSeguimiento } from "@/app/data/actions/agente-actions";
import type { EntregaHoy, PanelHoy as Panel, TareaHoy } from "@/types/agente";
import { fechaCorta } from "@/lib/case/operations";
import { enLinea, hrefCaso } from "./texto-seguro";

/**
 * Lo primero que se ve al abrir el asistente: vencidas y pendientes de hoy,
 * traspasos por aceptar, propuestas esperando aprobación (contador), último
 * brief y la pregunta de seguimiento del día. Funciona sin IA: los datos
 * vienen de Strapi (GET /operacion/hoy) y las acciones son directas.
 */

type Props = {
  inicial: Panel | null;
  propuestasPendientes: number;
  onVerPropuestas: () => void;
};

function Tarea({ t, hoy, onAceptar, aceptando }: { t: TareaHoy; hoy: string; onAceptar?: () => void; aceptando?: boolean }) {
  const vencida = Boolean(t.vencimiento && t.vencimiento < hoy);
  return (
    <li className="flex items-start justify-between gap-2 py-1.5">
      <div className="min-w-0 text-sm">
        {t.caso && !t.titulo.includes(t.caso.caseNumber) && (
          <Link href={hrefCaso(t.caso.caseNumber, t.caso.documentId)} className="mr-1 font-semibold text-primary underline-offset-2 hover:underline">
            {t.caso.caseNumber}
          </Link>
        )}
        {t.confidencial && <Lock className="mr-1 inline h-3.5 w-3.5 text-muted-foreground" aria-label="Confidencial" />}
        {/* Si el título ya trae el folio, ahí mismo se vuelve enlace (sin repetirlo). */}
        <span>{enLinea(t.titulo, t.documentId)}</span>
        <span className={cn("ml-2 whitespace-nowrap text-xs", vencida ? "text-red-700" : "text-muted-foreground")}>
          {t.vencimiento ? (vencida ? `venció ${fechaCorta(t.vencimiento)}` : "hoy") : "sin fecha"}
          {t.estado === "bloqueada" && " · bloqueada"}
          {t.prioridad === "urgente" && " · urgente"}
        </span>
      </div>
      {onAceptar && (
        <Button type="button" size="sm" variant="outline" onClick={onAceptar} disabled={aceptando} className="shrink-0">
          {aceptando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : "Aceptar"}
        </Button>
      )}
    </li>
  );
}

function Pregunta({ e, onRespondida }: { e: EntregaHoy; onRespondida: () => void }) {
  const [texto, setTexto] = useState("");
  const [enviando, startTransition] = useTransition();
  const nota = e.contenido?.notas?.[0];
  return (
    <form
      className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        startTransition(async () => {
          const r = await responderSeguimiento(e.documentId, texto).catch(() => ({ ok: false as const, error: "No se pudo guardar la respuesta." }));
          if (!r.ok) return void toast.error(r.error);
          toast.success("Respuesta guardada en la bitácora.");
          setTexto("");
          onRespondida();
        });
      }}
    >
      <p className="flex items-center gap-2 text-sm font-medium">
        <MessageSquareReply className="h-4 w-4 text-amber-700" aria-hidden />
        Seguimiento
      </p>
      {nota && <p className="text-sm">{enLinea(nota, e.documentId)}</p>}
      <label htmlFor={`resp-${e.documentId}`} className="sr-only">
        Tu respuesta
      </label>
      <Textarea
        id={`resp-${e.documentId}`}
        rows={2}
        maxLength={4000}
        value={texto}
        onChange={(ev) => setTexto(ev.target.value)}
        placeholder="Qué avanzaste en cada uno (folio y resultado)…"
        className="bg-background"
      />
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={enviando || !texto.trim()}>
          {enviando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : null}
          Responder
        </Button>
      </div>
    </form>
  );
}

export default function PanelHoy({ inicial, propuestasPendientes, onVerPropuestas }: Props) {
  const [panel, setPanel] = useState<Panel | null>(inicial);
  const [aceptando, setAceptando] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function recargar() {
    startTransition(async () => {
      const p = await recargarPanelHoy().catch(() => null);
      if (p) setPanel(p);
    });
  }

  async function aceptar(id: string) {
    setAceptando(id);
    const r = await aceptarTarea(id).catch(() => ({ ok: false as const, error: "No se pudo aceptar la tarea." }));
    setAceptando(null);
    if (!r.ok) return void toast.error(r.error);
    toast.success("Tarea aceptada.");
    recargar();
  }

  if (!panel) {
    return (
      <section className="rounded-2xl border bg-background p-4 text-sm text-muted-foreground">
        No pude cargar tus pendientes de hoy. El chat sigue funcionando.
      </section>
    );
  }

  const brief = panel.ultimoBrief?.contenido;
  const sinNada = !panel.vencidas.length && !panel.hoy.length && !panel.porAceptar.length;

  return (
    <section aria-labelledby="titulo-hoy" className="space-y-3 rounded-2xl border bg-background p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 id="titulo-hoy" className="text-lg font-bold">
          Hoy{panel.persona ? `, ${panel.persona.nombre.split(" ")[0]}` : ""}
        </h1>
        <span className="text-xs text-muted-foreground">
          {fechaCorta(panel.fecha)}
          {panel.persona && ` · ${panel.persona.horario}`}
        </span>
      </header>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className={cn("rounded-xl border p-2", panel.vencidas.length ? "border-red-200 bg-red-50" : "bg-muted/30")}>
          <p className="text-2xl font-bold">{panel.vencidas.length}</p>
          <p className="text-xs text-muted-foreground">Vencidas</p>
        </div>
        <div className="rounded-xl border bg-muted/30 p-2">
          <p className="text-2xl font-bold">{panel.hoy.length}</p>
          <p className="text-xs text-muted-foreground">Para hoy</p>
        </div>
        <button
          type="button"
          onClick={onVerPropuestas}
          disabled={!propuestasPendientes}
          className={cn("rounded-xl border p-2 transition-colors", propuestasPendientes ? "border-amber-300 bg-amber-50 hover:bg-amber-100" : "bg-muted/30")}
        >
          <p className="text-2xl font-bold">{propuestasPendientes}</p>
          <p className="text-xs text-muted-foreground">Por aprobar</p>
        </button>
      </div>

      {panel.preguntasSinResponder.map((e) => (
        <Pregunta key={e.documentId} e={e} onRespondida={recargar} />
      ))}

      {panel.porAceptar.length > 0 && (
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Inbox className="h-4 w-4" aria-hidden /> Te traspasaron
          </h2>
          <ul className="divide-y">
            {panel.porAceptar.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onAceptar={() => aceptar(t.documentId)} aceptando={aceptando === t.documentId} />
            ))}
          </ul>
        </div>
      )}

      {panel.vencidas.length > 0 && (
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertTriangle className="h-4 w-4" aria-hidden /> Vencidas
          </h2>
          <ul className="divide-y">
            {panel.vencidas.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} />
            ))}
          </ul>
        </div>
      )}

      {panel.hoy.filter((t) => t.aceptacion !== "pendiente_aceptacion").length > 0 && (
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarClock className="h-4 w-4" aria-hidden /> Para hoy
          </h2>
          <ul className="divide-y">
            {panel.hoy
              .filter((t) => t.aceptacion !== "pendiente_aceptacion")
              .map((t) => (
                <Tarea key={t.documentId} t={t} hoy={panel.fecha} />
              ))}
          </ul>
        </div>
      )}

      {sinNada && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> No tienes tareas vencidas ni para hoy.
        </p>
      )}

      {brief && (
        <details className="group rounded-xl border bg-muted/20 p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold">
            <ClipboardList className="h-4 w-4" aria-hidden />
            {brief.titulo}
            <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">Ver</span>
          </summary>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
            {brief.items.map((i, n) => (
              <li key={n}>
                {enLinea(i.texto, `b${n}`)}
                {i.siguientePaso && <span className="block text-xs text-muted-foreground">→ {i.siguientePaso}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
