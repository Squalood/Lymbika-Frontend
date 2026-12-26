"use client";

import Link from "next/link";
import type { ComponentType } from "react";
import { AlarmClock, ArrowRight, ArrowRightLeft, CheckCircle2, ChevronDown, ClipboardList, PenLine, Siren, Sun } from "lucide-react";
import IsotipoLymbika from "./isotipo-lymbika";
import { cn } from "@/lib/utils";
import { fechaCorta } from "@/lib/case/operations";
import type { PanelHoy as Panel } from "@/types/agente";
import { conPaciente, hrefCaso } from "./texto-seguro";
import { PEDIDOS, esPorHitos } from "./mi-jornada";

/**
 * "Una cosa a la vez": al abrir el asistente se ve solo lo siguiente que toca,
 * con dos botones (Ayúdame / Ya quedó). Todo lo demás del panel queda detrás
 * de "Ver todo" para que nadie se paralice frente a listas largas. Sale de los
 * datos de GET /operacion/hoy, sin IA.
 */

type Tipo = "escalado" | "vencida" | "hoy" | "bloque" | "registro" | "turno" | "rutina" | "nada";

export type Siguiente = {
  titulo: string;
  porque: string;
  /** Interno: solo para el enlace de respaldo; nunca se pinta. */
  folio: string | null;
  /** Nombre del paciente (sin abreviar): así se reconoce el caso en pantalla. */
  paciente?: string | null;
  casoDocumentId: string | null;
  urgente: boolean;
  tipo: Tipo;
};

/** Color e ícono por tipo: que se entienda de un vistazo qué tan urgente es. Clases completas para Tailwind. */
const ESTILO: Record<Tipo, { icono: ComponentType<{ className?: string }>; etiqueta: string; fondo: string; circulo: string; chip: string; boton: string }> = {
  escalado: { icono: Siren, etiqueta: "Urgente", fondo: "from-rose-50 via-white to-orange-50 ring-rose-200", circulo: "from-rose-500 to-red-600", chip: "bg-rose-100 text-rose-800", boton: "from-rose-600 to-red-600" },
  vencida: { icono: AlarmClock, etiqueta: "Atrasado", fondo: "from-amber-50 via-white to-orange-50 ring-amber-200", circulo: "from-amber-400 to-orange-500", chip: "bg-amber-100 text-amber-900", boton: "from-amber-500 to-orange-600" },
  hoy: { icono: ClipboardList, etiqueta: "Para hoy", fondo: "from-blue-50 via-white to-indigo-50 ring-blue-200", circulo: "from-sky-500 to-blue-600", chip: "bg-blue-100 text-blue-800", boton: "from-blue-600 to-indigo-600" },
  bloque: { icono: Sun, etiqueta: "Tu bloque", fondo: "from-violet-50 via-white to-fuchsia-50 ring-violet-200", circulo: "from-violet-500 to-fuchsia-500", chip: "bg-violet-100 text-violet-800", boton: "from-violet-600 to-fuchsia-600" },
  registro: { icono: PenLine, etiqueta: "Falta registrar", fondo: "from-sky-50 via-white to-sky-50 ring-sky-200", circulo: "from-sky-500 to-sky-500", chip: "bg-sky-100 text-sky-800", boton: "from-sky-600 to-sky-600" },
  turno: { icono: ArrowRightLeft, etiqueta: "Fin de tu día", fondo: "from-indigo-50 via-white to-sky-50 ring-indigo-200", circulo: "from-indigo-500 to-sky-500", chip: "bg-indigo-100 text-indigo-800", boton: "from-indigo-600 to-sky-600" },
  rutina: { icono: PenLine, etiqueta: "Tu rutina", fondo: "from-sky-50 via-white to-blue-50 ring-sky-200", circulo: "from-sky-500 to-blue-500", chip: "bg-sky-100 text-sky-800", boton: "from-sky-600 to-blue-600" },
  nada: { icono: IsotipoLymbika, etiqueta: "Al día", fondo: "from-blue-50 via-white to-sky-50 ring-blue-200", circulo: "from-blue-500 to-sky-500", chip: "bg-blue-100 text-blue-800", boton: "from-blue-600 to-indigo-600" },
};

