"use client";

import {
  AlarmClock,
  ArrowRightLeft,
  Camera,
  CalendarCheck,
  ClipboardCheck,
  FlaskConical,
  HandCoins,
  HeartPulse,
  Megaphone,
  MessageCircle,
  MessageCircleQuestion,
  NotebookPen,
  PenLine,
  Receipt,
  Scale,
  Send,
  Stethoscope,
  TrendingUp,
  Undo2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { PanelHoy as Panel } from "@/types/agente";
import type { Accion } from "./acciones-rapidas";

/**
 * "Tus herramientas": 4 botones según quién entra (médico, dirección o las
 * áreas de su perfil en Configuración › Equipo). Cada uno le pide algo concreto
 * al asistente (mensaje) o deja lista la frase para completar (plantilla).
 */

type Herramienta = { etiqueta: string; icono: LucideIcon } & Pick<Accion, "mensaje" | "plantilla" | "atender" | "foto">;

const MEDICO: Herramienta[] = [
  { etiqueta: "Mis pacientes hoy", icono: HeartPulse, mensaje: "¿Qué pacientes míos tienen algo hoy o mañana: consultas, estudios o cirugías?" },
  { etiqueta: "Mis cirugías", icono: Stethoscope, mensaje: "¿Qué cirugías tengo próximas y qué les falta a cada una?" },
  { etiqueta: "Dejar indicación", icono: NotebookPen, plantilla: "Indicación para (paciente) …: " },
  { etiqueta: "Pedir al equipo", icono: Send, plantilla: "Pídele al equipo que … (paciente: )" },
];

/**
 * "¿Qué decido hoy?": quién espera algo de esta persona (regla 40 del asistente).
 * A dirección médica le llega el día a día del equipo; a dirección, el camino.
 */
const QUE_DECIDO: Herramienta = { etiqueta: "¿Qué decido hoy?", icono: Scale, mensaje: "¿Qué tengo que decidir o autorizar hoy? Cada uno con 2 opciones, el dato y tu recomendación, listo para aprobar." };

const DIRECCION: Herramienta[] = [
  { etiqueta: "¿Qué propones?", icono: TrendingUp, mensaje: "¿Qué propones esta semana para crecer? Dame 2 o 3 acciones con el dato que las justifica y déjame listo el primer paso de cada una (mensaje o tarea con responsable y fecha) para aprobarlo." },
  { etiqueta: "¿Cómo va el equipo?", icono: Users, mensaje: "¿Cómo va el equipo hoy? Lo atrasado y quién necesita apoyo, y déjame listo lo que le pido a cada quien para mandarlo." },
  QUE_DECIDO,
  { etiqueta: "Delegar algo", icono: Send, plantilla: "Pídele a  que  para el " },
];

/**
 * Dirección médica y administrativa (la Dra.): lo que el equipo espera de ella
 * primero; luego cotizaciones, pagos, números y aseguradoras. Se muestran 4: con
 * "¿Qué decido hoy?" al frente, "Trámites de aseguradora" queda para el chat.
 */
const DIRECCION_MEDICA: Herramienta[] = [
  QUE_DECIDO,
  { etiqueta: "Cotizaciones pendientes", icono: HandCoins, mensaje: "¿Qué cotizaciones están pendientes, por vencer o sin respuesta del paciente? Con monto y folio, en 5 puntos." },
  { etiqueta: "Pagos y facturas", icono: Receipt, mensaje: "¿Qué pagos y facturas están pendientes?" },
  { etiqueta: "Números del mes", icono: TrendingUp, mensaje: "Dame los números del mes: casos nuevos, cotizaciones presentadas y ganadas, cirugías y lo pendiente de cobrar, en 5 puntos y con la fuente." },
  { etiqueta: "Trámites de aseguradora", icono: ClipboardCheck, mensaje: "¿Qué trámites con aseguradoras están pendientes? Revisa tareas, registros y notas de los casos; dime responsable y siguiente paso." },
];

const POR_AREA: Record<string, Herramienta[]> = {
  agenda: [
    { etiqueta: "Foto al paciente", icono: Camera, foto: true },
    { etiqueta: "Confirmar citas de mañana", icono: CalendarCheck, mensaje: "Prepárame los mensajes de WhatsApp para confirmar las citas de mañana." },
    { etiqueta: "Atender un mensaje", icono: MessageCircle, atender: true },
    { etiqueta: "Pregúntame por mis casos", icono: MessageCircleQuestion, mensaje: "Pregúntame por mis casos que tengan información vieja o incompleta, uno por uno y con opciones para contestar rápido." },
    { etiqueta: "Entrega de turno", icono: ArrowRightLeft, mensaje: "Arma mi entrega de turno para quien sigue: lo que dejo abierto, contactos esperando respuesta y citas de mañana. Déjale la tarea con el resumen y dame el texto para mandárselo." },
    { etiqueta: "Recuperar contactos", icono: Undo2, mensaje: "¿Qué contactos no confirmaron o dejaron de contestar y conviene recuperar hoy? Prepárame los mensajes." },
  ],
  seguimiento: [
    { etiqueta: "Pregúntame por mis casos", icono: MessageCircleQuestion, mensaje: "Pregúntame por mis casos que tengan información vieja o incompleta, uno por uno y con opciones para contestar rápido." },
    { etiqueta: "Seguimiento de pacientes", icono: HeartPulse, mensaje: "¿A qué pacientes les toca seguimiento hoy? Prepárame los mensajes." },
    { etiqueta: "Mensaje a un médico", icono: Stethoscope, plantilla: "Mensaje para el Dr. : " },
    { etiqueta: "Médicos prospecto", icono: Megaphone, mensaje: "¿Qué médicos prospecto toca contactar esta semana y con qué material?" },
    { etiqueta: "Entrega de turno", icono: ArrowRightLeft, mensaje: "Arma mi entrega de turno para quien sigue: lo que dejo abierto, contactos esperando respuesta y citas de mañana. Déjale la tarea con el resumen y dame el texto para mandárselo." },
  ],
  cotizaciones: [
    { etiqueta: "Pedir cotización", icono: HandCoins, plantilla: "Pide la cotización al hospital … para (paciente) " },
    { etiqueta: "Pregúntame por mis casos", icono: MessageCircleQuestion, mensaje: "Pregúntame por mis casos que tengan información vieja o incompleta, uno por uno y con opciones para contestar rápido." },
    { etiqueta: "Estudios sin resultado", icono: FlaskConical, mensaje: "¿Qué estudios siguen sin resultado y a quién le pregunto?" },
    { etiqueta: "Cirugías de la semana", icono: Stethoscope, mensaje: "¿Qué cirugías hay esta semana y qué les falta?" },
  ],
  control: [
    { etiqueta: "Mis proyectos", icono: ClipboardCheck, mensaje: "¿Cómo van mis proyectos y encargos (tareas sin caso)? Lo atrasado primero, con responsable y siguiente paso, en 5 puntos." },
    { etiqueta: "Compromisos vencidos", icono: AlarmClock, mensaje: "¿Quién tiene compromisos vencidos y qué le pido a cada quien?" },
    { etiqueta: "Mis entregables", icono: ClipboardCheck, mensaje: "¿Qué entregables tengo pendientes y para cuándo?" },
    { etiqueta: "Preparar un anuncio", icono: Megaphone, plantilla: "Prepárame el texto de un anuncio para " },
  ],
  administracion: [{ etiqueta: "Pagos y facturas", icono: Receipt, mensaje: "¿Qué pagos y facturas están pendientes?" }],
  // Prospectos (médicos y clientes) y visitas: trabajo comercial, no contacto con pacientes.
  comercial: [
    { etiqueta: "Médicos por visitar", icono: Stethoscope, mensaje: "¿Qué médicos conviene visitar o contactar esta semana para que nos refieran pacientes? Dame 3 con el porqué y qué llevarles." },
    { etiqueta: "Registrar una visita", icono: NotebookPen, plantilla: "Visité al Dr. … (especialidad, hospital): acordamos " },
    { etiqueta: "Clientes prospecto", icono: Megaphone, mensaje: "¿Qué médicos o clientes prospecto tengo pendientes y qué sigue con cada uno? En 5 puntos." },
  ],
  regulatorio: [
    { etiqueta: "Pendientes regulatorios", icono: Scale, mensaje: "¿Qué pendientes de regulación sanitaria (COFEPRIS, avisos de funcionamiento, licencias, farmacia) hay abiertos y qué sigue con cada uno?" },
    { etiqueta: "Registrar un trámite", icono: ClipboardCheck, plantilla: "Trámite sanitario: … · estado: " },
  ],
};

const COMUNES: Herramienta[] = [
  { etiqueta: "Foto al paciente", icono: Camera, foto: true },
  { etiqueta: "Pregúntame por mis casos", icono: MessageCircleQuestion, mensaje: "Pregúntame por mis casos que tengan información vieja o incompleta, uno por uno y con opciones para contestar rápido." },
  { etiqueta: "Llena casos sin siguiente paso", icono: ClipboardCheck, mensaje: "Prepárame el siguiente paso de los casos que no lo tienen (o sin responsable): propón próxima acción, responsable y fecha de 5 en 5 para que solo apruebe." },
  { etiqueta: "Cuéntame qué hiciste", icono: PenLine, plantilla: "Así quedó: " },
];

/** Con varias áreas (p. ej. control + comercial + regulatorio), la primera de cada una antes que la segunda de cualquiera. */
function intercalar(listas: Herramienta[][]): Herramienta[] {
  const out: Herramienta[] = [];
  for (let i = 0; listas.some((l) => i < l.length); i++) for (const l of listas) if (l[i]) out.push(l[i]);
  return out;
}

/** Las 4 de esta persona: médico, dirección o sus áreas; se completa con las comunes. */
export function herramientasDe(p: Panel): Herramienta[] {
  const nivel = p.persona?.nivel ?? "";
  const base = p.especialista
    ? MEDICO
    : nivel === "direccion"
      ? DIRECCION
      : nivel === "direccion_medica"
        ? DIRECCION_MEDICA
        : intercalar((p.persona?.areas ?? []).map((a) => POR_AREA[a] ?? []));
  const vistas = new Set<string>();
  return [...base, ...COMUNES].filter((h) => !vistas.has(h.etiqueta) && vistas.add(h.etiqueta)).slice(0, 4);
}

/** Colores en ciclo para que cada botón se distinga. Clases completas para Tailwind. */
const COLORES = [
  { fondo: "from-sky-50 to-blue-100/60 ring-blue-200 hover:ring-blue-400", icono: "from-sky-500 to-blue-600" },
  { fondo: "from-violet-50 to-fuchsia-100/60 ring-violet-200 hover:ring-violet-400", icono: "from-violet-500 to-fuchsia-500" },
  { fondo: "from-amber-50 to-orange-100/60 ring-amber-200 hover:ring-amber-400", icono: "from-amber-400 to-orange-500" },
  { fondo: "from-emerald-50 to-teal-100/60 ring-emerald-200 hover:ring-emerald-400", icono: "from-emerald-500 to-teal-500" },
];

export default function Herramientas({ panel, onHerramienta }: { panel: Panel; onHerramienta: (h: Pick<Accion, "mensaje" | "plantilla" | "atender" | "foto">) => void }) {
  const lista = herramientasDe(panel);
  if (!lista.length) return null;
  return (
    <section aria-label="Tus herramientas" className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">Atajos de un toque</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {lista.map((h, i) => {
          const c = COLORES[i % COLORES.length];
          const Icono = h.icono;
          return (
            <button
              key={h.etiqueta}
              type="button"
              onClick={() => onHerramienta({ mensaje: h.mensaje, plantilla: h.plantilla, atender: h.atender, foto: h.foto })}
              className={cn("flex items-center gap-2.5 rounded-2xl bg-gradient-to-br p-3 text-left shadow-sm ring-1 transition active:scale-[0.98]", c.fondo)}
            >
              <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow", c.icono)} aria-hidden>
                <Icono className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold leading-tight text-slate-800">{h.etiqueta}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
