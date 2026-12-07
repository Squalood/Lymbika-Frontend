"use client";

import { Fragment, useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertOctagon,
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FlaskConical,
  HandCoins,
  HeartPulse,
  History,
  List,
  Loader2,
  MessageCircle,
  MessageCircleQuestion,
  Phone,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn, sinAcentos } from "@/lib/utils";
import { aceptarTarea, actualizarEstadoTarea, asignarPendiente, deshacerAsignacion, historialCaso, recargarBandeja, sugerirReparto } from "@/app/data/actions/agente-actions";
import type { Bandeja as DatosBandeja, MiembroBandeja, MovimientoCaso, PanelHoy, PendienteBandeja } from "@/types/agente";
import { ESTADO_COORDINADOR, ETAPAS } from "@/lib/case/labels";
import { filasEquipo } from "./equipo-vistazo";
import { conPaciente } from "./texto-seguro";
import JornadaGuiada, { type ResultadoJornada } from "./jornada-guiada";
import TuDiaTareas from "./tu-dia-tareas";

/**
 * Bandeja de trabajo del asistente (la usa sobre todo coordinación/control):
 * cada pendiente dice de qué paciente es, qué pasó y qué falta, con un verbo
 * que corresponde a lo que guarda el sistema:
 * - "Asignar caso": responsable de TODO el caso (`nextActionOwner`).
 * - "Asignar seguimiento" / "Delegar" / "Reasignar": solo esa tarea (traspaso).
 * Los textos salen de datos reales (tarea, caso y su último registro); nada se
 * inventa. El folio queda en el detalle y en la búsqueda.
 */

export type CasoChat = { documentId: string; folio: string; nombre: string };

type Props = {
  panel: PanelHoy | null;
  inicial: DatosBandeja | null;
  onPreguntar: (caso: CasoChat, pregunta: string) => void;
  onPedir: (texto: string) => void;
};

type Modo = "caso" | "tarea";
type EstadoFila =
  | { tipo: "guardando"; nombre: string; modo: Modo; texto?: string }
  // `previa`: la tarea como estaba, para "Deshacer" si se eligió mal.
  | { tipo: "ok"; nombre: string; modo: Modo; aviso?: string; previa: PendienteBandeja }
  | { tipo: "error"; nombre: string; modo: Modo; persona: string; error: string };

type Filtro = "tuyo" | "equipo" | "resuelto";

// ── Texto de cada pendiente ─────────────────────────────────────────────────

const FOLIO = /\s*\(?\bLYM-[\w-]+\)?:?/g;
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

export const esAsignarCaso = (t: PendienteBandeja) => Boolean(t.caso) && /^Asignar responsable/i.test(t.titulo);
const esCotizacion = (t: PendienteBandeja) => t.tipoTrabajo === "cotizacion" || /cotizaci/i.test(t.titulo);
/** "Marco Antonio Díaz" → "Marco"; "Dr. Parra" → "Dr. Parra" (el título solo no dice quién es). */
export const primerNombre = (n: string) => {
  const p = n.trim().split(/\s+/);
  return /^(dr|dra|lic|ing)\.?$/i.test(p[0] ?? "") && p[1] ? `${p[0]} ${p[1]}` : (p[0] ?? n);
};
const conMayuscula = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Quién es: nombre corto del paciente; si falta, el procedimiento o el folio. */
export function quienEs(t: PendienteBandeja) {
  const d = t.detalleCaso;
  if (!t.caso) return { nombre: limpiarTitulo(t.titulo), motivo: null, sinNombre: false };
  if (d?.paciente) return { nombre: d.paciente, motivo: d.servicio, sinNombre: false };
  // Sin nombre en el caso: lo que haya (procedimiento) y el folio de respaldo.
  return { nombre: "Paciente sin nombre", motivo: d?.servicio ?? null, sinNombre: true };
}

/** Qué ocurrió y qué falta, en una frase. Se basa en el título real de la tarea. */
export function queFalta(t: PendienteBandeja): { texto: string; bloqueo: boolean } {
  const ti = t.titulo;
  let m: RegExpMatchArray | null;
  if (t.estado === "bloqueada") return { texto: `Bloqueada: ${ti.replace(FOLIO, "").trim()}`, bloqueo: true };
  if (/^Asignar responsable/i.test(ti)) return { texto: "Nadie coordina este caso todavía. Falta decidir quién lo lleva.", bloqueo: false };
  if (/^Definir siguiente paso/i.test(ti)) return { texto: "El caso no tiene siguiente paso. Falta definir qué sigue y quién.", bloqueo: false };
  if (/48 h sin movimiento/i.test(ti)) return { texto: "Lleva más de 2 días sin movimiento. Falta retomar el contacto.", bloqueo: false };
  if ((m = ti.match(/^Cirugía en riesgo[^:]*:\s*(.+)$/i))) return { texto: `Cirugía en riesgo: ${m[1]}`, bloqueo: true };
  if ((m = ti.match(/^Cirugía [^(]*\(([^)]+)\):[^—]*—\s*(.+)$/i))) return { texto: `Cirugía el ${m[1]}. Falta: ${m[2]}.`, bloqueo: false };
  if ((m = ti.match(/^Seguimiento postoperatorio día (\d+)/i))) return { texto: `Toca su seguimiento del día ${m[1]} después de la cirugía.`, bloqueo: false };
  if (esCotizacion(t) && t.detalleCaso?.cotizacion) {
    const c = t.detalleCaso.cotizacion;
    return { texto: `Hay cotización de ${pesos(c.monto)}${c.presentada ? " y ya se presentó al paciente. Falta su respuesta." : ". Falta revisarla y presentarla al paciente."}`, bloqueo: false };
  }
  // Con nombre: el folio se cambia por el nombre ("Llamar a María G. para…"); sin nombre, se quita.
  const paciente = t.detalleCaso?.paciente;
  return { texto: paciente && t.caso ? conMayuscula(conPaciente(ti, t.caso.caseNumber, paciente)) : limpiarTitulo(ti), bloqueo: false };
}

/** El título sin folio ni la preposición que lo acompañaba ("… de LYM-…" → "…"). */
function limpiarTitulo(ti: string) {
  return conMayuscula(ti.replace(FOLIO, " ").replace(/\s+(de|a|para|con|del)\s*$/i, "").replace(/\s+/g, " ").trim());
}

function diasEntre(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86_400_000);
}

function vence(t: PendienteBandeja, hoy: string): { texto: string; tarde: boolean } | null {
  if (!t.vencimiento) return null;
  const d = diasEntre(t.vencimiento, hoy);
  if (d > 1) return { texto: `Venció hace ${d} días`, tarde: true };
  if (d === 1) return { texto: "Venció ayer", tarde: true };
  if (d === 0) return { texto: "Vence hoy", tarde: true };
  if (d === -1) return { texto: "Vence mañana", tarde: false };
  return { texto: `Vence el ${new Date(`${t.vencimiento}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })}`, tarde: false };
}

export function hace(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (min < 60) return min <= 1 ? "hace un momento" : `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

/**
 * Qué ve cada quien: coordinación (control) decide y reparte todo; dirección
 * abre en lo suyo y supervisa al equipo en otra pestaña; el equipo operativo y
 * los médicos ven solo lo suyo (el médico, lo de sus pacientes).
 */
export type Perfil = "coordina" | "dirige" | "propio" | "medico";

export function perfilDe(panel: PanelHoy | null): Perfil {
  const p = panel?.persona;
  // Dirección primero: una directora que también es médica dirige, no solo ve a sus pacientes.
  if (p?.nivel === "direccion" || p?.nivel === "direccion_medica") return "dirige";
  if (p?.nivel === "control" || p?.areas.includes("control")) return "coordina";
  if (panel?.especialista) return "medico";
  return "propio";
}

/**
 * Lo que supervisa dirección médica en "Equipo": cotizaciones, estudios,
 * logística quirúrgica, administración y decisiones clínicas. Agenda, citas de
 * especialidad y seguimiento son del equipo operativo (Marco, agenda), no suyos.
 */
const DOMINIO_DIRECCION_MEDICA = [
  "cotizacion",
  "estudio",
  "logistica_quirurgica",
  "facturacion",
  "pagos",
  "depositos",
  "conciliacion",
  "honorarios",
  "nomina",
  "contratos",
  "administracion",
  "decision_clinica",
];

/** Lo clínico que sí le toca al médico de sus pacientes (lo demás lo coordina el equipo). */
const esClinica = (t: PendienteBandeja) => t.tipoTrabajo === "decision_clinica" || /^Cirugía en riesgo/i.test(t.titulo);

const puedeAsignar = (perfil: Perfil) => perfil === "coordina" || perfil === "dirige";

type AccionFila = { verbo: string; modo: Modo } | { verbo: string; estado: "aceptar" | "en_curso" | "hecha" };

/**
 * Qué clase de trabajo es (llamada, mensaje, cita, cotización…), para leerlo
 * de un vistazo. Sale del tipo y del título de la tarea; nada se inventa.
 */
type Clase = { etiqueta: string; icono: LucideIcon; color: string };
const CLASES: Record<string, Clase> = {
  sinDueno: { etiqueta: "Sin responsable", icono: UserPlus, color: "bg-amber-100 text-amber-900" },
  llamada: { etiqueta: "Llamada", icono: Phone, color: "bg-sky-100 text-sky-900" },
  mensaje: { etiqueta: "Mensaje", icono: MessageCircle, color: "bg-emerald-100 text-emerald-900" },
  cita: { etiqueta: "Cita", icono: CalendarCheck, color: "bg-violet-100 text-violet-900" },
  cotizacion: { etiqueta: "Cotización", icono: HandCoins, color: "bg-orange-100 text-orange-900" },
  estudio: { etiqueta: "Estudio", icono: FlaskConical, color: "bg-sky-100 text-sky-900" },
  seguimiento: { etiqueta: "Seguimiento", icono: HeartPulse, color: "bg-rose-100 text-rose-900" },
  tarea: { etiqueta: "Tarea", icono: ClipboardCheck, color: "bg-slate-100 text-slate-800" },
};
export function claseDe(t: PendienteBandeja): Clase {
  const ti = t.titulo;
  if (esAsignarCaso(t)) return CLASES.sinDueno;
  if (/\bllam/i.test(ti)) return CLASES.llamada;
  if (t.origen === "whatsapp" || /whatsapp|mensaje|contest|respond/i.test(ti)) return CLASES.mensaje;
  if (t.tipoTrabajo === "cita_especialidad" || t.tipoTrabajo === "agenda" || /\bcita|agend|consulta/i.test(ti)) return CLASES.cita;
  if (esCotizacion(t)) return CLASES.cotizacion;
  if (t.tipoTrabajo === "estudio" || /estudio|laboratorio/i.test(ti)) return CLASES.estudio;
  if (t.tipoTrabajo === "seguimiento" || /seguimiento|retomar/i.test(ti)) return CLASES.seguimiento;
  return CLASES.tarea;
}

/**
 * Las etapas del dashboard de casos (Operación), en el mismo orden: la bandeja
 * sigue esa secuencia — valoración → decisión → programación → seguimiento.
 */
