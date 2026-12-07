"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AlertTriangle, Ban, CalendarClock, Check, ClipboardList, Hourglass, Inbox, Lightbulb, Loader2, Lock, MessageSquareReply, Play, Siren, Sun, Timer, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { aceptarTarea, actualizarEstadoTarea, ponerFechaCompromiso, recargarPanelHoy, responderSeguimiento } from "@/app/data/actions/agente-actions";
import type { AccionCaptura, EntregaHoy, PanelHoy as Panel, TareaHoy } from "@/types/agente";
import { fechaCorta } from "@/lib/case/operations";
import Historias, { type Historia } from "./historias";
import { conPaciente, enLinea, hrefCaso } from "./texto-seguro";
import { sinFolio } from "./sin-folio";
import CapturaHoy, { BotonCaptura } from "./captura-hoy";
import { IndicadorDelDia, ListaRosa } from "./panel-equipo";
import MiJornada from "./mi-jornada";
import ProyectosHoy from "./proyectos-hoy";
import LoSiguiente from "./lo-siguiente";
import Herramientas from "./herramientas";
import EquipoVistazo from "./equipo-vistazo";
import type { Accion } from "./acciones-rapidas";
import { ActivarAvisos } from "@/components/features/avisos/activar-avisos";
import { useAvisos } from "@/components/features/avisos/avisos-store";

/**
 * Centro de trabajo del día: escalados del triage, vencidas, lo de hoy (mínimo
 * 5 con la captura), bloqueadas, confidenciales, traspasos, propuestas por
 * aprobar, preguntas de seguimiento, avance del día y aviso de 90 min sin
 * avance; para control la lista de Rosa y para dirección el indicador del día.
 * Funciona sin IA: los datos vienen de Strapi (GET /operacion/hoy) y las
 * acciones son directas. Se recarga solo cada 2 min mientras está visible
 * (reemplaza los avisos por WhatsApp interno). El caso se reconoce por el
 * nombre completo del paciente y la acción; el folio es interno y no se pinta
 * (el enlace al caso va por documentId).
 */

const RECARGA_MS = 2 * 60_000;

/** "Dra. Delia Sintético" → "Delia" (el saludo no se queda en el título). */
const primerNombre = (nombre: string) => nombre.split(" ").find((p) => p && !/^(dr|dra|lic|ing)\.?$/i.test(p)) ?? nombre;

type Props = {
  inicial: Panel | null;
  propuestasPendientes: number;
  onVerPropuestas: () => void;
  /** Botones de captura: abren la herramienta del chat que corresponde. */
  onAccion: (a: AccionCaptura) => void;
  /** "Mi jornada": manda el pedido al asistente (él prepara el trabajo). */
  onPedir: (texto: string) => void;
  /** "Tus herramientas": mensaje, plantilla o atender, con el mismo camino que los atajos del chat. */
  onHerramienta: (h: Pick<Accion, "mensaje" | "plantilla" | "atender" | "foto">) => void;
  /** Dentro de la bandeja: sin encabezado ni "lo siguiente" (ya están arriba). */
  compacto?: boolean;
};

/** Punto por prioridad: urgente rojo, alta ámbar, normal azul (baja gris). */
const PUNTO_PRIORIDAD: Record<string, string> = {
  urgente: "bg-red-500",
  alta: "bg-amber-500",
  normal: "bg-blue-500",
  baja: "bg-gray-400",
};

const PASTILLA_ESTADO: Record<string, { texto: string; clase: string }> = {
  bloqueada: { texto: "Bloqueada", clase: "bg-red-100 text-red-800 ring-red-200" },
  en_curso: { texto: "En curso", clase: "bg-blue-100 text-blue-800 ring-blue-200" },
};

/** Colores de los círculos numerados del brief (se repiten en ciclo): azules de Lymbika. */
const CIRCULOS_BRIEF = [
  "bg-blue-100 text-blue-800",
  "bg-sky-100 text-sky-800",
  "bg-indigo-100 text-indigo-800",
  "bg-sky-100 text-sky-800",
];

