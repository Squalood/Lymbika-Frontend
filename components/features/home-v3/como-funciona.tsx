import Link from "next/link";
import { ArrowRight, ClipboardList, FileText, FlaskConical, HeartHandshake, Pill, Video } from "lucide-react";
import { ETAPAS } from "./contenido";

/**
 * Clínica virtual Lymbika: lo que el paciente hace desde el teléfono (servicios que ya existen:
 * videollamada del modo práctica, receta del consultorio, cotización, seguimiento) y las etapas
 * del caso. Sin burbujas de chat ni «IA» decorativa: la tecnología se cuenta por lo que hace.
 */
const SERVICIOS = [
  { icono: Video, titulo: "Consulta presencial o por videollamada", detalle: "Con médicos de la red, el mismo día cuando se puede." },
  { icono: Pill, titulo: "Receta digital y farmacia", detalle: "Tu receta llega a una farmacia Lymbika a precio de proveedor." },
  { icono: FlaskConical, titulo: "Estudios y resultados", detalle: "Laboratorio e imagen agendados y en tu expediente." },
  { icono: FileText, titulo: "Cotización por escrito", detalle: "Hospital, honorarios y lo que incluye, con pagos a meses." },
  { icono: ClipboardList, titulo: "Expediente y seguimiento", detalle: "Tu caso con folio: siempre sabes en qué paso vas." },
  { icono: HeartHandshake, titulo: "Coordinador humano", detalle: "Una persona responde por tu caso de principio a fin." },
];

export default function ComoFunciona() {
  return (
    <section className="relative overflow-hidden bg-navy py-14 text-white sm:py-20" aria-labelledby="clinica-titulo">
      <div className="absolute -right-40 top-0 h-[30rem] w-[30rem] rounded-full bg-primary/40 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-5">
        <p className="text-sm font-semibold uppercase tracking-wider text-[#c8f031]">Clínica virtual Lymbika</p>
        <h2 id="clinica-titulo" className="mt-2 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
          Tu atención médica, conectada desde el teléfono
        </h2>
        <p className="mt-4 max-w-2xl text-blue-100">
          La plataforma Lymbika ordena tu caso, tus estudios y tus precios; un equipo médico real decide contigo.
        </p>

        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICIOS.map(({ icono: Icono, titulo, detalle }) => (
            <li key={titulo} className="rounded-3xl border border-white/10 bg-white/[0.05] p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#c8f031] text-navy">
                <Icono className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold">{titulo}</h3>
              <p className="mt-1 text-sm text-blue-100/80">{detalle}</p>
            </li>
          ))}
        </ul>

        <ol className="mt-10 grid gap-4 rounded-3xl bg-white p-5 text-navy sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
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
            href="/case/start"
            className="inline-flex items-center gap-2 rounded-full bg-[#c8f031] px-6 py-3.5 font-semibold text-navy hover:brightness-95"
          >
            Empezar mi caso <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
