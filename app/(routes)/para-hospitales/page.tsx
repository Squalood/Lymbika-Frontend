import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Check, ClipboardList, FileText, MessageCircle, UserRound } from "lucide-react";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { whatsappLink } from "@/lib/site-config";
import { getSiteConfig } from "@/lib/strapi/pages";

/**
 * Página para hospitales (30-dic-2026, Dr. Parra). La idea: Lymbika prepara y acompaña el caso antes
 * de que el paciente llegue; no vende contactos. Sin precios, comisiones, logos ni cifras: lo que se
 * agregue aquí tiene que estar confirmado con dirección.
 */
const TITULO = "Lymbika para hospitales | El caso llega preparado";
const DESCRIPCION = "Lymbika prepara el caso con el cirujano, reúne lo que tu hospital pide y acompaña al paciente antes de su ingreso.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: "/para-hospitales" },
  openGraph: { title: TITULO, description: DESCRIPCION, url: "/para-hospitales", type: "website" },
};

const RECIBES = [
  { icono: UserRound, titulo: "Un paciente con cirujano", texto: "El caso ya tiene un médico responsable y un procedimiento propuesto." },
  { icono: ClipboardList, titulo: "Lo que necesitas para cotizar", texto: "Procedimiento, tiempo de quirófano, días de estancia, equipo e insumos que pide el cirujano." },
  { icono: FileText, titulo: "Los documentos juntos", texto: "Estudios y formatos del caso, según los requisitos de tu hospital." },
  { icono: CalendarCheck, titulo: "Seguimiento hasta el ingreso", texto: "Nuestro equipo da seguimiento a pendientes, fecha e indicaciones con el paciente." },
];

const PASOS = [
  { titulo: "El cirujano arma el caso", texto: "Indica la cirugía y lo que necesita del hospital." },
  { titulo: "Te pedimos cotización", texto: "Recibes la solicitud completa. Tu hospital define su precio y su disponibilidad." },
  { titulo: "El paciente decide", texto: "Le explicamos sus opciones y reunimos estudios y documentos." },
  { titulo: "Llega preparado", texto: "Confirmamos fecha y pendientes contigo antes de su ingreso." },
];

const SUBSITIO = ["Tus instalaciones, ubicación y servicios", "Las cirugías que se realizan ahí", "Los médicos de la red que operan contigo", "Un solo lugar para pedir informes"];

const BOTON = "flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-center font-semibold";
const H2 = "text-2xl font-bold tracking-tight sm:text-4xl";

export default async function Page() {
  const { whatsappNumber } = await getSiteConfig();
  const hablar = whatsappLink(whatsappNumber, "Hola, vengo de lymbika.com (hospitales). Represento a un hospital y quiero hablar con ustedes.");

  return (
    <main className="bg-slate-50 pb-24 text-navy sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-5">
        <section className="rounded-[2rem] p-6 text-white sm:p-12" style={FONDO_RED}>
          <p className="text-sm font-semibold text-[#c8f031]">Lymbika para hospitales</p>
          <h1 className="mt-3 max-w-3xl text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">El caso llega preparado a tu hospital.</h1>
          <p className="mt-4 max-w-xl text-blue-50 sm:text-lg">
            No vendemos contactos. Preparamos cada cirugía con el médico y acompañamos al paciente antes de que cruce tu puerta.
          </p>
          <a href={hablar} target="_blank" rel="noopener noreferrer" className={`mt-6 w-full bg-[#c8f031] text-navy sm:w-fit ${BOTON}`}>
            <MessageCircle className="h-5 w-5" aria-hidden /> Hablar con Lymbika
          </a>
        </section>

        <section className="py-10 sm:py-14" aria-labelledby="recibes-titulo">
          <h2 id="recibes-titulo" className={H2}>Qué recibe tu hospital</h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2">
            {RECIBES.map(({ icono: Icono, titulo, texto }) => (
              <li className="flex gap-3" key={titulo}>
                <Icono className="h-6 w-6 shrink-0 text-primary" aria-hidden />
                <div>
                  <h3 className="font-bold">{titulo}</h3>
                  <p className="mt-1 text-sm text-slate-700">{texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="pasos-titulo">
          <h2 id="pasos-titulo" className={H2}>Cómo funciona</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PASOS.map((p, i) => (
              <li key={p.titulo} className="flex gap-4 rounded-3xl border border-slate-200 bg-white p-5 lg:flex-col">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#c8f031] font-bold" aria-hidden>{i + 1}</span>
                <div>
                  <h3 className="font-bold">{p.titulo}</h3>
                  <p className="mt-1 text-sm text-slate-700">{p.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-10 grid items-center gap-8 rounded-[2rem] border border-slate-200 bg-white p-6 sm:mt-16 sm:p-10 md:grid-cols-2" aria-labelledby="subsitio-titulo">
          <div>
            <h2 id="subsitio-titulo" className={H2}>Tu propio espacio en Lymbika</h2>
            <p className="mt-3 text-slate-700">Una página de tu hospital dentro de lymbika.com. Tú revisas la información antes de que se publique.</p>
            <ul className="mt-5 space-y-3">
              {SUBSITIO.map((t) => (
                <li key={t} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>
          {/* Dibujo de ejemplo, sin nombre ni logo de ningún hospital. */}
          <figure>
            <div aria-hidden className="overflow-hidden rounded-3xl border border-slate-200 shadow-sm">
              <p className="bg-slate-100 px-4 py-2 text-xs text-slate-600">lymbika.com/tu-hospital</p>
              <div className="p-5 text-white" style={FONDO_RED}>
                <p className="text-xl font-extrabold">Tu hospital</p>
                <p className="mt-1 text-sm text-blue-50">Ubicación · Instalaciones · Servicios</p>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-white p-4 text-sm font-semibold">
                {["Cirugías", "Médicos", "Cómo llegar", "Pedir informes"].map((t) => (
                  <span key={t} className="rounded-2xl bg-slate-100 px-3 py-4">{t}</span>
                ))}
              </div>
            </div>
            <figcaption className="mt-3 text-center text-sm text-slate-600">Ejemplo de cómo se organiza</figcaption>
          </figure>
        </section>

        <section className="mt-10 text-center sm:mt-16" aria-labelledby="hablemos-titulo">
          <h2 id="hablemos-titulo" className={H2}>Hablemos de tu hospital</h2>
          <p className="mx-auto mt-2 max-w-xl text-slate-700">Cuéntanos qué cirugías realizas y qué necesitas recibir de cada caso.</p>
          <a href={hablar} target="_blank" rel="noopener noreferrer" className={`mx-auto mt-5 w-full bg-primary text-white sm:w-fit ${BOTON}`}>
            <MessageCircle className="h-5 w-5" aria-hidden /> Hablar con Lymbika
          </a>
          <Link href="/for-doctors" className="mt-3 inline-flex min-h-12 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Soy médico <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </section>
      </div>
    </main>
  );
}
