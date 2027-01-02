import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, EyeOff, HeartPulse, MessageCircle, Pill, Stethoscope, Syringe } from "lucide-react";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { whatsappLink } from "@/lib/site-config";
import { getSiteConfig } from "@/lib/strapi/pages";

/**
 * Página para empresas (1-ene-2027, Dr. Parra), dirigida a Recursos Humanos. Complementa al IMSS y al
 * seguro. Sin precios, logos, cifras ni promesas de bajar ausentismo hasta que dirección las confirme.
 */
const TITULO = "Lymbika para empresas | Salud para tu gente";
const DESCRIPCION = "Un solo lugar para que tu gente resuelva consulta, farmacia, estudios, especialistas y cirugía, con seguimiento de un equipo de salud.";

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: "/para-empresas" },
  openGraph: { title: TITULO, description: DESCRIPCION, url: "/para-empresas", type: "website" },
};

const INCLUYE = [
  { icono: Stethoscope, titulo: "Consulta y especialistas", texto: "Tu gente nos escribe, la orientamos y agendamos con el médico que necesita." },
  { icono: Pill, titulo: "Farmacia y estudios", texto: "Ayudamos a surtir recetas y a cotizar laboratorio e imagen." },
  { icono: HeartPulse, titulo: "Cirugía coordinada", texto: "Preparamos el caso, cotizamos hospital y damos seguimiento de principio a fin." },
  { icono: ClipboardCheck, titulo: "Trámites del seguro", texto: "Orientamos a tu gente con los documentos que pide su aseguradora." },
  { icono: Syringe, titulo: "Campañas de salud", texto: "Organizamos contigo actividades de prevención en tu empresa." },
  { icono: EyeOff, titulo: "Privacidad", texto: "La empresa no ve diagnósticos ni expedientes. La información médica es de cada persona." },
];

const PASOS = [
  { titulo: "Conocemos tu empresa", texto: "Cuántas personas son, qué turnos tienen y qué servicio médico ya reciben." },
  { titulo: "Definimos el programa", texto: "Qué incluye, cómo se pide y quién es tu contacto en Lymbika." },
  { titulo: "Tu gente empieza a usarlo", texto: "Un solo WhatsApp para pedir ayuda. Nosotros coordinamos lo demás." },
  { titulo: "Revisamos juntos", texto: "Piloto de 90 días, con un resumen general del uso y sin datos personales." },
];

const BOTON = "flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-center font-semibold";
const H2 = "text-2xl font-bold tracking-tight sm:text-4xl";

export default async function Page() {
  const { whatsappNumber } = await getSiteConfig();
  const hablar = whatsappLink(whatsappNumber, "Hola, vengo de lymbika.com (empresas). Quiero información para mi empresa.");

  return (
    <main className="bg-slate-50 pb-24 text-navy sm:pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-5">
        <section className="rounded-[2rem] p-6 text-white sm:p-12" style={FONDO_RED}>
          <p className="text-sm font-semibold text-[#c8f031]">Lymbika para empresas</p>
          <h1 className="mt-3 max-w-3xl text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            Cuidamos a tu gente. <br />
            Protegemos tu operación.
          </h1>
          <p className="mt-4 max-w-xl text-blue-50 sm:text-lg">
            Un solo lugar para resolver consulta, farmacia, estudios, especialistas y cirugía. Complementa al IMSS y a tu seguro; no los reemplaza.
          </p>
          <a href={hablar} target="_blank" rel="noopener noreferrer" className={`mt-6 w-full bg-[#c8f031] text-navy sm:w-fit ${BOTON}`}>
            <MessageCircle className="h-5 w-5" aria-hidden /> Hablar con Lymbika
          </a>
        </section>

        <section className="py-10 sm:py-14" aria-labelledby="incluye-titulo">
          <h2 id="incluye-titulo" className={H2}>Qué recibe tu gente</h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {INCLUYE.map(({ icono: Icono, titulo, texto }) => (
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
          <h2 id="pasos-titulo" className={H2}>Cómo empezamos</h2>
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

        <section className="mt-10 text-center sm:mt-16" aria-labelledby="hablemos-titulo">
          <h2 id="hablemos-titulo" className={H2}>Hablemos de tu empresa</h2>
          <p className="mx-auto mt-2 max-w-xl text-slate-700">Los servicios y su costo se definen en el convenio de cada empresa.</p>
          <a href={hablar} target="_blank" rel="noopener noreferrer" className={`mx-auto mt-5 w-full bg-primary text-white sm:w-fit ${BOTON}`}>
            <MessageCircle className="h-5 w-5" aria-hidden /> Hablar con Lymbika
          </a>
          <Link href="/#organizaciones" className="mt-3 inline-flex min-h-12 items-center text-sm font-semibold text-primary hover:underline">Prefiero dejar mis datos</Link>
        </section>
      </div>
    </main>
  );
}