/** Historia fija para quien empieza; si cambia, se sube la versión de la clave para que vuelva a verse como nueva. */
const GUIA: Historia = {
  clave: "guia:v1",
  etiqueta: "Cómo funciona",
  icono: Lightbulb,
  diapositivas: [
    {
      titulo: "Escribe como hablas",
      cuerpo: "Pega o dicta una nota: «Hablé con María Rodríguez López, la valoración de rodilla queda el jueves». Yo preparo los cambios del caso.",
    },
    {
      titulo: "Tú decides",
      cuerpo: "Cada cambio llega como tarjeta. Nada se guarda hasta que tocas Aprobar; también puedes editarla o rechazarla.",
    },
    {
      titulo: "Tu día de un vistazo",
      cuerpo: "Arriba ves lo vencido y lo de hoy. En cada tarea toca Empezar o Hecha.",
    },
    {
      titulo: "WhatsApp sin copiar a mano",
      cuerpo: "Importa el chat exportado: detecto estudios, citas y pagos, y aviso a dirección médica si hay síntomas.",
    },
    {
      titulo: "Si la IA falla",
      cuerpo: "El panel y el botón Aprobar siguen funcionando sin ella. No se pierde nada.",
    },
  ],
};

type PropsTarea = {
  t: TareaHoy;
  hoy: string;
  onAceptar?: () => void;
  aceptando?: boolean;
  /** Sin esto (p. ej. traspasos sin aceptar) no se muestran Empezar/Hecha. */
  onCambiada?: () => void;
  onAccion?: (a: AccionCaptura) => void;
};