/** Lo siguiente que toca, por prioridad: escalados, vencidas, para hoy, su bloque, lo que pide su rutina. */
/** Ya pasó el fin de su jornada de hoy (hora de Ciudad Juárez). Sin horario, no se sabe: false. */
function jornadaTerminada(p: Panel, ahora = new Date()): boolean {
  if (p.persona?.enJornada) return false;
  const fin = /[–-]\s*(\d{1,2}):(\d{2})\s*$/.exec(p.persona?.horario ?? "");
  if (!fin) return false;
  const [h, m] = ahora
    .toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Ciudad_Juarez" })
    .split(":")
    .map(Number);
  return h * 60 + m >= Number(fin[1]) * 60 + Number(fin[2]);
}

export function loSiguiente(p: Panel): Siguiente | null {
  const deTarea = (t: Panel["vencidas"][number], porque: string, tipo: Tipo, urgente = false): Siguiente => ({
    titulo: conPaciente(t.titulo, t.caso?.caseNumber, t.caso?.paciente),
    porque,
    folio: t.caso?.caseNumber ?? null,
    paciente: t.caso?.paciente ?? null,
    casoDocumentId: t.caso?.documentId ?? null,
    urgente,
    tipo,
  });
  const escalado = p.escalados?.[0];
  if (escalado) return deTarea(escalado, "Escalado: necesita a una persona ya.", "escalado", true);
  const vencida = p.vencidas[0];
  if (vencida) return deTarea(vencida, vencida.vencimiento ? `Venció el ${fechaCorta(vencida.vencimiento)}.` : "Está vencida.", "vencida", true);
  const hoy = p.hoy.find((t) => t.aceptacion !== "pendiente_aceptacion" && t.estado !== "bloqueada");
  if (hoy) return deTarea(hoy, "Es para hoy.", "hoy");
  if (p.rutina?.ahora) return { titulo: p.rutina.ahora.que, porque: `Tu bloque de ${p.rutina.ahora.hora}.`, folio: null, casoDocumentId: null, urgente: false, tipo: "bloque" };
  // Sin nada urgente y con bloques por delante: que sepa por dónde empezar.
  const empezar = p.rutina?.siguiente ?? null;
  if (empezar) {
    const hora = /^\d{1,2}:\d{2}/.exec(empezar.hora)?.[0];
    return { titulo: `Empieza por: ${empezar.que}`, porque: hora ? `Es lo que sigue en tu día (${hora}). Te ayudo a arrancar.` : "Es lo que sigue en tu día. Te ayudo a arrancar.", folio: null, casoDocumentId: null, urgente: false, tipo: "bloque" };
  }
  // Su día ya terminó: lo que su rutina pide registrar y hoy no tiene (también fuera de horario: es para terminar, no un aviso).
  const faltan = (p.rutina?.esperados ?? []).filter((e) => e.hoy === 0).map((e) => e.etiqueta.toLowerCase());
  if (faltan.length) {
    return { titulo: `Registrar lo de hoy: ${faltan.join(", ")}`, porque: "Cuéntamelo en un mensaje y lo dejo registrado.", folio: null, casoDocumentId: null, urgente: false, tipo: "registro" };
  }
  // Terminó su día y atiende un canal: entregar el turno a quien sigue. Con
  // rutina por hitos no hay horas que lo digan: cuenta el fin de su jornada.
  const atiendeCanal = (p.persona?.areas ?? []).some((a) => a === "agenda" || a === "seguimiento");
  const termino = esPorHitos(p.rutina?.bloques) ? jornadaTerminada(p) : !p.rutina?.ahora && !p.rutina?.siguiente;
  if (atiendeCanal && (p.rutina?.bloques?.length ?? 0) > 0 && termino) {
    return { titulo: "Entrega tu turno a quien sigue", porque: "Te armo el relevo y le aviso por WhatsApp.", folio: null, casoDocumentId: null, urgente: false, tipo: "turno" };
  }
  const captura = p.captura?.[0];
  if (captura) return { titulo: captura.titulo, porque: "Lo pide tu rutina hoy.", folio: null, casoDocumentId: null, urgente: false, tipo: "rutina" };
  return null;
}

/** Cuántas cosas hay detrás de "Ver todo". */
export const pendientesDelPanel = (p: Panel) =>
  (p.escalados?.length ?? 0) + p.vencidas.length + p.hoy.length + (p.bloqueadas?.length ?? 0) + p.porAceptar.length;