const ETAPAS_ABIERTAS = ETAPAS.filter((e) => e.clave !== "cerrado");
function etapaIndice(t: PendienteBandeja) {
  const e = t.detalleCaso?.estado;
  const i = e ? ETAPAS_ABIERTAS.findIndex((x) => (x.estados as string[]).includes(e)) : -1;
  return i < 0 ? ETAPAS_ABIERTAS.length : i;
}

/** "Etapa 2 de 4 · Opciones y decisión", con las 4 barritas de Operación. */
function EtapaCaso({ t, className }: { t: PendienteBandeja; className?: string }) {
  const i = etapaIndice(t);
  if (i >= ETAPAS_ABIERTAS.length) return null;
  const estado = t.detalleCaso?.estado as keyof typeof ESTADO_COORDINADOR | undefined;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <ol className="flex shrink-0 gap-1" aria-hidden>
        {ETAPAS_ABIERTAS.map((e, n) => (
          <li key={e.clave} className={cn("h-1.5 w-6 rounded-full", n < i ? "bg-primary/30" : n === i ? "bg-primary" : "bg-slate-200")} />
        ))}
      </ol>
      <span className="min-w-0 truncate text-[13px] text-slate-500">
        <span className="font-semibold text-slate-700">{ETAPAS_ABIERTAS[i].label}</span>
        {estado && ESTADO_COORDINADOR[estado] ? ` · ${ESTADO_COORDINADOR[estado]}` : ""}
      </span>
    </div>
  );
}

/** Creada en las últimas 24 h: "lo nuevo que hay que hacer". */
const esNueva = (t: PendienteBandeja) => Boolean(t.createdAt && Date.now() - Date.parse(t.createdAt) < 86_400_000);

function PastillaClase({ t, className }: { t: PendienteBandeja; className?: string }) {
  const c = claseDe(t);
  const Icono = c.icono;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", c.color, className)}>
      <Icono className="h-3.5 w-3.5" aria-hidden /> {c.etiqueta}
    </span>
  );
}

/** El verbo de la fila según lo que guarda el sistema. */
function accionDe(t: PendienteBandeja, yo: string | null, perfil: Perfil): AccionFila | null {
  const mia = Boolean(yo) && t.responsable?.documentId === yo;
  if (esAsignarCaso(t) && puedeAsignar(perfil)) return { verbo: "Asignar caso", modo: "caso" };
  if (mia) {
    if (t.aceptacion === "pendiente_aceptacion") return { verbo: "Aceptar", estado: "aceptar" };
    return t.estado === "en_curso" ? { verbo: "Hecha", estado: "hecha" } : { verbo: esCotizacion(t) ? "Revisar cotización" : "Empezar", estado: "en_curso" };
  }
  if (!t.responsable && puedeAsignar(perfil)) return { verbo: "Asignar seguimiento", modo: "tarea" };
  return null;
}

const COLORES_AVATAR = ["bg-sky-100 text-sky-800", "bg-violet-100 text-violet-800", "bg-blue-100 text-blue-800", "bg-amber-100 text-amber-900", "bg-rose-100 text-rose-800", "bg-sky-100 text-sky-800"];
function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  const partes = nombre.trim().split(/\s+/);
  const ini = ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase();
  const color = COLORES_AVATAR[[...nombre].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORES_AVATAR.length];
  return (
    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold", color, className)} aria-hidden>
      {ini}
    </span>
  );
}

// ── Selector de persona ─────────────────────────────────────────────────────

