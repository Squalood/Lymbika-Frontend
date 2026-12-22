import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ClipboardList,
  FileText,
  FlaskConical,
  HeartHandshake,
  Loader2,
  Pill,
  Stethoscope,
  Video,
} from "lucide-react";
import { ETAPAS, FONDO_RED } from "./contenido";
import Ola from "./ola";

/**
 * Clínica virtual Lymbika: lo que el paciente hace desde el teléfono (servicios que ya existen:
 * videollamada del modo práctica, receta del consultorio, cotización, seguimiento) y las etapas
 * del caso. Arriba, el agente médico Lymbika (Dr. Parra, 21-dic-2026: «pon más asistente médico o
 * agente médico, estamos creando la nueva medicina»), contado por lo que ya hace de verdad: leer la
 * receta en foto, cotizar, apartar cita y pasar cada decisión a un médico. Sin burbujas de chat.
 */
const TAREAS_AGENTE = [
  { texto: "Leyó tu receta en foto: 3 medicamentos, 2 con precio", hecho: true },
  { texto: "Comparó hospitales y armó tu cotización a 18 meses", hecho: true },
  { texto: "Apartó tu valoración: jueves 10:30", hecho: true },
  { texto: "Tu médico revisa y confirma el plan", hecho: false },
];

const CAPACIDADES_AGENTE = [
  "Entiende tu receta, tu orden de estudios o lo que te dijo el médico",
  "Encuentra especialista, hospital y precio dentro de la red",
  "Da seguimiento a tu caso y te avisa el siguiente paso",
];
const SERVICIOS = [
  { icono: Video, titulo: "Consulta presencial o por videollamada", detalle: "Con médicos de la red, el mismo día cuando se puede." },
  { icono: Pill, titulo: "Receta digital y farmacia", detalle: "Tu receta llega a una farmacia Lymbika a precio de proveedor." },
  { icono: FlaskConical, titulo: "Estudios y resultados", detalle: "Laboratorio e imagen agendados y en tu expediente." },
  { icono: FileText, titulo: "Cotización por escrito", detalle: "Hospital, honorarios y lo que incluye, con pagos a meses." },
  { icono: ClipboardList, titulo: "Expediente y seguimiento", detalle: "Tu caso con folio: siempre sabes en qué paso vas." },
  { icono: HeartHandshake, titulo: "Coordinador humano", detalle: "Una persona responde por tu caso de principio a fin." },
];

type ComoFuncionaProps = {
  /** Encabezado de las etapas y botón: bloque «home.turist-section» de Strapi. Sin título, solo las etapas. */
  proceso?: { etiqueta?: string; titulo?: string; descripcion?: string; botonTexto?: string; botonUrl?: string };
};