type Props = {
  panel: Panel;
  verTodo: boolean;
  onVerTodo: () => void;
  onPedir: (texto: string) => void;
};

export default function LoSiguiente({ panel, verTodo, onVerTodo, onPedir }: Props) {
  const s = loSiguiente(panel);
  // Lo que se manda al chat (y se ve en la burbuja): paciente y acción, nunca el folio.
  const conNombre = Boolean(s?.paciente && !s.titulo.includes(s.paciente));
  const ref = s ? (conNombre ? `${s.paciente} · ${s.titulo}` : s.titulo) : "";
  const total = pendientesDelPanel(panel);
  const e = ESTILO[s?.tipo ?? "nada"];
  const Icono = e.icono;

  return (
    <div className={cn("relative overflow-hidden rounded-3xl bg-gradient-to-br p-4 shadow-sm ring-1 sm:p-5", e.fondo)}>
      <div className="flex items-start gap-3 sm:gap-4">
        <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-md sm:h-14 sm:w-14", e.circulo)} aria-hidden>
          <Icono className="h-6 w-6 sm:h-7 sm:w-7" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Lo siguiente</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", e.chip)}>{e.etiqueta}</span>
          </div>
          {s ? (
            <>
              <p className="mt-1 text-lg font-bold leading-snug text-slate-900 sm:text-xl">
                {s.casoDocumentId && conNombre && (
                  <Link href={hrefCaso(s.folio, s.casoDocumentId)} className="mr-1 text-primary underline-offset-2 hover:underline">
                    {s.paciente} ·
                  </Link>
                )}
                {s.titulo}
                {s.casoDocumentId && !conNombre && (
                  <Link href={hrefCaso(s.folio, s.casoDocumentId)} className="ml-1.5 whitespace-nowrap text-sm font-medium text-primary underline-offset-2 hover:underline">
                    Ver caso
                  </Link>
                )}
              </p>
              <p className="mt-0.5 text-sm text-slate-600">{s.porque}</p>
            </>
          ) : (
            <>
              <p className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">Nada urgente por ahora 🎉</p>
              <p className="mt-0.5 text-sm text-slate-600">Pregúntame qué sigue y te lo preparo.</p>
            </>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onPedir(
              !s
                ? PEDIDOS.queHago
                : s.tipo === "turno"
                  ? "Arma mi entrega de turno para quien sigue: lo que dejo abierto, contactos esperando respuesta y citas de mañana. Déjale la tarea con el resumen y dame el texto para mandárselo."
                  : s.tipo === "registro"
                  ? `Ayúdame a registrar lo de hoy (${s.titulo.replace(/^Registrar lo de hoy: /, "")}). Pregúntame todo junto en una sola pregunta corta y regístralo con lo que te conteste.`
                  : `Ayúdame con esto: ${ref}. Prepárame lo necesario para que solo apruebe o envíe.`
            )
          }
          className={cn("inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 active:scale-[0.98]", e.boton)}
        >
          <IsotipoLymbika className="h-4 w-4" />
          {s ? "Ayúdame" : "¿Qué hago ahora?"}
        </button>
        {s && (
          <button
            type="button"
            onClick={() =>
              onPedir(
                s.tipo === "registro"
                  ? "Hoy no hice nada de eso; déjalo así y dime qué sigue."
                  : s.tipo === "turno"
                    ? "Ya entregué mi turno por mi cuenta; no hace falta armarlo."
                    : `Ya quedó: ${ref}. Regístralo y dime qué sigue.`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-blue-50 hover:ring-blue-300 active:scale-[0.98]"
          >
            <CheckCircle2 className="h-4 w-4 text-blue-600" aria-hidden />
            {s.tipo === "registro" ? "Hoy no hubo" : s.tipo === "turno" ? "Ya lo entregué" : "Ya quedó"}
          </button>
        )}
        <button
          type="button"
          onClick={onVerTodo}
          aria-expanded={verTodo}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-white"
        >
          {verTodo ? "Ocultar" : "Ver todo"}
          {!verTodo && total > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-slate-800 px-1.5 text-[11px] font-bold text-white">{total}</span>}
          {verTodo ? <ChevronDown className="h-4 w-4 rotate-180" aria-hidden /> : <ArrowRight className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </div>
  );
}
