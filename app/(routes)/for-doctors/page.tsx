import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Check, ClipboardList, MessageCircle, Stethoscope } from "lucide-react";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { whatsappLink } from "@/lib/site-config";
import { getSiteConfig } from "@/lib/strapi/pages";

/**
 * Página para médicos (precios autorizados por el Dr. Parra, 30-dic-2026). Los textos y precios
 * viven aquí: ya no lee la página «doctores» de Strapi, que se conserva allá sin uso.
 * No prometer resultados, número de pacientes ni ingresos.
 */
const TITULO = "Lymbika para médicos | Red gratis y Practice";
const DESCRIPCION =
  "Lymbika Red es gratis. Lymbika Practice suma agenda, confirmaciones y seguimiento de tus pacientes por $3,499 MXN al mes.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: "/for-doctors" },
  openGraph: { title: TITULO, description: DESCRIPCION, url: "/for-doctors", type: "website" },
};

const APOYO = [
  { icono: Stethoscope, titulo: "Medicina general", texto: "Prepara documentos y solicita apoyo para estudios o una referencia." },
  { icono: CalendarCheck, titulo: "Especialidades", texto: "Organiza citas y da continuidad a quienes ya atiendes." },
  { icono: ClipboardList, titulo: "Cirugía", texto: "Define tus honorarios y solicita una cotización de hospital, equipo e insumos." },
];

const RED = [
  "Perfil profesional sujeto a verificación",
  "Consultorio digital y documentos",
  "Solicitudes de estudios y referencias",
  "Acceso a coordinación quirúrgica por evento",
];

const PRACTICE = [
  "Contestamos a tus pacientes por WhatsApp",
  "Agendamos y confirmamos sus citas",
  "Damos seguimiento a estudios y tratamiento",
  "Cotizamos cirugía, hospital y laboratorio",
  "Trabajamos con tu asistente, si ya tienes",
  "Ves todo en tu panel, más lo que incluye Red",
];

const PASOS = [
  { titulo: "Llenas tus datos", texto: "Tu especialidad, dónde y cuándo atiendes, tu foto y tu cédula." },
  { titulo: "Verificamos tu cédula", texto: "Nuestro equipo revisa tus documentos. Nada se publica sin que lo veas." },
  { titulo: "Te activamos", texto: "Entras a tu Inicio con tu cuenta y empiezas a usarlo." },
];

/** Capturas del Inicio real (`dashboard/asistente/medico/inicio-medico.tsx`) con pacientes inventados. */
const PANTALLAS = [
  { src: "/images/medicos/inicio-general.webp", titulo: "Consulta", alt: "Inicio de un médico general: su próxima cita, la caja para escribir o dictar y los accesos a consulta, referencias, estudios y farmacia." },
  { src: "/images/medicos/inicio-cirujano.webp", titulo: "Cirugía", alt: "Inicio de un cirujano: su próxima cirugía, lo que espera su decisión y qué falta en cada caso." },
];

const BOTON = "flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-center font-semibold";
const H2 = "text-2xl font-bold tracking-tight sm:text-4xl";

function Puntos({ lista }: { lista: string[] }) {
  return (
    <ul className="my-6 grow space-y-3">
      {lista.map((t) => (
        <li key={t} className="flex gap-2">
          <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden /> {t}
        </li>
      ))}
    </ul>
  );
}