export default function ComoFunciona({ proceso }: ComoFuncionaProps) {
  return (
    <section className="relative py-20 text-white sm:py-28" style={FONDO_RED} aria-labelledby="clinica-titulo">
      <Ola lado="arriba" relleno="#f8fafc" />
      <Ola lado="abajo" relleno="#f8fafc" />
      <div className="relative mx-auto max-w-6xl px-5">
        <p className="text-sm font-semibold uppercase tracking-wider text-[#c8f031]">Clínica virtual Lymbika</p>
        <h2 id="clinica-titulo" className="mt-2 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          Tu clínica en el teléfono, con agente médico y médicos reales
        </h2>
        <p className="mt-4 max-w-2xl text-blue-100">
          Inteligencia artificial médica que ordena tu caso, tus estudios y tus precios, y un equipo médico que decide contigo.
        </p>

        {/* Agente médico Lymbika */}
        <div className="mt-10 grid items-center gap-6 rounded-[2rem] border border-white/15 bg-white/[0.07] p-5 backdrop-blur sm:p-8 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-[#c8f031] px-3 py-1 text-xs font-bold uppercase tracking-wider text-navy">
              <BrainCircuit className="h-4 w-4" aria-hidden /> Agente médico Lymbika
            </p>
            <h3 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              La nueva medicina: un agente médico que trabaja en tu caso y un médico que decide.
            </h3>
            <p className="mt-3 text-blue-100">
              Nuestra inteligencia artificial hace el trabajo pesado de día y de noche; el equipo médico revisa y firma
              cada paso.
            </p>
            {/* En celular el tablero de abajo ya cuenta lo mismo. */}
            <ul className="mt-5 hidden space-y-2.5 sm:block">
              {CAPACIDADES_AGENTE.map((c) => (
                <li key={c} className="flex gap-2.5 text-sm text-blue-50">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#c8f031]" aria-hidden /> {c}
                </li>
              ))}
            </ul>
            <Link
              href="/case/start"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-blue-50"
            >
              Poner al agente a trabajar en mi caso <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          {/* Tablero del caso: lo que el agente ya hizo y lo que revisa el médico. */}
          <div className="rounded-3xl bg-white p-5 text-navy shadow-2xl sm:p-6" aria-label="Ejemplo de un caso con el agente médico">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-white">
                  <BrainCircuit className="h-5 w-5" aria-hidden />
                  <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#c8f031] ring-2 ring-white motion-safe:animate-pulse" />
                </span>
                <div className="leading-tight">
                  <p className="font-bold">Agente médico</p>
                  <p className="text-xs text-slate-500">Caso LYM-2412 · colecistectomía</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Trabajando</span>
            </div>
            <ol className="mt-5 space-y-3">
              {TAREAS_AGENTE.map((t) => (
                <li key={t.texto} className="flex items-start gap-3 rounded-2xl bg-slate-50 px-3.5 py-3 text-sm">
                  {t.hecho ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <Loader2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 motion-safe:animate-spin" aria-hidden />
                  )}
                  <span className={t.hecho ? "" : "font-semibold"}>{t.texto}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-primary/30 px-3.5 py-3 text-sm">
              <Stethoscope className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                <b>Siempre con un médico:</b> el agente propone, tu médico decide.
              </span>
            </div>
            <p className="mt-3 text-[11px] text-slate-400">Ejemplo ilustrativo de un caso.</p>
          </div>
        </div>

        <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 lg:grid-cols-3">
          {SERVICIOS.map(({ icono: Icono, titulo, detalle }) => (
            <li key={titulo} className="rounded-3xl border border-white/10 bg-white/[0.05] p-3 max-sm:flex max-sm:items-center max-sm:gap-2.5 sm:p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#c8f031] text-navy sm:h-10 sm:w-10 sm:rounded-2xl">
                <Icono className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="text-sm font-semibold leading-snug sm:mt-4 sm:text-base">{titulo}</h3>
              <p className="mt-1 hidden text-sm text-blue-100/80 sm:block">{detalle}</p>
            </li>
          ))}
        </ul>

        {proceso?.titulo?.trim() && (
          <div className="mt-12 max-w-3xl">
            {proceso.etiqueta && <p className="text-sm font-semibold uppercase tracking-wider text-[#c8f031]">{proceso.etiqueta}</p>}
            <h3 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{proceso.titulo}</h3>
            {proceso.descripcion && <p className="mt-3 text-blue-100">{proceso.descripcion}</p>}
          </div>
        )}
        <ol className="mt-6 grid gap-4 rounded-3xl bg-white p-5 text-navy sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          {ETAPAS.map((etapa, i) => (
            <li key={etapa.titulo} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold">{etapa.titulo}</h3>
                <p className="text-sm text-muted-foreground">{etapa.detalle}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex justify-center">
          <Link
            href={proceso?.botonUrl?.trim() || "/case/start"}
            className="inline-flex items-center gap-2 rounded-full bg-[#c8f031] px-6 py-3.5 font-semibold text-navy hover:brightness-95"
          >
            {proceso?.botonTexto?.replace(/→\s*$/, "").trim() || "Empezar mi caso"} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
