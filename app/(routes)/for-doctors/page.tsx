import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Check, ClipboardList, Stethoscope } from "lucide-react";
import { getSiteConfig } from "@/lib/strapi/pages";
import { enlaceWhatsapp } from "@/lib/clinic-catalog";
import { FONDO_RED } from "@/components/features/home-v3/contenido";

export const metadata: Metadata = {
  title: "Lymbika para médicos | Red y Practice",
  description: "Compara las opciones para tu práctica. Atención de solicitudes, agenda, seguimiento y coordinación quirúrgica.",
  alternates: { canonical: "/for-doctors" },
};

const planes = [
  { nombre: "Lymbika Red", precio: "Gratis", detalle: "Sin mensualidad", accion: "Solicitar ingreso a la red",
    puntos: ["Perfil profesional sujeto a verificación", "Consultorio digital y documentos", "Solicitudes de estudios y referencias", "Acceso a coordinación quirúrgica por evento"] },
  { nombre: "Lymbika Practice", precio: "$2,990", detalle: "MXN al mes · Precio piloto", accion: "Consultar disponibilidad",
    puntos: ["Todo lo que incluye Red", "Atención administrativa de tus pacientes", "Agenda, confirmaciones y seguimiento", "Coordinación con tu asistente o con nuestro equipo"] },
];

export default async function Page() {
  const sitio = await getSiteConfig();
  const numero = sitio.whatsappNumber?.replace(/\D/g, "");
  return (
    <main className="min-h-screen bg-[#f5f8fd] pb-16 text-navy">
      <div className="mx-auto max-w-6xl px-4 pt-5 md:px-8">
        <section className="grid overflow-hidden rounded-[2rem] text-white md:grid-cols-[1.2fr_1fr]" style={FONDO_RED}>
          <div className="p-7 sm:p-12">
            <p className="text-xs font-bold uppercase tracking-widest text-[#c8f031]">Lymbika para médicos</p>
            <h1 className="my-5 text-4xl font-extrabold leading-[1.08] tracking-tight lg:text-5xl">Tu práctica médica. <br />Todo un equipo detrás.</h1>
            <p className="max-w-md text-lg text-blue-50">Delega la agenda, el seguimiento y la coordinación con hospitales. Atiende en tu consultorio y conserva a tu equipo.</p>
            <a href="#planes" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#c8f031] px-6 font-bold text-navy">Comparar planes <ArrowRight size={18} /></a>
          </div>
          <div className="relative min-h-44"><Image src="/assets/hero-medical.jpg" alt="" fill sizes="(min-width:768px) 480px, 100vw" priority className="object-cover object-top" /></div>
        </section>
        <section aria-label="Cómo te apoyamos" className="grid gap-6 px-2 py-10 md:grid-cols-3">
          {[
            {icono:Stethoscope, titulo:"Medicina general", texto:"Prepara documentos y solicita apoyo para estudios o una referencia."},
            {icono:CalendarCheck, titulo:"Especialidades", texto:"Organiza citas y da continuidad a quienes ya atiendes."},
            {icono:ClipboardList, titulo:"Cirugía", texto:"Define tus honorarios y solicita una cotización de hospital, equipo e insumos."},
          ].map(({icono: Icono, titulo, texto}) => <div className="flex gap-3" key={titulo}><Icono className="size-6 shrink-0 text-primary" /><div><h2 className="font-bold">{titulo}</h2><p className="mt-1 text-sm text-slate-600">{texto}</p></div></div>)}
        </section>
        <section id="planes" className="scroll-mt-24">
          <h2 className="mb-5 text-3xl font-bold tracking-tight">¿Qué quieres delegar?</h2>
          <div className="grid gap-5 md:grid-cols-2">
            {planes.map((p,i) => <article key={p.nombre} className={`flex flex-col rounded-3xl border bg-white p-6 shadow-sm md:p-8 ${i ? "border-primary" : "border-slate-200"}`}>
              <h3 className="text-xl font-bold text-primary">{p.nombre}</h3>
              <p className="mt-4 text-4xl font-extrabold">{p.precio}</p><p className="mt-1 text-sm text-slate-600">{p.detalle}</p>
              <ul className="my-6 grow space-y-3">{p.puntos.map(t => <li key={t} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-teal-700" />{t}</li>)}</ul>
              {numero && <a href={enlaceWhatsapp(numero, "Quiero conocer los requisitos y el alcance de " + p.nombre + " para mi práctica.")} target="_blank" rel="noopener noreferrer"
                className={`flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary px-4 text-center font-bold ${i?"bg-primary text-white":"text-primary"}`}>{p.accion}<ArrowRight size={17} /></a>}
            </article>)}
          </div>
          <p className="mt-5 text-sm text-slate-600">La coordinación de cada cirugía, el espacio físico y los servicios de terceros se cotizan por separado. Antes del alta confirmamos cobertura, horarios y volumen de atención. Solicitar información no genera cobros.</p>
          <p className="mt-5 text-sm">¿Buscas beneficios como paciente? <Link href="/membership" className="font-bold text-primary underline">Ver Lymbika+</Link></p>
        </section>
      </div>
    </main>
  );
}