export default async function Page() {
  const { whatsappNumber } = await getSiteConfig();
  const whatsapp = (texto: string) => whatsappLink(whatsappNumber, `Hola, vengo de lymbika.com (médicos). ${texto}`);

  return (
    <main className="bg-slate-50 pb-24 text-navy sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-5">
        <section className="grid overflow-hidden rounded-[2rem] text-white md:grid-cols-[1.2fr_1fr]" style={FONDO_RED}>
          <div className="p-6 sm:p-12">
            <p className="text-sm font-semibold text-[#c8f031]">Lymbika para médicos</p>
            <h1 className="mt-3 text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              Tu práctica médica. <br />
              Todo un equipo detrás.
            </h1>
            <p className="mt-4 max-w-md text-blue-50 sm:text-lg">
              Delega la agenda, el seguimiento y la coordinación con hospitales. Atiende en tu consultorio y conserva a tu equipo.
            </p>
            <a href="#planes" className={`mt-6 w-fit bg-[#c8f031] text-navy ${BOTON}`}>
              Comparar planes <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </div>
          <div className="relative min-h-44">
            <Image src="/images/medicos/portada.webp" alt="" fill unoptimized priority className="object-cover object-top" />
          </div>
        </section>

        <section aria-label="Cómo te apoyamos" className="grid gap-6 px-1 py-9 md:grid-cols-3 sm:py-12">
          {APOYO.map(({ icono: Icono, titulo, texto }) => (
            <div className="flex gap-3" key={titulo}>
              <Icono className="h-6 w-6 shrink-0 text-primary" aria-hidden />
              <div>
                <h2 className="font-bold">{titulo}</h2>
                <p className="mt-1 text-sm text-slate-700">{texto}</p>
              </div>
            </div>
          ))}
        </section>

        <section id="planes" className="scroll-mt-24" aria-labelledby="planes-titulo">
          <h2 id="planes-titulo" className={H2}>¿Qué quieres delegar?</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <article className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h3 className="text-xl font-bold text-primary">Lymbika Red</h3>
              <p className="mt-4 text-4xl font-extrabold tracking-tight">Gratis</p>
              <p className="mt-1 text-sm text-slate-600">Sin mensualidad</p>
              <Puntos lista={RED} />
              <Link href="/medicos/alta" className={`bg-primary text-white ${BOTON}`}>
                Quiero entrar <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </article>
            <article className="flex flex-col rounded-3xl border border-primary bg-white p-6 shadow-sm sm:p-8">
              <h3 className="text-xl font-bold text-primary">Lymbika Practice</h3>
              <p className="mt-4 text-4xl font-extrabold tracking-tight">$3,499</p>
              <p className="mt-1 text-sm text-slate-600">MXN al mes</p>
              <p className="mt-4 text-lg font-bold">Tu equipo de asistencia</p>
              <p className="mt-1 text-sm text-slate-700">Personas de Lymbika que atienden lo administrativo mientras tú das consulta.</p>
              <Puntos lista={PRACTICE} />
              <p className="mb-5 rounded-2xl bg-slate-50 p-4 text-sm"><b>Con consultorio: $5,999 MXN al mes.</b> Todo lo anterior y un espacio para consultar, sujeto a disponibilidad.</p>
              <a
                href={whatsapp("Quiero conocer los requisitos y el alcance de Lymbika Practice para mi práctica.")}
                target="_blank"
                rel="noopener noreferrer"
                className={`border border-primary/30 bg-white text-primary ${BOTON}`}
              >
                <MessageCircle className="h-5 w-5" aria-hidden /> Preguntar por WhatsApp
              </a>
            </article>
          </div>
          <p className="mt-5 text-sm text-slate-700">
            La coordinación de cada cirugía y los servicios de terceros se cotizan por separado. Antes del alta confirmamos cobertura, horarios y volumen de atención. Solicitar información no genera cobros.
          </p>
        </section>

        <section className="py-10 sm:py-16" aria-labelledby="pasos-titulo">
          <h2 id="pasos-titulo" className={H2}>Cómo entras</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {PASOS.map((p, i) => (
              <li key={p.titulo} className="flex gap-4 rounded-3xl border border-slate-200 bg-white p-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c8f031] font-bold" aria-hidden>{i + 1}</span>
                <div>
                  <h3 className="font-bold">{p.titulo}</h3>
                  <p className="mt-1 text-sm text-slate-700">{p.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="inicio-titulo">
          <h2 id="inicio-titulo" className={H2}>Así se ve tu Inicio</h2>
          <p className="mt-2 text-sm text-slate-700 sm:text-base">Pantallas reales de Lymbika en el celular, con pacientes de ejemplo.</p>
          <div className="mt-5 grid gap-8 sm:mx-auto sm:max-w-3xl sm:grid-cols-2">
            {PANTALLAS.map((p) => (
              <figure key={p.src} className="mx-auto w-full max-w-[22rem]">
                <Image src={p.src} alt={p.alt} width={780} height={1500} unoptimized className="h-auto w-full rounded-[1.75rem] border border-slate-200 bg-white shadow-sm" />
                <figcaption className="mt-3 text-center text-sm font-semibold">{p.titulo}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <div className="mt-10 space-y-3 border-t border-slate-200 pt-6 text-sm">
          <p>
            ¿Representas a un hospital o una clínica?{" "}
            <Link href="/para-hospitales" className="font-bold text-primary underline">Lymbika para hospitales</Link>
          </p>
          <p>
            ¿Buscas beneficios como paciente?{" "}
            <Link href="/membership" className="font-bold text-primary underline">Ver Lymbika+</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