function Tarea({ t, hoy, onAceptar, aceptando, onCambiada, onAccion }: PropsTarea) {
  const vencida = Boolean(t.vencimiento && t.vencimiento < hoy);
  const [cerrando, setCerrando] = useState(false);
  const [evidencia, setEvidencia] = useState("");
  const [compromiso, setCompromiso] = useState("");
  // Requisito de proyecto: Strapi no lo cierra sin evidencia.
  const pideEvidencia = Boolean(t.proyecto);
  const atraso = t.diasAtraso ?? 0;

  function guardarCompromiso() {
    startTransition(async () => {
      const r = await ponerFechaCompromiso(t.documentId, compromiso).catch(() => ({ ok: false as const, error: "No se pudo guardar la fecha." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success("Fecha de compromiso guardada.");
      setCompromiso("");
      onCambiada?.();
    });
  }
  const [guardando, startTransition] = useTransition();
  const pastilla = PASTILLA_ESTADO[t.estado];

  function cambiar(estado: "en_curso" | "hecha") {
    startTransition(async () => {
      const r = await actualizarEstadoTarea(t.documentId, estado, estado === "hecha" ? evidencia : undefined).catch(() => ({
        ok: false as const,
        error: "No se pudo actualizar la tarea.",
      }));
      if (!r.ok) return void toast.error(r.error);
      if (estado === "hecha" && r.siguiente) toast.success("Hecha. Te toca:", { description: sinFolio(r.siguiente.titulo), duration: 8000 });
      else toast.success(estado === "hecha" ? "Tarea marcada como hecha." : "Tarea en curso.");
      setCerrando(false);
      setEvidencia("");
      onCambiada?.();
    });
  }

  return (
    <li className="py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2 text-sm">
          <span
            className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", PUNTO_PRIORIDAD[t.prioridad] ?? PUNTO_PRIORIDAD.normal)}
            aria-label={`Prioridad ${t.prioridad || "normal"}`}
            role="img"
          />
          <div className="min-w-0">
            {/* Quién es primero (nombre del paciente, sin abreviar) y la acción; el enlace al caso va aparte, sin folio. */}
            {t.caso?.paciente && !t.titulo.includes(t.caso.caseNumber) && <span className="mr-1 font-semibold text-slate-900">{t.caso.paciente} ·</span>}
            {t.confidencial && <Lock className="mr-1 inline h-3.5 w-3.5 text-slate-700" aria-label="Confidencial" />}
            <span>{enLinea(conPaciente(t.titulo, t.caso?.caseNumber, t.caso?.paciente), t.documentId)}</span>
            {t.caso && (
              <Link href={hrefCaso(t.caso.caseNumber, t.caso.documentId)} className="ml-1.5 whitespace-nowrap text-[11px] text-slate-400 underline-offset-2 hover:text-primary hover:underline">
                Ver caso
              </Link>
            )}
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className={cn("whitespace-nowrap", vencida ? "font-medium text-red-700" : "text-muted-foreground")}>
                {t.vencimiento ? (vencida ? `venció ${fechaCorta(t.vencimiento)}` : "hoy") : "sin fecha"}
                {vencida && atraso > 0 && ` · ${atraso} día${atraso === 1 ? "" : "s"} de atraso`}
              </span>
              {t.fechaCompromiso && !t.pideCompromiso && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700 ring-1 ring-slate-200">Compromiso {fechaCorta(t.fechaCompromiso)}</span>
              )}
              {t.proyecto && <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-800 ring-1 ring-indigo-200">Proyecto</span>}
              {pastilla && <span className={cn("rounded-full px-2 py-0.5 font-medium ring-1", pastilla.clase)}>{pastilla.texto}</span>}
              {t.prioridad === "urgente" && <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700 ring-1 ring-red-200">Urgente</span>}
              {t.origen === "whatsapp" && <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800 ring-1 ring-emerald-200">WhatsApp</span>}
              {t.captura && <span className="rounded-full bg-violet-50 px-2 py-0.5 font-medium text-violet-800 ring-1 ring-violet-200">Captura</span>}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {t.accion && onAccion && !cerrando && <BotonCaptura accion={t.accion} onAccion={onAccion} />}
          {onAceptar && (
            <Button type="button" size="sm" variant="outline" onClick={onAceptar} disabled={aceptando}>
              {aceptando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : "Aceptar"}
            </Button>
          )}
          {onCambiada && !cerrando && (
            <>
              {t.estado !== "en_curso" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => cambiar("en_curso")}
                  disabled={guardando}
                  className="border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
                >
                  {guardando ? <Loader2 className="h-4 w-4 animate-spin sm:mr-1" aria-hidden /> : <Play className="h-4 w-4 sm:mr-1" aria-hidden />}
                  <span className="sr-only sm:not-sr-only">Empezar</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCerrando(true)}
                disabled={guardando}
                className="border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800"
              >
                <Check className="h-4 w-4 sm:mr-1" aria-hidden />
                <span className="sr-only sm:not-sr-only">Hecha</span>
              </Button>
            </>
          )}
        </div>
      </div>
      {cerrando && (
        <form
          className="ml-[1.125rem] mt-2 flex items-center gap-2 rounded-xl bg-blue-50/70 p-2 ring-1 ring-blue-200 animate-in fade-in-0"
          onSubmit={(ev) => {
            ev.preventDefault();
            cambiar("hecha");
          }}
        >
          <label htmlFor={`evid-${t.documentId}`} className="sr-only">
            {pideEvidencia ? "Evidencia (obligatoria)" : "Evidencia (opcional)"}
          </label>
          <Input
            id={`evid-${t.documentId}`}
            value={evidencia}
            onChange={(ev) => setEvidencia(ev.target.value)}
            maxLength={2000}
            required={pideEvidencia}
            placeholder={pideEvidencia ? "Evidencia: folio, oficio o comprobante" : "Evidencia (opcional)"}
            className="h-9 bg-background"
            autoFocus
          />
          <Button type="submit" size="sm" disabled={guardando || (pideEvidencia && !evidencia.trim())} className="shrink-0 bg-blue-600 hover:bg-blue-700">
            {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : null}
            Confirmar
          </Button>
          <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" onClick={() => setCerrando(false)} disabled={guardando} aria-label="Cancelar">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </form>
      )}
      {/* 7+ días de atraso: dirección ya la ve; la persona pone la fecha en que la cierra. */}
      {t.pideCompromiso && onCambiada && !cerrando && (
        <form
          className="ml-[1.125rem] mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-red-50/70 p-2 text-xs ring-1 ring-red-200"
          onSubmit={(ev) => {
            ev.preventDefault();
            guardarCompromiso();
          }}
        >
          <label htmlFor={`comp-${t.documentId}`} className="font-medium text-red-800">
            {t.fechaCompromiso ? `Tu compromiso (${fechaCorta(t.fechaCompromiso)}) ya pasó. ¿Nueva fecha?` : "Lleva una semana o más: ¿para qué fecha te comprometes?"}
          </label>
          <Input id={`comp-${t.documentId}`} type="date" value={compromiso} min={hoy} onChange={(ev) => setCompromiso(ev.target.value)} className="h-8 w-40 bg-background" required />
          <Button type="submit" size="sm" variant="outline" disabled={guardando || !compromiso} className="h-8 border-red-200 text-red-800">
            Guardar fecha
          </Button>
        </form>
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
      id={`hoy-pregunta-${e.documentId}`}
      className="scroll-mt-24 space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3"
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
        placeholder="Qué avanzaste en cada uno (paciente y resultado)…"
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

function Contador({
  valor,
  etiqueta,
  icono: Icono,
  activo,
  onClick,
}: {
  valor: number;
  etiqueta: string;
  icono: LucideIcon;
  /** Clases de color cuando hay algo que contar. */
  activo: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!valor}
      className={cn(
        "rounded-xl border p-2 transition-colors disabled:cursor-default",
        valor ? activo : "bg-muted/30 text-muted-foreground"
      )}
    >
      <Icono className="mx-auto h-4 w-4 opacity-80" aria-hidden />
      <p className="text-2xl font-bold">{valor}</p>
      <p className="text-xs">{etiqueta}</p>
    </button>
  );
}

export default function PanelHoy({ inicial, propuestasPendientes, onVerPropuestas, onAccion, onPedir, onHerramienta, compacto = false }: Props) {
  const [panel, setPanel] = useState<Panel | null>(inicial);
  const [aceptando, setAceptando] = useState<string | null>(null);
  const [empezando, setEmpezando] = useState(false);
  // "Una cosa a la vez": lo demás del panel, cerrado hasta que se pida (se recuerda por cuenta).
  const [verTodoGuardado, setVerTodo] = useState(false);
  // Dentro de la bandeja, este panel ya va plegado: se muestra completo.
  const verTodo = compacto || verTodoGuardado;
  const claveVerTodo = inicial?.yo ? `asistente:ver-todo:${inicial.yo}` : null;
  useEffect(() => {
    try {
      if (claveVerTodo && localStorage.getItem(claveVerTodo) === "1") setVerTodo(true);
    } catch {
      /* sin almacenamiento */
    }
  }, [claveVerTodo]);
  function alternarVerTodo() {
    setVerTodo((v) => {
      try {
        if (claveVerTodo) localStorage.setItem(claveVerTodo, v ? "0" : "1");
      } catch {
        /* sin almacenamiento */
      }
      return !v;
    });
  }
  const [, startTransition] = useTransition();
  const escaladosRef = useRef<HTMLDivElement>(null);
  const vencidasRef = useRef<HTMLDivElement>(null);
  const paraHoyRef = useRef<HTMLDivElement>(null);
  const ultimaCarga = useRef(Date.now());

  function irA(el: HTMLElement | null) {
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const recargar = useCallback(() => {
    ultimaCarga.current = Date.now();
    startTransition(async () => {
      const p = await recargarPanelHoy().catch(() => null);
      if (p) setPanel(p);
      // Lo que se ve aquí ya no es "nuevo" para el contador del menú.
      useAvisos.getState().marcarVistos();
    });
  }, []);

  // Cada 2 min mientras la pestaña está visible, y al volver a ella si pasó más de 1 min.
  useEffect(() => {
    useAvisos.getState().marcarVistos();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") recargar();
    }, RECARGA_MS);
    const alVolver = () => {
      if (document.visibilityState === "visible" && Date.now() - ultimaCarga.current > 60_000) recargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [recargar]);

  async function empezarSiguiente(id: string) {
    setEmpezando(true);
    const r = await actualizarEstadoTarea(id, "en_curso").catch(() => ({ ok: false as const, error: "No se pudo actualizar la tarea." }));
    setEmpezando(false);
    if (!r.ok) return void toast.error(r.error);
    toast.success("Tarea en curso.");
    recargar();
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
  const escalados = panel.escalados ?? [];
  const bloqueadas = panel.bloqueadas ?? [];
  const confidenciales = panel.confidenciales ?? [];
  const paraHoy = panel.hoy.filter((t) => t.aceptacion !== "pendiente_aceptacion");
  const todas = [...escalados, ...panel.vencidas, ...panel.hoy, ...bloqueadas, ...confidenciales, ...panel.porAceptar];
  // El plan de captura sin lo que ya es tarea (con su botón en la lista).
  const captura = (panel.captura ?? []).filter((i) => !todas.some((t) => t.captura === i.clave));
  const avance = panel.avance;
  const fueraDeJornada = panel.persona?.enJornada === false;

  /** Desde la historia: cierra el visor y lleva al formulario de respuesta. */
  function irAPregunta(id: string) {
    setTimeout(() => {
      const form = document.getElementById(`hoy-pregunta-${id}`);
      form?.scrollIntoView({ behavior: "smooth", block: "center" });
      form?.querySelector("textarea")?.focus({ preventScroll: true });
    }, 250);
  }

  // Historias: lo nuevo del día en círculos (brief, pregunta, traspasos) y la guía.
  const historias: Historia[] = [];
  if (panel.ultimoBrief && brief?.items.length) {
    historias.push({
      clave: `brief:${panel.ultimoBrief.documentId}`,
      etiqueta: "Tu día",
      icono: Sun,
      diapositivas: brief.items.map((i, n) => ({
        titulo: n === 0 ? brief.titulo : undefined,
        cuerpo: (
          <>
            <p className="font-semibold text-white">{enLinea(i.texto, `h${n}`)}</p>
            {i.siguientePaso && <p className="mt-3 text-base text-white/80">→ {i.siguientePaso}</p>}
          </>
        ),
      })),
    });
  }
  const pregunta = panel.preguntasSinResponder[0];
  if (pregunta) {
    const nota = pregunta.contenido?.notas?.[0];
    historias.push({
      clave: `seguimiento:${pregunta.documentId}`,
      etiqueta: "Seguimiento",
      icono: MessageSquareReply,
      diapositivas: [
        {
          titulo: "Pregunta del día",
          cuerpo: nota ? enLinea(nota, "hp") : "Cuéntame qué avanzaste hoy en tus casos.",
          boton: { etiqueta: "Responder", navega: true, onClick: () => irAPregunta(pregunta.documentId) },
        },
      ],
    });
  }
  if (panel.porAceptar.length) {
    historias.push({
      clave: `traspasos:${panel.porAceptar.map((t) => t.documentId).join(",")}`,
      etiqueta: "Traspasos",
      icono: Inbox,
      cuenta: panel.porAceptar.length,
      diapositivas: panel.porAceptar.map((t) => ({
        titulo: "Te traspasaron",
        cuerpo: (
          <>
            <p className="font-semibold text-white">
              {t.caso?.paciente && !t.titulo.includes(t.caso.caseNumber) && `${t.caso.paciente} · `}
              {enLinea(conPaciente(t.titulo, t.caso?.caseNumber, t.caso?.paciente), `ht-${t.documentId}`)}
            </p>
            <p className="mt-2 text-base text-white/80">{t.vencimiento ? `Vence ${fechaCorta(t.vencimiento)}` : "Sin fecha"}</p>
          </>
        ),
        boton: { etiqueta: "Aceptar", onClick: () => void aceptar(t.documentId) },
      })),
    });
  }
  historias.push(GUIA);

  return (
    <section aria-label="Tu rutina e indicadores" className={compacto ? "space-y-3" : "space-y-3 rounded-2xl border bg-background p-4"}>
      {!compacto && (
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 id="titulo-hoy" className="text-2xl font-extrabold tracking-tight text-slate-900">
          Hoy{panel.persona && (
            <>
              , <span className="text-primary">{primerNombre(panel.persona.nombre)}</span>
            </>
          )}
        </h1>
        <span className="text-xs text-muted-foreground">
          {fechaCorta(panel.fecha)}
          {panel.persona && ` · ${panel.persona.horario}`}
        </span>
      </header>
      )}

      {/* Proyectos abiertos (Regulatorio Farma RC): arriba de todo, también en la bandeja, hasta que se cierren. */}
      <ProyectosHoy proyectos={panel.proyectos ?? []} hoy={panel.fecha} onCambio={recargar} />

      {/* En la bandeja, "lo siguiente" y el equipo ya están arriba (no repetir ni contradecir). */}
      {!compacto && <LoSiguiente panel={panel} verTodo={verTodo} onVerTodo={alternarVerTodo} onPedir={onPedir} />}
      {/* En la bandeja, los atajos ya están en "Tu día". */}
      {!compacto && <Herramientas panel={panel} onHerramienta={onHerramienta} />}
      {/* Quién no ha hecho qué: es de control (seguimiento al equipo) y de dirección general, no de dirección médica. */}
      {!compacto && (panel.persona?.areas.includes("control") || panel.persona?.nivel === "control" || panel.persona?.nivel === "direccion") && (panel.direccion || panel.rosa) && (
        <EquipoVistazo panel={panel} onPedir={onPedir} />
      )}

      {verTodo && (
        <>
      <Historias historias={historias} />

      <MiJornada
        yo={panel.yo ?? null}
        fecha={panel.fecha}
        rutina={panel.rutina ?? null}
        avance={avance ?? null}
        vencidas={panel.vencidas.length}
        fueraDeJornada={fueraDeJornada}
        onPedir={onPedir}
        onContar={() => onAccion("bitacora")}
      />

      {panel.sinAvance && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <Timer className="h-4 w-4 shrink-0 text-amber-700" aria-hidden />
          <span className="min-w-0 flex-1">
            Llevas {panel.sinAvance.minutos >= 60 ? `${Math.floor(panel.sinAvance.minutos / 60)} h ${panel.sinAvance.minutos % 60} min` : `${panel.sinAvance.minutos} min`} sin avance.
            {panel.sinAvance.siguiente && (
              <>
                {" "}
                Sigue con: <b>{enLinea(sinFolio(panel.sinAvance.siguiente.titulo), "sig")}</b>
              </>
            )}
          </span>
          {panel.sinAvance.siguiente && (
            <Button type="button" size="sm" onClick={() => void empezarSiguiente(panel.sinAvance!.siguiente!.documentId)} disabled={empezando} className="shrink-0 bg-amber-600 hover:bg-amber-700">
              {empezando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Play className="mr-1 h-4 w-4" aria-hidden />}
              Empezar
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-4 gap-2 text-center">
        <Contador
          valor={escalados.length}
          etiqueta="Escalados"
          icono={Siren}
          activo="border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
          onClick={() => irA(escaladosRef.current)}
        />
        <Contador
          valor={panel.vencidas.length}
          etiqueta="Vencidas"
          icono={AlertTriangle}
          activo="border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
          onClick={() => irA(vencidasRef.current)}
        />
        <Contador
          valor={paraHoy.length}
          etiqueta="Para hoy"
          icono={CalendarClock}
          activo="border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100"
          onClick={() => irA(paraHoyRef.current)}
        />
        <Contador
          valor={propuestasPendientes}
          etiqueta="Por aprobar"
          icono={Hourglass}
          activo="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
          onClick={onVerPropuestas}
        />
      </div>

      <ActivarAvisos />

      {panel.preguntasSinResponder.map((e) => (
        <Pregunta key={e.documentId} e={e} onRespondida={recargar} />
      ))}

      {escalados.length > 0 && (
        <div ref={escaladosRef} className="scroll-mt-4 rounded-xl border border-rose-300 bg-rose-50/60 px-3 py-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-rose-900">
            <Siren className="h-4 w-4" aria-hidden /> Escalados: atender primero
          </h2>
          <p className="text-xs text-rose-900/80">Síntomas, quejas, precios especiales o cirugía en riesgo. Abre el caso para ver el detalle.</p>
          <ul className="divide-y divide-black/5">
            {escalados.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onCambiada={recargar} onAccion={onAccion} />
            ))}
          </ul>
        </div>
      )}

      {panel.porAceptar.length > 0 && (
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-sky-900">
            <Inbox className="h-4 w-4" aria-hidden /> Te traspasaron
          </h2>
          <ul className="divide-y divide-black/5">
            {panel.porAceptar.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onAceptar={() => aceptar(t.documentId)} aceptando={aceptando === t.documentId} />
            ))}
          </ul>
        </div>
      )}

      {panel.vencidas.length > 0 && (
        <div ref={vencidasRef} className="scroll-mt-4 rounded-xl border border-red-100 bg-red-50/40 px-3 py-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertTriangle className="h-4 w-4" aria-hidden /> Vencidas
          </h2>
          <ul className="divide-y divide-black/5">
            {panel.vencidas.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onCambiada={recargar} onAccion={onAccion} />
            ))}
          </ul>
        </div>
      )}

      {paraHoy.length > 0 && (
        <div ref={paraHoyRef} className="scroll-mt-4 rounded-xl border border-blue-100 bg-blue-50/40 px-3 py-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-blue-800">
            <CalendarClock className="h-4 w-4" aria-hidden /> Para hoy
          </h2>
          <ul className="divide-y divide-black/5">
            {paraHoy.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onCambiada={recargar} onAccion={onAccion} />
            ))}
          </ul>
        </div>
      )}

      {bloqueadas.length > 0 && (
        <div className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Ban className="h-4 w-4" aria-hidden /> Bloqueadas
          </h2>
          <ul className="divide-y divide-black/5">
            {bloqueadas.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onCambiada={recargar} onAccion={onAccion} />
            ))}
          </ul>
        </div>
      )}

      {confidenciales.length > 0 && (
        <div className="rounded-xl border border-slate-400 bg-slate-100/70 px-3 py-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Lock className="h-4 w-4" aria-hidden /> Confidencial (administración)
          </h2>
          <ul className="divide-y divide-black/5">
            {confidenciales.map((t) => (
              <Tarea key={t.documentId} t={t} hoy={panel.fecha} onCambiada={recargar} onAccion={onAccion} />
            ))}
          </ul>
        </div>
      )}

      {/* Nunca "sin pendientes": si no hay tareas, el panel dice qué registrar y con qué botón. */}
      <CapturaHoy items={captura} vacio={!todas.length} onAccion={onAccion} />

      {panel.rosa && <ListaRosa rosa={panel.rosa} supervision={panel.supervision ?? null} />}
      {panel.direccion && <IndicadorDelDia d={panel.direccion} cierre={panel.cierre ?? null} />}

      {fueraDeJornada && (
        <p className="text-xs text-muted-foreground">Estás fuera de tu horario ({panel.persona?.horario}): no se mide tu avance ni llegan avisos.</p>
      )}

      {brief && (
        <details className="group rounded-xl border bg-muted/20 p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold">
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden />
            {brief.titulo}
            <span className="ml-auto text-xs font-normal text-muted-foreground group-open:hidden">Ver</span>
          </summary>
          <ol className="mt-3 space-y-2 text-sm">
            {brief.items.map((i, n) => (
              <li key={n} className="flex items-start gap-2">
                <span
                  className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold", CIRCULOS_BRIEF[n % CIRCULOS_BRIEF.length])}
                  aria-hidden
                >
                  {n + 1}
                </span>
                <span className="min-w-0 pt-0.5">
                  {enLinea(i.texto, `b${n}`)}
                  {i.siguientePaso && <span className="block text-xs text-muted-foreground">→ {i.siguientePaso}</span>}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
        </>
      )}
    </section>
  );
}