function SelectorPersona({
  equipo,
  verbo,
  modo,
  excluir,
  variante = "principal",
  titulo,
  explicacion,
  ancho,
  onElegir,
}: {
  /** Botón a todo lo ancho en móvil (acción principal de la tarjeta o la fila). */
  ancho?: boolean;
  equipo: MiembroBandeja[];
  verbo: string;
  modo: Modo;
  excluir?: string | null;
  variante?: "principal" | "secundaria";
  titulo?: string;
  explicacion?: string;
  onElegir: (m: MiembroBandeja) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const lista = equipo.filter((m) => m.documentId !== excluir && (!q.trim() || sinAcentos(m.nombre).includes(sinAcentos(q.trim()))));
  return (
    <Popover open={abierto} onOpenChange={(v) => (setAbierto(v), v || setQ(""))}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={variante === "principal" ? "default" : "outline"}
          className={cn(
            "h-11 gap-1.5 rounded-full px-5 text-[15px] font-semibold",
            ancho && "w-full sm:w-auto",
            variante === "principal" ? "bg-primary shadow-sm hover:bg-primary/90" : "border-slate-300 bg-white text-slate-700"
          )}
        >
          {verbo}
          <ChevronDown className="h-4 w-4 opacity-80" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b px-4 py-3">
          <p className="text-[15px] font-semibold text-slate-900">{titulo ?? (modo === "caso" ? "¿Quién coordina todo el caso?" : "¿Quién da seguimiento a esta tarea?")}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {explicacion ?? (modo === "caso" ? "Queda como responsable del caso, igual que en Operación." : "Solo esta tarea. La persona la acepta en su panel.")}
          </p>
        </div>
        {equipo.length > 7 && (
          <div className="border-b p-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar persona"
              aria-label="Buscar persona"
              className="h-9 w-full rounded-lg bg-slate-50 px-3 text-sm outline-none ring-1 ring-slate-200 focus:ring-primary"
            />
          </div>
        )}
        <ul className="max-h-72 overflow-y-auto py-1" role="listbox" aria-label="Integrantes del equipo">
          {lista.map((m) => (
            <li key={m.documentId}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  setAbierto(false);
                  onElegir(m);
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-blue-50 focus-visible:bg-blue-50 focus-visible:outline-none"
              >
                <Iniciales nombre={m.nombre} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-slate-900">{m.nombre}</span>
                  {(m.areas?.length || m.horario) && (
                    <span className="block truncate text-xs text-slate-500">
                      {m.areas?.join(", ")}
                      {m.horario && ` · ${m.horario}`}
                    </span>
                  )}
                </span>
                {m.disponible === false && <span className="shrink-0 text-[11px] font-medium text-slate-400">Fuera de horario</span>}
              </button>
            </li>
          ))}
          {!lista.length && <li className="px-4 py-3 text-sm text-slate-500">No hay a quién asignar.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

// ── Fila ────────────────────────────────────────────────────────────────────

function Fila({
  t,
  hoy,
  yo,
  equipo,
  estado,
  onAbrir,
  onAsignar,
  onDeshacer,
  onEstado,
  trabajando,
  perfil,
  seleccion,
  sugerencia,
  extras,
}: {
  onEstado: (accion: "aceptar" | "en_curso" | "hecha") => void;
  trabajando?: boolean;
  perfil: Perfil;
  /** Otros pendientes del mismo paciente (mismo caso o caso duplicado): van con esta fila. */
  extras?: PendienteBandeja[];
  seleccion?: { marcada: boolean; onCambiar: () => void } | null;
  /** "Repartir por mí": a quién propone pasarla y por qué; se puede cambiar o quitar. */
  sugerencia?: { persona: MiembroBandeja | null; motivo: string; onCambiar: (m: MiembroBandeja) => void; onQuitar: () => void } | null;
  t: PendienteBandeja;
  hoy: string;
  yo: string | null;
  equipo: MiembroBandeja[];
  estado?: EstadoFila;
  onAbrir: () => void;
  onAsignar: (m: MiembroBandeja, modo: Modo) => void;
  onDeshacer: () => void;
}) {
  const q = quienEs(t);
  const falta = queFalta(t);
  const v = vence(t, hoy);
  const d = t.detalleCaso;
  const accion = accionDe(t, yo, perfil);
  const ajena = t.responsable && t.responsable.documentId !== yo;
  const tono = falta.bloqueo ? "bloqueo" : v?.tarde || !t.responsable || esAsignarCaso(t) ? "atencion" : "normal";

  return (
    <li className="group relative flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-slate-50/80 sm:px-6 lg:flex-row lg:items-center lg:gap-6">
      <span
        aria-hidden
        className={cn("absolute bottom-4 left-0 top-4 w-1 rounded-r-full", tono === "bloqueo" ? "bg-red-500" : tono === "atencion" ? "bg-amber-400" : "bg-slate-200")}
      />
      <div className="flex min-w-0 flex-1 items-start gap-3">
      {seleccion !== undefined && (
        <span className="flex h-6 w-5 shrink-0 items-center">
          {seleccion && (
            <input
              type="checkbox"
              checked={seleccion.marcada}
              onChange={seleccion.onCambiar}
              aria-label={`Seleccionar ${q.nombre}`}
              className="h-[18px] w-[18px] cursor-pointer rounded accent-blue-700"
            />
          )}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[17px] leading-snug">
          {t.caso ? (
            <button
              type="button"
              onClick={onAbrir}
              className={cn("font-bold decoration-slate-300 decoration-2 underline-offset-4 hover:text-primary hover:underline focus-visible:underline focus-visible:outline-none", q.sinNombre ? "text-slate-600" : "text-slate-900")}
              title="Ver el caso y su historial"
            >
              {q.nombre}
            </button>
          ) : (
            <span className="font-bold text-slate-900">{q.nombre}</span>
          )}
          {q.motivo && <span className="text-slate-500"> · {q.motivo}</span>}
          {q.sinNombre && t.caso && <span className="ml-2 align-middle font-mono text-xs text-slate-500">{t.caso.caseNumber}</span>}
        </p>
        {t.caso && <p className={cn("mt-1 text-[15px] leading-snug", falta.bloqueo ? "font-medium text-red-700" : "text-slate-700")}>{falta.texto}</p>}
        {extras && extras.length > 0 && (() => {
          const folios = [...new Set([t, ...extras].map((x) => x.caso?.caseNumber).filter(Boolean))] as string[];
          const textos = [...new Set(extras.map((x) => queFalta(x).texto.split(". ")[0].replace(/\.$/, "")))].filter((x) => x !== falta.texto.split(". ")[0].replace(/\.$/, ""));
          return (
            <p className="mt-1 text-sm leading-snug text-slate-500">
              {folios.length > 1 && (
                <span className="mr-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200" title={folios.join(", ")}>
                  Mismo paciente en {folios.length} casos
                </span>
              )}
              {textos.length > 0 ? <>También: {textos.join(" · ")}</> : <>{extras.length === 1 ? "1 pendiente repetido" : `${extras.length} pendientes repetidos`}</>}
            </p>
          );
        })()}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-500">
          <PastillaClase t={t} />
          {esNueva(t) && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">Nuevo</span>}
          {falta.bloqueo && (
            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
              <AlertOctagon className="h-3.5 w-3.5" aria-hidden /> Bloqueo
            </span>
          )}
          {v && (
            <span className={cn("inline-flex items-center gap-1", v.tarde ? "font-semibold text-amber-700" : "")}>
              <Clock className="h-3.5 w-3.5" aria-hidden /> {v.texto}
            </span>
          )}
          {d?.hospital && (
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Building2 className="h-3.5 w-3.5" aria-hidden /> {d.hospital}
            </span>
          )}
          {d?.doctor && (
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Stethoscope className="h-3.5 w-3.5" aria-hidden /> {d.doctor}
            </span>
          )}
          {d?.ultimoMovimiento && (
            <span className="hidden min-w-0 max-w-full items-center gap-1 sm:inline-flex">
              <History className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">
                Último: “{d.ultimoMovimiento.texto}” · {hace(d.ultimoMovimiento.fecha)}
              </span>
            </span>
          )}
        </div>
      </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:[&>*]:w-full lg:max-w-[22rem] lg:justify-end">
        {estado?.tipo === "guardando" ? (
          <span className="inline-flex h-11 items-center gap-2 rounded-full bg-blue-50 px-4 text-[15px] font-medium text-blue-800">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {estado.texto ?? `Asignando a ${primerNombre(estado.nombre)}…`}
          </span>
        ) : estado?.tipo === "ok" ? (
          <span role="status" className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-blue-50 px-4 py-2 text-[15px] font-medium text-blue-900 ring-1 ring-blue-200">
            <Check className="h-4 w-4 shrink-0 text-blue-600" aria-hidden />
            <span>
              {estado.modo === "caso" ? `${primerNombre(estado.nombre)} coordinará el caso` : `${primerNombre(estado.nombre)} dará seguimiento · falta que acepte`}
              {estado.aviso && <span className="block text-xs font-normal text-amber-800">{estado.aviso}</span>}
            </span>
            <button type="button" onClick={onDeshacer} className="ml-1 shrink-0 rounded-full px-2 py-1 text-sm font-semibold text-primary hover:bg-white hover:underline">
              Deshacer
            </button>
          </span>
        ) : sugerencia ? (
          <span className="flex min-h-11 items-center gap-2 rounded-2xl bg-blue-50 py-1.5 pl-3 pr-1.5 ring-1 ring-blue-200">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0 text-[15px] leading-tight text-slate-800">
              {sugerencia.persona ? (
                sugerencia.motivo === "ya la tiene" ? (
                  <>Se queda con <b>{primerNombre(sugerencia.persona.nombre)}</b></>
                ) : (
                  <>
                    Pasar a <b>{primerNombre(sugerencia.persona.nombre)}</b>
                    <span className="block text-xs text-slate-500">{sugerencia.motivo}</span>
                  </>
                )
              ) : (
                <span className="text-slate-600">{sugerencia.motivo}</span>
              )}
            </span>
            <SelectorPersona equipo={equipo} verbo={sugerencia.persona ? "Cambiar" : "Elegir"} modo={esAsignarCaso(t) ? "caso" : "tarea"} variante="secundaria" onElegir={sugerencia.onCambiar} />
            <button type="button" onClick={sugerencia.onQuitar} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-white hover:text-slate-800" aria-label="No pasar este pendiente" title="No pasar este pendiente">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </span>
        ) : (
          <>
            {estado?.tipo === "error" && (
              <span role="alert" className="flex w-full items-center gap-2 text-sm text-red-700 lg:justify-end">
                No se guardó: {estado.error}
                <Button type="button" size="sm" variant="outline" className="h-8 rounded-full border-red-200 text-red-700" onClick={() => onAsignar({ documentId: estado.persona, nombre: estado.nombre }, estado.modo)}>
                  <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden /> Reintentar
                </Button>
              </span>
            )}
            {ajena && (
              <span className="inline-flex items-center gap-2 text-sm text-slate-600">
                <Iniciales nombre={t.responsable!.nombre} className="h-7 w-7 text-[11px]" />
                <span>
                  <b className="font-semibold text-slate-800">{primerNombre(t.responsable!.nombre)}</b>
                  {t.aceptacion === "pendiente_aceptacion" ? " · falta que acepte" : t.estado === "en_curso" ? " · trabajando" : " lo tiene"}
                </span>
              </span>
            )}
            {accion && "modo" in accion && <SelectorPersona ancho equipo={equipo} verbo={accion.verbo} modo={accion.modo} onElegir={(m) => onAsignar(m, accion.modo)} />}
            {accion && "estado" in accion && (
              <>
                <Button
                  type="button"
                  onClick={() => onEstado(accion.estado)}
                  disabled={trabajando}
                  className={cn("h-11 rounded-full px-5 text-[15px] font-semibold", accion.estado === "hecha" && "bg-blue-600 hover:bg-blue-700")}
                >
                  {trabajando ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : accion.estado === "hecha" ? <Check className="mr-1.5 h-4 w-4" aria-hidden /> : null}
                  {accion.verbo}
                </Button>
                {puedeAsignar(perfil) && (
                  <span className="hidden sm:inline-flex">
                    <SelectorPersona equipo={equipo} verbo="Delegar" modo="tarea" excluir={yo} variante="secundaria" onElegir={(m) => onAsignar(m, "tarea")} />
                  </span>
                )}
              </>
            )}
            {ajena && !esAsignarCaso(t) && puedeAsignar(perfil) && <SelectorPersona equipo={equipo} verbo="Reasignar" modo="tarea" excluir={t.responsable!.documentId} variante="secundaria" onElegir={(m) => onAsignar(m, "tarea")} />}
          </>
        )}
      </div>
    </li>
  );
}

// ── Detalle del caso ────────────────────────────────────────────────────────

function Detalle({
  t,
  hoy,
  yo,
  equipo,
  estado,
  onCerrar,
  onAsignar,
  onPreguntar,
  onHecha,
  onDeshacer,
  perfil,
}: {
  perfil: Perfil;
  t: PendienteBandeja | null;
  hoy: string;
  yo: string | null;
  equipo: MiembroBandeja[];
  estado?: EstadoFila;
  onCerrar: () => void;
  onAsignar: (m: MiembroBandeja, modo: Modo) => void;
  onPreguntar: (pregunta: string) => void;
  onHecha: () => void;
  onDeshacer: () => void;
}) {
  const [historial, setHistorial] = useState<MovimientoCaso[] | null | "cargando">("cargando");
  const casoId = t?.caso?.documentId ?? null;
  useEffect(() => {
    if (!casoId) return;
    let vigente = true;
    setHistorial("cargando");
    historialCaso(casoId)
      .then((h) => vigente && setHistorial(h))
      .catch(() => vigente && setHistorial(null));
    return () => {
      vigente = false;
    };
  }, [casoId]);

  if (!t) return null;
  const q = quienEs(t);
  const d = t.detalleCaso;
  const falta = queFalta(t);
  const v = vence(t, hoy);
  const accion = accionDe(t, yo, perfil);
  const datos: Array<[string, string | null | undefined]> = [
    ["Procedimiento", d?.servicio],
    ["Hospital", d?.hospital],
    ["Médico", d?.doctor],
    ["Responsable del caso", d?.responsableCaso?.nombre ?? "Sin asignar"],
    ["Cotización", d?.cotizacion ? `${pesos(d.cotizacion.monto)} · ${d.cotizacion.presentada ? "presentada al paciente" : "sin presentar"}` : null],
    ["Cirugía", d?.cirugia ? new Date(d.cirugia).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }) : null],
    ["Siguiente paso", d?.siguientePaso ? `${d.siguientePaso}${d.fechaSiguiente ? ` (${new Date(`${d.fechaSiguiente}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" })})` : ""}` : null],
  ];

  return (
    <Sheet open onOpenChange={(v) => !v && onCerrar()}>
      <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="space-y-1 border-b bg-gradient-to-br from-blue-50/80 to-white px-6 pb-5 pt-6 text-left">
          <p className="font-mono text-xs text-slate-500">
            {t.caso?.caseNumber}
            {d?.estado && <span className="ml-2 rounded-full bg-white px-2 py-0.5 font-sans text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">{d.estado.replace(/_/g, " ")}</span>}
          </p>
          <SheetTitle className="text-2xl font-extrabold tracking-tight text-slate-900">{q.nombre}</SheetTitle>
          <SheetDescription className="text-base text-slate-600">{q.motivo ?? (q.sinNombre ? "Sin nombre del paciente en el caso." : "")}</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-6 py-5">
          <section aria-label="Lo que falta" className={cn("rounded-2xl p-4", falta.bloqueo ? "bg-red-50 ring-1 ring-red-200" : "bg-amber-50/70 ring-1 ring-amber-200")}>
            <p className={cn("text-[11px] font-bold uppercase tracking-[0.14em]", falta.bloqueo ? "text-red-700" : "text-amber-800")}>{falta.bloqueo ? "Bloqueo" : "Lo que falta"}</p>
            <p className="mt-1 text-[16px] font-medium leading-snug text-slate-900">{falta.texto}</p>
            {v && <p className="mt-1 text-sm text-slate-600">{v.texto}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {estado?.tipo === "ok" ? (
                <p role="status" className="inline-flex items-center gap-2 text-[15px] font-medium text-blue-800">
                  <Check className="h-4 w-4" aria-hidden />
                  {estado.modo === "caso" ? `${primerNombre(estado.nombre)} coordinará el caso` : `${primerNombre(estado.nombre)} dará seguimiento · falta que acepte`}
                  <button type="button" onClick={onDeshacer} className="ml-1 text-sm font-semibold text-primary hover:underline">
                    Deshacer
                  </button>
                </p>
              ) : (
                <>
                  {accion && "modo" in accion && <SelectorPersona equipo={equipo} verbo={accion.verbo} modo={accion.modo} onElegir={(m) => onAsignar(m, accion.modo)} />}
                  {t.responsable?.documentId === yo && (
                    <>
                      <Button type="button" variant="outline" className="h-11 rounded-full border-slate-300 bg-white px-5 text-[15px]" onClick={onHecha}>
                        <Check className="mr-1.5 h-4 w-4" aria-hidden /> Marcar hecha
                      </Button>
                      {puedeAsignar(perfil) && <SelectorPersona equipo={equipo} verbo="Delegar" modo="tarea" excluir={yo} variante="secundaria" onElegir={(m) => onAsignar(m, "tarea")} />}
                    </>
                  )}
                </>
              )}
            </div>
          </section>

          <Button type="button" onClick={() => onPreguntar("¿Qué falta en este caso y qué hago primero?")} className="h-12 w-full gap-2 rounded-full text-[15px] font-semibold">
            <MessageCircleQuestion className="h-5 w-5" aria-hidden /> Preguntar al asistente: ¿qué falta?
          </Button>

          <dl className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
            {datos
              .filter(([, valor]) => valor)
              .map(([etiqueta, valor]) => (
                <div key={etiqueta} className="flex gap-4 px-4 py-2.5 text-[15px]">
                  <dt className="w-40 shrink-0 text-slate-500">{etiqueta}</dt>
                  <dd className="min-w-0 font-medium text-slate-900">{valor}</dd>
                </div>
              ))}
          </dl>

          <section aria-label="Historial">
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
              <History className="h-3.5 w-3.5" aria-hidden /> Historial
            </p>
            {historial === "cargando" ? (
              <p className="text-sm text-slate-500">Cargando…</p>
            ) : historial === null ? (
              <p className="text-sm text-slate-500">No se pudo cargar el historial.</p>
            ) : historial.length ? (
              <ol className="space-y-3 border-l-2 border-slate-100 pl-4">
                {historial.map((h, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-slate-300 ring-4 ring-white" aria-hidden />
                    <p className="text-[15px] leading-snug text-slate-800">{h.texto}</p>
                    <p className="text-xs text-slate-500">{hace(h.fecha)}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">Sin movimientos registrados en la bitácora.</p>
            )}
          </section>

          {t.caso && (
            <Link href={`/dashboard/operations/${t.caso.documentId}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              Abrir el expediente en Operación <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ── Una cosa a la vez ───────────────────────────────────────────────────────

/**
 * Lo siguiente, en grande: quién, qué falta y un solo botón. Al resolverlo
 * aparece lo que sigue. La lista completa queda a un toque ("Ver todo").
 */
function Enfoque({
  t,
  extras,
  posicion,
  total,
  hechas,
  hoy,
  yo,
  perfil,
  equipo,
  estado,
  trabajando,
  ofertaReparto,
  saltadas,
  onRepartir,
  onUnoPorUno,
  onAsignar,
  onEstado,
  onDeshacer,
  onSaltar,
  onVerSaltadas,
  onAbrir,
  onLista,
  onPedir,
}: {
  t: PendienteBandeja | null;
  extras: PendienteBandeja[];
  posicion: number;
  total: number;
  hechas: number;
  hoy: string;
  yo: string | null;
  perfil: Perfil;
  equipo: MiembroBandeja[];
  estado?: EstadoFila;
  trabajando: boolean;
  /** Pendientes sin dueño (coordinación): con 3 o más, primero se ofrece repartirlos. */
  ofertaReparto: PendienteBandeja[];
  saltadas: number;
  onRepartir: () => void;
  onUnoPorUno: () => void;
  onAsignar: (m: MiembroBandeja, modo: Modo) => void;
  onEstado: (a: "aceptar" | "en_curso" | "hecha") => void;
  onDeshacer: () => void;
  onSaltar: () => void;
  onVerSaltadas: () => void;
  onAbrir: () => void;
  onLista: () => void;
  onPedir: (texto: string) => void;
}) {
  const progreso = hechas + total > 0 ? Math.round((hechas / (hechas + total)) * 100) : 100;
  const barra = (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-500 transition-all duration-500" style={{ width: `${progreso}%` }} />
      </div>
      <span className="shrink-0 text-sm font-semibold text-slate-600">
        {hechas ? `Llevas ${hechas}` : "Arranquemos"}
        {total ? ` · faltan ${total}` : ""}
      </span>
    </div>
  );

  // Coordinación con varios pendientes sin dueño: primero, repartir de una vez.
  if (ofertaReparto.length >= 3) {
    return (
      <div className="space-y-4 px-4 py-5 sm:px-6">
        {barra}
        <article className="rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-6 text-white shadow-lg shadow-blue-600/20">
          <Sparkles className="h-7 w-7 text-blue-100" aria-hidden />
          <h2 className="mt-3 text-2xl font-extrabold leading-tight">Tienes {ofertaReparto.length} pendientes sin dueño</h2>
          {/* Quiénes son, de un vistazo: nombre, qué falta y en qué etapa va. */}
          <ul className="mt-4 space-y-2">
            {ofertaReparto.slice(0, 5).map((x) => {
              const q = quienEs(x);
              const e = ETAPAS_ABIERTAS[etapaIndice(x)]?.label;
              return (
                <li key={x.documentId} className="flex items-center gap-3 rounded-2xl bg-white/10 px-3 py-2">
                  <PastillaClase t={x} className="shrink-0 bg-white/90" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {q.nombre}
                      {q.motivo && <span className="font-normal text-blue-100"> · {q.motivo}</span>}
                    </span>
                    {e && <span className="block truncate text-xs text-blue-100">{e}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
          {ofertaReparto.length > 5 && <p className="mt-2 text-sm text-blue-100">y {ofertaReparto.length - 5} más</p>}
          <p className="mt-4 text-[15px] text-blue-50">Te propongo a quién pasarle cada uno según quién lleva el caso y quién tiene espacio hoy. Tú lo revisas y lo aplicas.</p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button type="button" onClick={onRepartir} className="h-12 rounded-full bg-white px-6 text-[16px] font-bold text-blue-700 hover:bg-blue-50">
              <Sparkles className="mr-2 h-5 w-5" aria-hidden /> Repartir por mí
            </Button>
            <Button type="button" variant="ghost" onClick={onUnoPorUno} className="h-12 rounded-full px-6 text-[16px] font-semibold text-white hover:bg-white/10 hover:text-white">
              Mejor uno por uno
            </Button>
          </div>
        </article>
      </div>
    );
  }

  if (!t) {
    return (
      <div className="space-y-4 px-4 py-6 sm:px-6">
        {barra}
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-gradient-to-br from-blue-50 via-white to-sky-50 px-6 py-10 text-center ring-1 ring-blue-100">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-blue-400 to-sky-500 text-white shadow-lg shadow-blue-500/30">
            <Check className="h-8 w-8" aria-hidden />
          </span>
          <h2 className="text-2xl font-extrabold text-slate-900">{hechas ? "¡Bien hecho! Estás al día" : "Estás al día"}</h2>
          <p className="max-w-sm text-[16px] text-slate-600">
            {saltadas ? `Dejaste ${saltadas} para después.` : "No hay nada esperando por ti ahora."}
          </p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            {saltadas > 0 && (
              <Button type="button" onClick={onVerSaltadas} className="h-11 rounded-full px-5 font-semibold">
                Retomar las que dejé
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => onPedir("¿Qué puedo adelantar hoy? Dame 2 ideas cortas con el paciente y el siguiente paso.")} className="h-11 rounded-full bg-white px-5 font-semibold">
              <Sparkles className="mr-1.5 h-4 w-4 text-primary" aria-hidden /> ¿Qué adelanto?
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const q = quienEs(t);
  const falta = queFalta(t);
  const v = vence(t, hoy);
  const d = t.detalleCaso;
  const accion = accionDe(t, yo, perfil);
  const ajena = t.responsable && t.responsable.documentId !== yo;

  return (
    <div className="space-y-4 px-4 py-5 sm:px-6">
      {barra}
      <article
        key={t.documentId}
        className={cn(
          "rounded-3xl p-5 shadow-sm ring-1 animate-in fade-in-0 slide-in-from-right-4 sm:p-6",
          falta.bloqueo ? "bg-gradient-to-br from-red-50 to-white ring-red-200" : "bg-gradient-to-br from-blue-50/80 via-white to-white ring-blue-100"
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <PastillaClase t={t} className="px-3 py-1 text-[13px]" />
          {esNueva(t) && <span className="rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Nuevo</span>}
          {falta.bloqueo && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[13px] font-semibold text-red-800">
              <AlertOctagon className="h-3.5 w-3.5" aria-hidden /> Bloqueo
            </span>
          )}
          {v && <span className={cn("inline-flex items-center gap-1 text-[13px]", v.tarde ? "font-semibold text-amber-700" : "text-slate-500")}><Clock className="h-3.5 w-3.5" aria-hidden /> {v.texto}</span>}
          <span className="ml-auto text-sm font-medium text-slate-400">
            {posicion} de {total}
          </span>
        </div>

        {t.caso ? (
          <button type="button" onClick={onAbrir} className="mt-4 block text-left" title="Ver el caso y su historial">
            <span className={cn("block text-[26px] font-extrabold leading-tight tracking-tight hover:text-primary", q.sinNombre ? "text-slate-600" : "text-slate-900")}>{q.nombre}</span>
            {(q.motivo || q.sinNombre) && (
              <span className="mt-0.5 block text-[16px] text-slate-500">
                {q.motivo}
                {q.sinNombre && <span className="ml-2 font-mono text-xs">{t.caso.caseNumber}</span>}
              </span>
            )}
          </button>
        ) : (
          <p className="mt-4 text-[24px] font-extrabold leading-tight text-slate-900">{q.nombre}</p>
        )}

        <EtapaCaso t={t} className="mt-3" />
        {t.caso && <p className={cn("mt-3 text-[18px] leading-snug", falta.bloqueo ? "font-medium text-red-800" : "text-slate-800")}>{falta.texto}</p>}
        {extras.length > 0 && <p className="mt-1 text-sm text-slate-500">Y {extras.length === 1 ? "1 pendiente más" : `${extras.length} pendientes más`} de este paciente: van juntos.</p>}
        {(d?.hospital || d?.doctor) && (
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
            {d?.hospital && <span className="inline-flex items-center gap-1"><Building2 className="h-4 w-4" aria-hidden /> {d.hospital}</span>}
            {d?.doctor && <span className="inline-flex items-center gap-1"><Stethoscope className="h-4 w-4" aria-hidden /> {d.doctor}</span>}
          </p>
        )}
        {d?.ultimoMovimiento && (
          <p className="mt-2 line-clamp-2 text-sm text-slate-500">
            <History className="mr-1 inline h-4 w-4" aria-hidden />
            Último: “{d.ultimoMovimiento.texto}” · {hace(d.ultimoMovimiento.fecha)}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
          {estado?.tipo === "guardando" ? (
            <span className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-blue-50 px-5 text-[16px] font-medium text-blue-800">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> {estado.texto ?? `Asignando a ${primerNombre(estado.nombre)}…`}
            </span>
          ) : estado?.tipo === "ok" ? (
            <span role="status" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-blue-50 px-5 text-[16px] font-semibold text-blue-900 ring-1 ring-blue-200">
              <Check className="h-5 w-5 text-blue-600" aria-hidden />
              {estado.modo === "caso" ? `${primerNombre(estado.nombre)} coordinará el caso` : `${primerNombre(estado.nombre)} dará seguimiento`}
              <button type="button" onClick={onDeshacer} className="ml-1 text-sm font-semibold text-primary hover:underline">
                Deshacer
              </button>
            </span>
          ) : (
            <>
              {estado?.tipo === "error" && <p role="alert" className="text-sm text-red-700">No se guardó: {estado.error}. Intenta otra vez.</p>}
              {accion && "modo" in accion && <SelectorPersona ancho equipo={equipo} verbo={accion.verbo} modo={accion.modo} onElegir={(m) => onAsignar(m, accion.modo)} />}
              {accion && "estado" in accion && (
                <Button
                  type="button"
                  onClick={() => onEstado(accion.estado)}
                  disabled={trabajando}
                  className={cn("h-12 w-full rounded-full px-7 text-[16px] font-bold sm:w-auto", accion.estado === "hecha" && "bg-blue-600 hover:bg-blue-700")}
                >
                  {trabajando ? <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden /> : accion.estado === "hecha" ? <Check className="mr-2 h-5 w-5" aria-hidden /> : null}
                  {accion.verbo}
                </Button>
              )}
              {!accion && ajena && (
                <span className="text-[15px] text-slate-600">
                  Lo tiene <b>{primerNombre(t.responsable!.nombre)}</b>
                </span>
              )}
              <Button type="button" variant="ghost" onClick={onSaltar} className="h-12 rounded-full px-5 text-[15px] text-slate-600">
                Después <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
              </Button>
            </>
          )}
        </div>
      </article>
      <button type="button" onClick={onLista} className="mx-auto flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <List className="h-4 w-4" aria-hidden /> Ver la lista completa
      </button>
    </div>
  );
}

// ── Bandeja ─────────────────────────────────────────────────────────────────

/** La frase de arriba, sin contradicciones: lo tuyo primero y, a quien supervisa, el equipo. */
/** Saludo según la hora de Juárez ("HH:MM"). */
function saludo(hhmm: string) {
  return hhmm < "12:00" ? "Buenos días" : hhmm < "19:00" ? "Buenas tardes" : "Buenas noches";
}

function resumenDe(perfil: Perfil, tuyos: number, equipo: number) {
  const delEquipo = `El equipo tiene ${equipo} ${equipo === 1 ? "pendiente" : "pendientes"} en curso.`;
  if (perfil === "coordina") return tuyos ? `${tuyos === 1 ? "1 decisión espera" : `${tuyos} decisiones esperan`} por ti. ${delEquipo}` : `Nada espera tu decisión ahora. ${delEquipo}`;
  if (perfil === "medico") return tuyos ? `Tus pacientes tienen ${tuyos} ${tuyos === 1 ? "pendiente" : "pendientes"} con el equipo.` : "Tus pacientes no tienen pendientes abiertos.";
  const propio = tuyos ? `Tienes ${tuyos} ${tuyos === 1 ? "pendiente" : "pendientes"}.` : "Estás al día: no tienes pendientes abiertos.";
  return perfil === "dirige" ? `${propio} ${delEquipo}` : propio;
}

/** La jornada guiada (LOS-002 v1.5) sustituye a "una cosa a la vez" en "Lo tuyo". En false vuelve el enfoque anterior. */
const JORNADA_GUIADA = true;

/** Texto de "qué necesita" estable entre renders (lo usa la jornada para memoizar). */
const necesitaDe = (t: PendienteBandeja) => queFalta(t).texto;

/** "18:00" menos n minutos, en "HH:MM" (para avisar del relevo antes de la salida). */
function restarHora(hhmm: string, min: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const total = Math.max(0, h * 60 + (m || 0) - min);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function horaDe(horario: string | undefined, cual: 0 | 1) {
  return horario?.split(/[–-]/)[cual]?.trim() || null;
}

export default function Bandeja({ panel, inicial, onPreguntar, onPedir }: Props) {
  const [datos, setDatos] = useState<DatosBandeja | null>(inicial);
  const [filtro, setFiltro] = useState<Filtro>("tuyo");
  const [persona, setPersona] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  // Jornada guiada: qué pasó con lo último que registró la persona (quién sigue y para cuándo).
  const [resultado, setResultado] = useState<ResultadoJornada | null>(null);
  /** Arma el resultado con lo que ya se sabe del caso; sin datos inventados. */
  function registrarResultado(t: PendienteBandeja, quePaso: string, quien?: string | null, sig?: { titulo: string } | null) {
    const d = t.detalleCaso;
    const fecha = d?.fechaSiguiente?.slice(0, 10) ?? null;
    setResultado({
      titulo: queFalta(t).texto,
      quePaso,
      quienSigue: quien ?? d?.responsableCaso?.nombre ?? (sig ? "Tú" : "Nadie asignado: decide quién sigue"),
      paraCuando: sig ? `Ahora: ${limpiarTitulo(sig.titulo)}` : fecha ? new Date(`${fecha}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }) : "Sin fecha: defínela en el caso",
    });
    try {
      localStorage.removeItem(`lymbika:jornada:${yo ?? "anon"}:${hoy}`);
    } catch {}
  }
  const [estados, setEstados] = useState<Record<string, EstadoFila>>({});
  // Selección para asignar varios pendientes a una persona de una vez.
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [asignandoGrupo, setAsignandoGrupo] = useState(false);
  // "Repartir por mí": sugerencia por tarea (null = sin reparto en curso).
  const [reparto, setReparto] = useState<Record<string, { persona: MiembroBandeja | null; motivo: string }> | null>(null);
  const [preparando, setPreparando] = useState(false);
  // "Una cosa a la vez" (por defecto) o la lista completa; se recuerda por cuenta.
  const [vista, setVista] = useState<"foco" | "lista">("foco");
  const claveVista = panel?.yo ? `asistente:vista:${panel.yo}` : null;
  useEffect(() => {
    try {
      if (claveVista && localStorage.getItem(claveVista) === "lista") setVista("lista");
    } catch {
      /* sin almacenamiento */
    }
  }, [claveVista]);
  const [saltadas, setSaltadas] = useState<Set<string>>(new Set());
  const [avanzadas, setAvanzadas] = useState<Set<string>>(new Set());
  const [sinOferta, setSinOferta] = useState(false);
  const [, startTransition] = useTransition();

  const yo = panel?.yo ?? null;
  const hoy = panel?.fecha ?? new Date().toISOString().slice(0, 10);
  const equipo = useMemo(() => datos?.equipo ?? [], [datos]);

  const recargar = useCallback(() => {
    startTransition(async () => {
      const b = await recargarBandeja().catch(() => null);
      if (b) setDatos(b);
    });
  }, []);

  // Lo que se resolvió aquí se queda visible (con su resultado) hasta cambiar de vista.
  useEffect(() => {
    setEstados((e) => Object.fromEntries(Object.entries(e).filter(([, s]) => s.tipo !== "ok")));
    setSeleccion(new Set());
    setReparto(null);
  }, [filtro, persona]);

  const abiertas = useMemo(() => datos?.abiertas ?? [], [datos]);
  const perfil = perfilDe(panel);
  // Coordinación: lo sin dueño y los casos sin responsable también son "suyos" (los decide).
  // Médico: todo lo visible (Strapi ya lo limita a sus pacientes). Los demás: solo lo asignado a ellos.
  const esMia = useCallback(
    (t: PendienteBandeja) =>
      perfil === "medico"
        ? t.responsable?.documentId === yo || esClinica(t)
        : perfil === "coordina"
          ? !t.responsable || t.responsable.documentId === yo || esAsignarCaso(t)
          : t.responsable?.documentId === yo,
    [yo, perfil]
  );
  const tuyas = abiertas.filter((t) => esMia(t) || estados[t.documentId]?.tipo === "ok");
  // Dirección médica supervisa solo su dominio; dirección general y coordinación, todo.
  const nivel = panel?.persona?.nivel;
  const delEquipo = useMemo(
    () => (puedeAsignar(perfil) ? abiertas.filter((t) => !esMia(t) && (nivel !== "direccion_medica" || DOMINIO_DIRECCION_MEDICA.includes(t.tipoTrabajo))) : []),
    [abiertas, esMia, perfil, nivel]
  );
  // Lo resuelto hoy: todo, para quien reparte; lo propio, para los demás.
  const resueltas = (datos?.resueltasHoy ?? []).filter(
    (t) => perfil === "coordina" || (perfil === "dirige" && (nivel !== "direccion_medica" || DOMINIO_DIRECCION_MEDICA.includes(t.tipoTrabajo))) || t.responsable?.documentId === yo || (perfil === "medico" && esClinica(t))
  );
  const [trabajando, setTrabajando] = useState<string | null>(null);

  // Personas del equipo con lo suyo (un bloque, no uno por fuente).
  const semaforo = useMemo(() => (panel ? filasEquipo(panel) : []), [panel]);
  const personas = useMemo(() => {
    type P = { documentId: string; nombre: string; total: number; tarde: number; color: "rojo" | "ambar" | "verde" | null; frase: string | null };
    const mapa = new Map<string, P>();
    for (const t of delEquipo) {
      // Sin responsable (dirección las ve en Equipo para asignarlas): no son de nadie.
      const r = t.responsable;
      if (!r) continue;
      const p = mapa.get(r.documentId) ?? { documentId: r.documentId, nombre: r.nombre, total: 0, tarde: 0, color: null, frase: null };
      p.total++;
      if (vence(t, hoy)?.tarde) p.tarde++;
      mapa.set(r.documentId, p);
    }
    // El semáforo de control/dirección (registro del día, avance) entra aquí, aunque la persona no tenga tareas abiertas.
    for (const f of semaforo) {
      const m = [...mapa.values()].find((p) => primerNombre(p.nombre) === primerNombre(f.persona)) ?? equipo.find((p) => primerNombre(p.nombre) === primerNombre(f.persona));
      if (!m) continue;
      const p = mapa.get(m.documentId) ?? { documentId: m.documentId, nombre: m.nombre, total: 0, tarde: 0, color: null, frase: null };
      mapa.set(m.documentId, { ...p, color: f.color, frase: f.frase });
    }
    const orden = { rojo: 0, ambar: 1, verde: 2 };
    return [...mapa.values()].sort((a, b) => (orden[a.color ?? "verde"] - orden[b.color ?? "verde"]) || b.tarde - a.tarde || b.total - a.total);
  }, [delEquipo, hoy, semaforo, equipo]);

  const termino = sinAcentos(busqueda.trim());
  const coincide = (t: PendienteBandeja) =>
    !termino ||
    [t.titulo, t.caso?.caseNumber, t.detalleCaso?.paciente, t.detalleCaso?.servicio, t.detalleCaso?.hospital, t.detalleCaso?.doctor, t.responsable?.nombre]
      .filter(Boolean)
      .some((x) => sinAcentos(String(x)).includes(termino));

  const visibles = termino
    ? (puedeAsignar(perfil) ? abiertas : tuyas).filter(coincide)
    : filtro === "tuyo"
      ? tuyas
      : filtro === "equipo"
        ? delEquipo.filter((t) => !persona || t.responsable?.documentId === persona)
        : [];
  const ordenar = (lista: PendienteBandeja[]) =>
    [...lista].sort((a, b) => {
      // Bloqueos primero; después, la secuencia del dashboard de casos (etapa),
      // y dentro de cada etapa lo sin dueño y lo vencido.
      const bloqueo = (t: PendienteBandeja) => (queFalta(t).bloqueo ? 0 : 1);
      const peso = (t: PendienteBandeja) => (esAsignarCaso(t) ? 0 : vence(t, hoy)?.tarde ? 1 : 2);
      // A igual urgencia, primero el que tiene más datos del caso (encabeza la fila del paciente).
      const datos = (t: PendienteBandeja) => [t.detalleCaso?.hospital, t.detalleCaso?.doctor, t.detalleCaso?.ultimoMovimiento].filter(Boolean).length;
      return (
        bloqueo(a) - bloqueo(b) ||
        etapaIndice(a) - etapaIndice(b) ||
        peso(a) - peso(b) ||
        (a.vencimiento ?? "9").localeCompare(b.vencimiento ?? "9") ||
        datos(b) - datos(a)
      );
    });
  // Una fila por paciente: sus pendientes (y los de un caso duplicado, con el
  // mismo teléfono o nombre) se juntan bajo el más urgente y van con él al asignar.
  const agrupar = (lista: PendienteBandeja[]) => {
    const filas: PendienteBandeja[] = [];
    const extras = new Map<string, PendienteBandeja[]>();
    const primera = new Map<string, PendienteBandeja>();
    for (const t of ordenar(lista)) {
      const k = t.detalleCaso?.pacienteClave ?? t.caso?.documentId ?? t.documentId;
      const p = primera.get(k);
      if (p) extras.get(p.documentId)!.push(t);
      else {
        primera.set(k, t);
        filas.push(t);
        extras.set(t.documentId, []);
      }
    }
    return { filas, extras };
  };
  const { filas: ordenadas, extras: extrasDe } = agrupar(visibles);

  // ── Una cosa a la vez ──
  // Lo resuelto se queda un momento con su resultado (y su Deshacer) y luego pasa lo siguiente.
  useEffect(() => {
    const listos = Object.entries(estados).filter(([id, e]) => e.tipo === "ok" && !avanzadas.has(id)).map(([id]) => id);
    if (!listos.length) return;
    const t = setTimeout(() => setAvanzadas((x) => new Set([...x, ...listos])), 1600);
    return () => clearTimeout(t);
  }, [estados, avanzadas]);
  const enFoco = vista === "foco" && !termino && filtro === "tuyo";
  const cola = ordenadas.filter((t) => !saltadas.has(t.documentId) && !avanzadas.has(t.documentId));
  const actual = cola[0] ?? null;
  const hechas = resueltas.length + Object.values(estados).filter((e) => e.tipo === "ok" && e.modo === "tarea").length;
  const sinDueno =
    perfil === "coordina" && !sinOferta && !reparto
      ? cola.filter((t) => {
          const a = accionDe(t, yo, perfil);
          return Boolean(a && "modo" in a);
        })
      : [];
  function cambiarVista(v: "foco" | "lista") {
    setVista(v);
    try {
      if (claveVista) localStorage.setItem(claveVista, v);
    } catch {
      /* sin almacenamiento */
    }
    if (v === "foco") {
      setFiltro("tuyo");
      setBusqueda("");
      setPersona(null);
      setReparto(null);
    }
  }

  async function asignar(t: PendienteBandeja, m: MiembroBandeja, modo: Modo): Promise<boolean> {
    setEstados((e) => ({ ...e, [t.documentId]: { tipo: "guardando", nombre: m.nombre, modo } }));
    const r = await asignarPendiente({ tarea: t.documentId, persona: m.documentId, nombre: m.nombre, modo, caso: t.caso?.documentId ?? null }).catch(() => ({
      ok: false as const,
      error: "No se pudo conectar.",
    }));
    if (!r.ok) {
      setEstados((e) => ({ ...e, [t.documentId]: { tipo: "error", nombre: m.nombre, modo, persona: m.documentId, error: r.error } }));
      return false;
    }
    setEstados((e) => ({ ...e, [t.documentId]: { tipo: "ok", nombre: m.nombre, modo, aviso: r.aviso, previa: t } }));
    // Refleja lo guardado sin recargar todo: la fila se queda con su resultado.
    setDatos((d) => {
      if (!d) return d;
      const miembro = { documentId: m.documentId, nombre: m.nombre };
      if (modo === "caso") {
        const cerrada = { ...t, estado: "hecha", evidencia: `Responsable del caso: ${m.nombre}`, completadaEn: new Date().toISOString(), detalleCaso: t.detalleCaso ? { ...t.detalleCaso, responsableCaso: miembro } : null };
        return { ...d, abiertas: r.aviso ? d.abiertas : d.abiertas.map((x) => (x.documentId === t.documentId ? cerrada : x)), resueltasHoy: [cerrada, ...d.resueltasHoy] };
      }
      return { ...d, abiertas: d.abiertas.map((x) => (x.documentId === t.documentId ? { ...x, responsable: miembro, aceptacion: "pendiente_aceptacion" } : x)) };
    });
    return true;
  }

  /**
   * Asigna la fila y lo demás del mismo paciente: los casos sin responsable
   * quedan a cargo de la persona y las tareas sin dueño (o tuyas) pasan con ella.
   * Lo que ya tiene otra persona del equipo no se mueve.
   */
  async function asignarPaciente(t: PendienteBandeja, m: MiembroBandeja, modo: Modo): Promise<boolean> {
    const extras = (extrasDe.get(t.documentId) ?? []).filter(
      (x) => !estados[x.documentId] && x.responsable?.documentId !== m.documentId && (esAsignarCaso(x) || !x.responsable || x.responsable.documentId === yo)
    );
    const ok = await asignar(t, m, modo);
    if (ok) registrarResultado(t, modo === "caso" ? `Asignaste el caso a ${primerNombre(m.nombre)}.` : `Pasaste el pendiente a ${primerNombre(m.nombre)}.`, m.nombre);
    if (!ok || !extras.length) return ok;
    const r = await Promise.all(extras.map((x) => asignar(x, m, esAsignarCaso(x) ? "caso" : "tarea")));
    const fallaron = r.filter((x) => !x).length;
    if (fallaron) {
      setEstados((e) => {
        const p = e[t.documentId];
        return p?.tipo === "ok" ? { ...e, [t.documentId]: { ...p, aviso: `${fallaron} pendiente${fallaron === 1 ? "" : "s"} más del paciente no se guard${fallaron === 1 ? "ó" : "aron"}; recarga e intenta de nuevo.` } } : e;
      });
    }
    return true;
  }

  /** Deshace la fila y lo que se movió con ella del mismo paciente. */
  async function deshacerPaciente(id: string) {
    const extras = (extrasDe.get(id) ?? []).filter((x) => estados[x.documentId]?.tipo === "ok");
    await Promise.all([deshacer(id), ...extras.map((x) => deshacer(x.documentId, true))]);
  }

  /**
   * Varios pendientes a una persona. Cada fila guarda lo que le corresponde:
   * "Asignar responsable…" deja a la persona a cargo del caso; lo demás pasa
   * como traspaso de esa tarea. De 3 en 3 para no saturar Strapi; cada fila
   * muestra su resultado (y su "Reintentar" o "Deshacer").
   */
  async function asignarSeleccion(m: MiembroBandeja) {
    const elegidas = ordenadas.filter((t) => seleccion.has(t.documentId) && t.responsable?.documentId !== m.documentId);
    setAsignandoGrupo(true);
    let bien = 0;
    for (let i = 0; i < elegidas.length; i += 3) {
      const r = await Promise.all(elegidas.slice(i, i + 3).map((t) => asignarPaciente(t, m, esAsignarCaso(t) ? "caso" : "tarea")));
      bien += r.filter(Boolean).length;
    }
    setAsignandoGrupo(false);
    setSeleccion(new Set());
    const fallaron = elegidas.length - bien;
    if (fallaron) toast.error(`${bien} de ${elegidas.length} quedaron con ${primerNombre(m.nombre)}. ${fallaron} no se guardaron: usa "Reintentar" en la fila.`);
    else toast.success(`${bien} ${bien === 1 ? "pendiente quedó" : "pendientes quedaron"} con ${primerNombre(m.nombre)}.`);
  }

  /** Pide a Strapi a quién pasar cada pendiente visible; nada se guarda todavía. */
  async function prepararReparto(lista: PendienteBandeja[]) {
    setPreparando(true);
    const r = await sugerirReparto(lista.map((t) => t.documentId)).catch(() => ({ ok: false as const, error: "No se pudo conectar." }));
    setPreparando(false);
    if (!r.ok) return void toast.error(r.error);
    setSeleccion(new Set());
    setReparto(Object.fromEntries(r.data.map((x) => [x.tarea, { persona: x.persona, motivo: x.motivo }])));
  }

  /** Aplica el reparto revisado: cada fila con lo que le corresponde (caso o tarea). */
  async function aplicarReparto() {
    if (!reparto) return;
    const pares = ordenadas
      .filter((t) => reparto[t.documentId]?.persona && reparto[t.documentId].persona!.documentId !== t.responsable?.documentId)
      .map((t) => ({ t, m: reparto[t.documentId].persona! }));
    setAsignandoGrupo(true);
    let bien = 0;
    for (let i = 0; i < pares.length; i += 3) {
      const r = await Promise.all(pares.slice(i, i + 3).map(({ t, m }) => asignarPaciente(t, m, esAsignarCaso(t) ? "caso" : "tarea")));
      bien += r.filter(Boolean).length;
    }
    setAsignandoGrupo(false);
    setReparto(null);
    const fallaron = pares.length - bien;
    if (fallaron) toast.error(`Se repartieron ${bien} de ${pares.length}. ${fallaron} no se guardaron: usa "Reintentar" en la fila.`);
    else toast.success(`Listo: ${bien} ${bien === 1 ? "pendiente repartido" : "pendientes repartidos"}. Cada uno se puede deshacer en su fila.`);
  }

  /** Vuelve a como estaba antes de asignar (responsable de la tarea y del caso). */
  async function deshacer(id: string, silencioso = false) {
    const e = estados[id];
    if (e?.tipo !== "ok") return;
    const previa = e.previa;
    setEstados((x) => ({ ...x, [id]: { tipo: "guardando", nombre: e.nombre, modo: e.modo, texto: "Deshaciendo…" } }));
    const r = await deshacerAsignacion({
      tarea: id,
      modo: e.modo,
      caso: previa.caso?.documentId ?? null,
      responsableTarea: previa.responsable?.documentId ?? null,
      responsableCaso: previa.detalleCaso?.responsableCaso?.documentId ?? null,
    }).catch(() => ({ ok: false as const, error: "No se pudo conectar." }));
    if (!r.ok) {
      setEstados((x) => ({ ...x, [id]: e }));
      return void (silencioso || toast.error(`No se pudo deshacer: ${r.error}`));
    }
    setEstados((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== id)));
    setAvanzadas((x) => {
      const n = new Set(x);
      n.delete(id);
      return n;
    });
    setDatos((d) =>
      d && {
        ...d,
        abiertas: d.abiertas.some((x) => x.documentId === id) ? d.abiertas.map((x) => (x.documentId === id ? previa : x)) : [previa, ...d.abiertas],
        resueltasHoy: d.resueltasHoy.filter((x) => x.documentId !== id),
      }
    );
    if (!silencioso) toast.success("Se deshizo. Ya puedes asignarlo a quien corresponde.");
  }

  /** Desde "Resuelto hoy": cambiar a quien quedó como responsable del caso. */
  async function cambiarResponsable(t: PendienteBandeja, m: MiembroBandeja) {
    const r = await asignarPendiente({ tarea: t.documentId, persona: m.documentId, nombre: m.nombre, modo: "caso", caso: t.caso?.documentId ?? null }).catch(() => ({
      ok: false as const,
      error: "No se pudo conectar.",
    }));
    if (!r.ok) return void toast.error(r.error);
    setDatos((d) => d && { ...d, resueltasHoy: d.resueltasHoy.map((x) => (x.documentId === t.documentId ? { ...x, evidencia: `Responsable del caso: ${m.nombre}`, detalleCaso: x.detalleCaso ? { ...x.detalleCaso, responsableCaso: { documentId: m.documentId, nombre: m.nombre } } : null } : x)) });
    toast.success(`${primerNombre(m.nombre)} queda a cargo del caso.`);
  }

  /** Aceptar un traspaso, empezar o terminar una tarea propia, desde la fila. */
  async function cambiarEstado(t: PendienteBandeja, accion: "aceptar" | "en_curso" | "hecha") {
    setTrabajando(t.documentId);
    const r =
      accion === "aceptar"
        ? await aceptarTarea(t.documentId).catch(() => ({ ok: false as const, error: "No se pudo conectar." }))
        : await actualizarEstadoTarea(t.documentId, accion).catch(() => ({ ok: false as const, error: "No se pudo conectar." }));
    setTrabajando(null);
    if (!r.ok) return void toast.error(r.error);
    if (accion === "hecha") {
      const sig = (r as { siguiente?: { documentId: string; titulo: string } | null }).siguiente ?? null;
      registrarResultado(t, "Marcaste el pendiente como hecho.", null, sig);
      if (sig) toast.success("Hecha. Te toca:", { description: sig.titulo, duration: 8000 });
      else toast.success("Hecha.");
      setDatos((d) => d && { ...d, abiertas: d.abiertas.filter((x) => x.documentId !== t.documentId), resueltasHoy: [{ ...t, estado: "hecha", completadaEn: new Date().toISOString() }, ...d.resueltasHoy] });
      if (sig) recargar();
      return;
    }
    toast.success(accion === "aceptar" ? "Aceptada: ya es tuya." : "En curso.");
    setDatos((d) => d && { ...d, abiertas: d.abiertas.map((x) => (x.documentId === t.documentId ? (accion === "aceptar" ? { ...x, aceptacion: "aceptada" } : { ...x, estado: "en_curso" }) : x)) });
  }

  async function marcarHecha(t: PendienteBandeja) {
    const r = await actualizarEstadoTarea(t.documentId, "hecha").catch(() => ({ ok: false as const, error: "No se pudo conectar." }));
    if (!r.ok) return void toast.error(r.error);
    toast.success("Marcada como hecha.");
    registrarResultado(t, "Marcaste el pendiente como hecho.", null, (r as { siguiente?: { titulo: string } | null }).siguiente ?? null);
    // Se quita ya de "Lo tuyo" para que la jornada muestre la siguiente prioridad sin esperar la recarga.
    setDatos((d) => d && { ...d, abiertas: d.abiertas.filter((x) => x.documentId !== t.documentId), resueltasHoy: [{ ...t, estado: "hecha", completadaEn: new Date().toISOString() }, ...d.resueltasHoy] });
    setAbierta(null);
    recargar();
  }

  const tareaAbierta = abierta ? ([...abiertas, ...resueltas].find((t) => t.documentId === abierta) ?? null) : null;

  // ── Encabezado: "Hoy, Carla" y qué le toca ──────────────────────────────
  const nombre = panel?.persona ? primerNombre(panel.persona.nombre) : null;
  const pendientesTuyos = agrupar(tuyas.filter((t) => estados[t.documentId]?.tipo !== "ok")).filas.length;
  const fuera = panel?.persona?.enJornada === false;
  const inicio = horaDe(panel?.persona?.horario, 0);
  const fin = horaDe(panel?.persona?.horario, 1);
  const horaActual = new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Ciudad_Juarez" });
  const antesDeEmpezar = fuera && inicio && horaActual < inicio.padStart(5, "0");
  const dia = new Date(`${hoy}T12:00:00`).getDay();
  const retomar = antesDeEmpezar ? `hoy a las ${inicio}` : dia === 5 || dia === 6 ? `el lunes a las ${inicio}` : `mañana a las ${inicio}`;

  return (
    <section aria-labelledby="titulo-hoy" className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80">
      <header className="relative overflow-hidden bg-navy px-5 pb-6 pt-6 text-white sm:px-6">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/25 blur-3xl" />
        <p className="relative text-sm font-medium text-blue-100/80 first-letter:uppercase">
          {new Date(`${hoy}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}
          {panel?.persona?.horario && <span> · tu horario {panel.persona.horario}</span>}
        </p>
        <h1 id="titulo-hoy" className="relative mt-1 text-[28px] font-extrabold leading-tight tracking-tight sm:text-4xl">
          {saludo(horaActual)}
          {nombre && <>, {nombre}</>}
        </h1>
        <p className="relative mt-2 text-[16px] text-blue-50/90">
          {datos === null
            ? "No pude cargar la bandeja. El chat y tus herramientas siguen funcionando."
            : resumenDe(perfil, pendientesTuyos, delEquipo.length)}
        </p>
        {datos !== null && pendientesTuyos > 0 && (
          <button
            type="button"
            onClick={() => onPedir("Arma mi plan de hoy: en qué orden hago mis pendientes y por qué. Máximo 3 puntos.")}
            className="relative mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-[15px] font-semibold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-[0.98]"
          >
            <Sparkles className="h-4 w-4 text-sky-300" aria-hidden /> Arma mi plan del día
          </button>
        )}
        {fuera && pendientesTuyos > 0 && inicio && (
          <p role="status" className="relative mt-3 inline-flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <span>
              {antesDeEmpezar ? `Tu horario empieza a las ${inicio}.` : `Tu horario terminó${fin ? ` a las ${fin}` : ""}.`} Retoma lo pendiente {retomar}.
            </span>
          </p>
        )}
      </header>

      <TuDiaTareas panel={panel} hoy={hoy} puedeAbrir={(id) => abiertas.some((t) => t.documentId === id)} onAbrir={setAbierta} onPedir={onPedir} />

      {datos && filtro === "tuyo" && (
        <JornadaGuiada
          tareas={tuyas.filter((t) => estados[t.documentId]?.tipo !== "ok")}
          hoy={hoy}
          yo={yo}
          nombre={nombre}
          cierreCerca={Boolean(fuera && !antesDeEmpezar) || Boolean(fin && horaActual >= restarHora(fin, 60))}
          necesitaDe={necesitaDe}
          resultado={resultado}
          onResolver={(t) => setAbierta(t.documentId)}
          onSeguir={() => setResultado(null)}
        />
      )}

      {/* La jornada guiada ocupa el lugar de "una cosa a la vez" en "Lo tuyo"; la lista queda debajo. */}
      {datos && enFoco && !JORNADA_GUIADA ? (
        <Enfoque
          t={actual}
          extras={actual ? (extrasDe.get(actual.documentId) ?? []) : []}
          posicion={actual ? ordenadas.filter((t) => !avanzadas.has(t.documentId)).indexOf(actual) + 1 : 0}
          total={ordenadas.filter((t) => !avanzadas.has(t.documentId)).length}
          hechas={hechas}
          hoy={hoy}
          yo={yo}
          perfil={perfil}
          equipo={equipo}
          estado={actual ? estados[actual.documentId] : undefined}
          trabajando={Boolean(actual && trabajando === actual.documentId)}
          ofertaReparto={sinDueno}
          saltadas={saltadas.size}
          onRepartir={() => {
            cambiarVista("lista");
            void prepararReparto(ordenadas.filter((t) => !estados[t.documentId] || estados[t.documentId].tipo === "error"));
          }}
          onUnoPorUno={() => setSinOferta(true)}
          onAsignar={(m, modo) => actual && void asignarPaciente(actual, m, modo)}
          onEstado={(a) => actual && void cambiarEstado(actual, a)}
          onDeshacer={() => actual && void deshacerPaciente(actual.documentId)}
          onSaltar={() => actual && setSaltadas((x) => new Set([...x, actual.documentId]))}
          onVerSaltadas={() => setSaltadas(new Set())}
          onAbrir={() => actual && setAbierta(actual.documentId)}
          onLista={() => cambiarVista("lista")}
          onPedir={onPedir}
        />
      ) : datos && (
        <>
          <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:px-6 2xl:flex-row 2xl:items-center 2xl:justify-between">
            <div role="tablist" aria-label="Qué ver" className="flex gap-1 rounded-full bg-slate-100 p-1">
              {(
                [
                  ["tuyo", perfil === "coordina" ? "Para decidir tú" : perfil === "medico" ? "Tus pacientes" : "Lo tuyo", perfil === "coordina" ? "Para ti" : perfil === "medico" ? "Pacientes" : "Lo tuyo", pendientesTuyos],
                  ["equipo", "Equipo", "Equipo", delEquipo.length],
                  ["resuelto", "Resuelto hoy", "Resuelto", resueltas.length],
                ] as const
              )
                .filter(([clave]) => clave !== "equipo" || puedeAsignar(perfil))
                .map(([clave, etiqueta, corta, n]) => (
                <button
                  key={clave}
                  type="button"
                  role="tab"
                  aria-selected={filtro === clave && !termino}
                  onClick={() => {
                    setFiltro(clave);
                    setBusqueda("");
                    if (clave !== "equipo") setPersona(null);
                  }}
                  className={cn(
                    "flex-1 whitespace-nowrap rounded-full px-2 py-2 text-sm font-semibold transition sm:flex-none sm:px-4",
                    filtro === clave && !termino ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <span className="hidden sm:inline">{etiqueta}</span>
                  <span className="sm:hidden">{corta}</span>
                  <span className={cn("ml-1.5 rounded-full px-1.5 text-xs", clave === "tuyo" && n ? "bg-amber-100 text-amber-900" : "bg-slate-200/70 text-slate-600")}>{n}</span>
                </button>
              ))}
            </div>
            <Button type="button" variant="ghost" onClick={() => cambiarVista("foco")} className="h-10 self-start rounded-full px-4 text-sm font-semibold text-primary 2xl:ml-auto 2xl:self-auto">
              <Sparkles className="mr-1.5 h-4 w-4" aria-hidden /> Una cosa a la vez
            </Button>
            <div className="relative 2xl:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar paciente, folio o procedimiento"
                aria-label="Buscar paciente, folio o procedimiento"
                className="h-11 w-full rounded-full bg-slate-50 pl-9 pr-4 text-[15px] outline-none ring-1 ring-slate-200 transition focus:bg-white focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          {filtro === "equipo" && !termino && personas.length > 0 && (
            <div className="border-b border-slate-100 px-4 py-3 sm:px-6">
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                <button
                  type="button"
                  onClick={() => setPersona(null)}
                  className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition", !persona ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400")}
                >
                  Todos
                </button>
                {personas.map((p) => (
                  <button
                    key={p.documentId}
                    type="button"
                    aria-pressed={persona === p.documentId}
                    onClick={() => setPersona(persona === p.documentId ? null : p.documentId)}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold ring-1 transition",
                      persona === p.documentId ? "bg-blue-50 text-blue-900 ring-primary" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400"
                    )}
                  >
                    <span className="relative">
                      <Iniciales nombre={p.nombre} className="h-7 w-7 text-[11px]" />
                      {p.color && p.color !== "verde" && (
                        <span className={cn("absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white", p.color === "rojo" ? "bg-red-500" : "bg-amber-400")} aria-hidden />
                      )}
                    </span>
                    {primerNombre(p.nombre)}
                    {p.color && p.color !== "verde" && <span className="sr-only">: {p.frase}</span>}
                    <span className={cn("rounded-full px-1.5 text-xs", p.tarde ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600")}>{p.total}</span>
                  </button>
                ))}
              </div>
              {persona &&
                (() => {
                  const p = personas.find((x) => x.documentId === persona);
                  if (!p) return null;
                  return (
                    <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3">
                      <p className="min-w-0 flex-1 text-[15px] text-slate-700">
                        <b className="text-slate-900">{p.nombre}</b> {p.total ? `tiene ${p.total} ${p.total === 1 ? "pendiente" : "pendientes"}` : "no tiene pendientes abiertos"}
                        {p.tarde ? `, ${p.tarde} para hoy o vencido${p.tarde === 1 ? "" : "s"}` : ""}.
                        {p.color && p.color !== "verde" && p.frase && <span className={cn("ml-1 font-medium", p.color === "rojo" ? "text-red-700" : "text-amber-800")}>{p.frase}.</span>}
                      </p>
                      <Button type="button" variant="outline" className="h-10 gap-1.5 rounded-full bg-white" onClick={() => onPedir(`¿Qué le pido hoy a ${p.nombre}? Dime en 2 o 3 puntos y déjale la tarea si te digo que sí.`)}>
                        <Sparkles className="h-4 w-4 text-primary" aria-hidden /> ¿Qué le pido?
                      </Button>
                    </div>
                  );
                })()}
            </div>
          )}

          {filtro === "resuelto" && !termino ? (
            resueltas.length ? (
              <ul className="divide-y divide-slate-100">
                {resueltas.map((t) => {
                  const q = quienEs(t);
                  return (
                    <li key={t.documentId} className="flex flex-wrap items-start gap-3 px-4 py-3.5 sm:px-6">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-blue-600" aria-hidden />
                      <p className="min-w-0 flex-1 text-[15px] text-slate-700">
                        {t.caso ? (
                          <button type="button" onClick={() => setAbierta(t.documentId)} className="font-semibold text-slate-900 hover:text-primary hover:underline">
                            {q.nombre}
                          </button>
                        ) : (
                          <b className="text-slate-900">{q.nombre}</b>
                        )}
                        {q.motivo && <span className="text-slate-500"> · {q.motivo}</span>}
                        <span className="block text-slate-600">{t.evidencia ?? queFalta(t).texto}</span>
                        {t.completadaEn && <span className="text-xs text-slate-400">{hace(t.completadaEn)}</span>}
                      </p>
                      {t.caso && /^Responsable del caso:/.test(t.evidencia ?? "") && (
                        <SelectorPersona equipo={equipo} verbo="Cambiar responsable" modo="caso" variante="secundaria" excluir={t.detalleCaso?.responsableCaso?.documentId} onElegir={(m) => void cambiarResponsable(t, m)} />
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-6 py-10 text-center text-[15px] text-slate-500">Todavía no hay nada resuelto hoy.</p>
            )
          ) : ordenadas.length ? (
            <>
            {(() => {
              if (perfil !== "coordina") return null;
              const disponibles = ordenadas.filter((t) => !estados[t.documentId] || estados[t.documentId].tipo === "error");
              const marcadas = disponibles.filter((t) => seleccion.has(t.documentId));
              const todas = disponibles.length > 0 && marcadas.length === disponibles.length;
              const casos = marcadas.filter(esAsignarCaso).length;
              const tareas = marcadas.length - casos;
              if (reparto) {
                const aplicar = disponibles.filter((t) => reparto[t.documentId]?.persona && reparto[t.documentId].persona!.documentId !== t.responsable?.documentId).length;
                return (
                  <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-blue-100 bg-blue-50/95 px-4 py-2.5 backdrop-blur sm:px-6">
                    <p className="flex min-w-0 items-center gap-2 text-sm text-blue-950">
                      <Sparkles className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        <b>Reparto sugerido.</b> Revisa, cambia lo que no te convenza y aplícalo.
                      </span>
                    </p>
                    <div className="ml-auto flex items-center gap-2">
                      <Button type="button" variant="ghost" className="h-10 rounded-full text-slate-600" onClick={() => setReparto(null)} disabled={asignandoGrupo}>
                        Cancelar
                      </Button>
                      <Button type="button" className="h-11 rounded-full px-5 text-[15px] font-semibold" onClick={() => void aplicarReparto()} disabled={asignandoGrupo || !aplicar}>
                        {asignandoGrupo ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-1.5 h-4 w-4" aria-hidden />}
                        Aplicar reparto ({aplicar})
                      </Button>
                    </div>
                  </div>
                );
              }
              return (
                <div className={cn("sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-2.5 sm:px-6", marcadas.length ? "bg-blue-50/95 backdrop-blur" : "bg-white")}>
                  <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={todas}
                      ref={(el) => {
                        if (el) el.indeterminate = marcadas.length > 0 && !todas;
                      }}
                      onChange={() => setSeleccion(todas ? new Set() : new Set(disponibles.map((t) => t.documentId)))}
                      className="h-[18px] w-[18px] cursor-pointer rounded accent-blue-700"
                    />
                    {marcadas.length ? <span className="text-blue-900"><b>{marcadas.length}</b> {marcadas.length === 1 ? "seleccionado" : "seleccionados"}</span> : "Seleccionar todo"}
                  </label>
                  {marcadas.length === 0 && disponibles.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void prepararReparto(disponibles)}
                      disabled={preparando}
                      className="ml-auto h-10 gap-1.5 rounded-full border-blue-200 bg-white px-4 font-semibold text-primary hover:bg-blue-50"
                    >
                      {preparando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
                      Repartir por mí
                    </Button>
                  )}
                  {marcadas.length > 0 && (
                    <div className="ml-auto flex items-center gap-2">
                      <Button type="button" variant="ghost" className="h-10 rounded-full text-slate-600" onClick={() => setSeleccion(new Set())}>
                        Cancelar
                      </Button>
                      {asignandoGrupo ? (
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[15px] font-medium text-blue-800 ring-1 ring-blue-200">
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Asignando…
                        </span>
                      ) : (
                        <SelectorPersona
                          equipo={equipo}
                          verbo={`Asignar ${marcadas.length} a…`}
                          modo="tarea"
                          titulo={`¿A quién le pasas ${marcadas.length === 1 ? "este pendiente" : `estos ${marcadas.length}`}?`}
                          explicacion={[
                            casos ? `${casos === 1 ? "1 caso queda" : `${casos} casos quedan`} a su cargo (responsable del caso).` : "",
                            tareas ? `${tareas === 1 ? "1 tarea pasa" : `${tareas} tareas pasan`} como traspaso que acepta en su panel.` : "",
                          ].filter(Boolean).join(" ")}
                          onElegir={(m) => void asignarSeleccion(m)}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
            <ul className="divide-y divide-slate-100">
              {ordenadas.map((t, n) => {
                const grupo = (x: PendienteBandeja) => (queFalta(x).bloqueo ? "Urgente" : (ETAPAS_ABIERTAS[etapaIndice(x)]?.label ?? "Sin caso"));
                const titulo = n === 0 || grupo(ordenadas[n - 1]) !== grupo(t) ? grupo(t) : null;
                return (
                <Fragment key={t.documentId}>
                {titulo && (
                  <li className={cn("px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] sm:px-6", titulo === "Urgente" ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-500")}>
                    {titulo} · {ordenadas.filter((x) => grupo(x) === titulo).length}
                  </li>
                )}
                <Fila
                  sugerencia={
                    reparto && reparto[t.documentId] && (!estados[t.documentId] || estados[t.documentId].tipo === "error")
                      ? {
                          ...reparto[t.documentId],
                          onCambiar: (m) => setReparto((r) => r && { ...r, [t.documentId]: { persona: m, motivo: "lo elegiste tú" } }),
                          onQuitar: () => setReparto((r) => r && Object.fromEntries(Object.entries(r).filter(([k]) => k !== t.documentId))),
                        }
                      : null
                  }
                  perfil={perfil}
                  trabajando={trabajando === t.documentId}
                  onEstado={(a) => void cambiarEstado(t, a)}
                  seleccion={
                    reparto || perfil !== "coordina"
                      ? undefined
                      : !estados[t.documentId] || estados[t.documentId].tipo === "error"
                      ? {
                          marcada: seleccion.has(t.documentId),
                          onCambiar: () =>
                            setSeleccion((x) => {
                              const n = new Set(x);
                              if (n.has(t.documentId)) n.delete(t.documentId);
                              else n.add(t.documentId);
                              return n;
                            }),
                        }
                      : null
                  }
                  t={t}
                  hoy={hoy}
                  yo={yo}
                  equipo={equipo}
                  estado={estados[t.documentId]}
                  onAbrir={() => setAbierta(t.documentId)}
                  extras={extrasDe.get(t.documentId)}
                  onAsignar={(m, modo) => void asignarPaciente(t, m, modo)}
                  onDeshacer={() => void deshacerPaciente(t.documentId)}
                />
                </Fragment>
                );
              })}
            </ul>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-600">
                {termino ? <Search className="h-5 w-5" aria-hidden /> : <Check className="h-6 w-6" aria-hidden />}
              </span>
              <p className="text-[16px] font-semibold text-slate-800">
                {termino
                  ? "No encontré ese paciente en los pendientes."
                  : filtro === "tuyo"
                    ? perfil === "coordina"
                      ? "Nada espera tu decisión ahora."
                      : perfil === "medico"
                        ? "Tus pacientes no tienen pendientes abiertos."
                        : "Estás al día: no tienes pendientes abiertos."
                    : "El equipo no tiene pendientes abiertos."}
              </p>
              {termino && <p className="text-sm text-slate-500">Busca por nombre, folio, procedimiento, hospital o médico.</p>}
            </div>
          )}
        </>
      )}

      <Detalle
        key={tareaAbierta?.documentId ?? "ninguna"}
        t={tareaAbierta}
        hoy={hoy}
        yo={yo}
        equipo={equipo}
        estado={tareaAbierta ? estados[tareaAbierta.documentId] : undefined}
        onCerrar={() => setAbierta(null)}
        onAsignar={(m, modo) => tareaAbierta && void asignarPaciente(tareaAbierta, m, modo)}
        onHecha={() => tareaAbierta && void marcarHecha(tareaAbierta)}
        perfil={perfil}
        onDeshacer={() => tareaAbierta && void deshacerPaciente(tareaAbierta.documentId)}
        onPreguntar={(pregunta) => {
          if (!tareaAbierta?.caso) return;
          const q = quienEs(tareaAbierta);
          setAbierta(null);
          onPreguntar({ documentId: tareaAbierta.caso.documentId, folio: tareaAbierta.caso.caseNumber, nombre: q.sinNombre ? tareaAbierta.caso.caseNumber : q.nombre }, pregunta);
        }}
      />
    </section>
  );
}
