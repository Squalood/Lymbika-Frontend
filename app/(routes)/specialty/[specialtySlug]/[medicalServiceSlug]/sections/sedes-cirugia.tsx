import Image from "next/image";
import Link from "next/link";
import { Building2, ChevronDown, MoveRight, Stethoscope } from "lucide-react";
import { HOSPITAL_POR_CONFIRMAR } from "@/lib/case/opciones";
import { mensualidadMinima } from "@/lib/financiamiento";
import { formatPrice } from "@/lib/format-price";
import { imgUrl } from "@/lib/media";
import type { MedicalServiceType } from "@/types/medical-service";
import { getSiteConfig } from "@/lib/strapi/pages";
import { whatsappLink } from "@/lib/site-config";
import { sedesDelServicio } from "./sedes";

export default async function SedesCirugia({ service, medico }: { service: MedicalServiceType; medico?: string }) {
  const sedes = sedesDelServicio(service, medico);
  const origen = sedes.find(s => s.conMedico)?.opciones[0]?.tarifa.doctor;
  const contacto = origen ? (await getSiteConfig()).whatsappNumber : null;
  const url = "/case/start?servicio=" + encodeURIComponent(service.slug);
  return (
    <section id="package" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-8 text-navy sm:px-8">
      <div id="hospitales" className="scroll-mt-24">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">{service.name}</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {sedes.some(s => s.nombre) ? "¿En qué hospital?" : "Consulta tus opciones"}
        </h2>
        {origen && <p className="mt-2 text-sm">Primero ves las opciones de <Link href={"/doctor/" + encodeURIComponent(origen.slug)} className="font-bold text-primary underline">{origen.doctorName}</Link>.</p>}
        <p className="mt-2 max-w-2xl text-sm text-slate-600">Los precios son de referencia. El equipo confirma hospital, especialista, disponibilidad y presupuesto antes de programar.</p>
      </div>
      <div className="mt-5 space-y-3">
        {sedes.map((s,i) => (
          <details key={s.nombre ?? "sin-sede"} open={i === 0} className="group overflow-hidden rounded-3xl border bg-white shadow-sm open:border-blue-300">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 hover:bg-blue-50/50 sm:gap-5 [&::-webkit-details-marker]:hidden">
              <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-blue-50 text-primary sm:h-20 sm:w-28">
                {s.foto ? <Image src={imgUrl(s.foto)} alt="" sizes="112px" fill className="object-cover" /> : <Building2 aria-hidden />}
              </span>
              <span className="grid min-w-0 flex-1 gap-1 sm:grid-cols-[1fr_auto] sm:items-center">
                <span className="text-lg font-bold leading-tight">{s.nombre ?? HOSPITAL_POR_CONFIRMAR}</span>
                <span className="text-sm font-semibold text-primary sm:text-base">
                  {s.minimo ? (s.opciones.length > 1 ? "Desde " : "") + formatPrice(s.minimo,0) + " MXN" : "Precio por confirmar"}
                </span>
                {s.conMedico && <span className="text-sm font-semibold text-teal-700">{origen?.doctorName}</span>}
              </span>
              <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden />
            </summary>
            <div className="divide-y border-t px-4 sm:px-6">
              {s.opciones.map(({tarifa: r, incluye, precio}, j) => {
                const doc = r.doctor;
                const plan = precio ? mensualidadMinima(precio) : null;
                return (
                  <article key={r.id ?? j} className="space-y-3 py-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-teal-50 text-teal-700">
                        {doc?.image?.[0]?.url ? <Image alt="" src={imgUrl(doc.image[0].url)} fill sizes="48px" className="object-cover object-top" /> : <Stethoscope size={18} aria-hidden />}
                      </span>
                      <div className="min-w-0 flex-1 text-sm">
                        {doc?.slug ? <Link href={"/doctor/" + encodeURIComponent(doc.slug)} className="font-bold text-primary hover:underline">{doc.doctorName}</Link> : <strong>{doc?.doctorName || "Especialista por confirmar"}</strong>}
                        {r.package_label && <p className="text-slate-600">{r.package_label}</p>}
                      </div>
                      {s.opciones.length > 1 && <strong>{precio ? formatPrice(precio,0) + " MXN" : "Por cotizar"}</strong>}
                    </div>
                    {contacto && doc?.slug && doc.slug === medico && (
                      <a className="inline-block text-sm font-semibold text-primary underline" target="_blank" rel="noopener noreferrer"
                        href={whatsappLink(contacto, "Quisiera consultar opciones con " + doc.doctorName + (s.nombre ? " en " + s.nombre : "") + ".")}>
                        Consultar con este especialista por WhatsApp
                      </a>
                    )}
                    {plan && <p className="text-sm text-teal-800">Financiamiento estimado de {formatPrice(plan.monthly,0)} al mes a {plan.meses} meses</p>}
                    {!!incluye.length && <div><h3 className="text-sm font-bold">Qué incluye</h3><ul className="mt-1 grid list-disc gap-x-6 gap-y-1 pl-5 text-sm text-slate-700 marker:text-teal-600 sm:grid-cols-2">{incluye.map((item,k) => <li key={k}>{item}</li>)}</ul></div>}
                    {r.package_note && <p className="whitespace-pre-line text-sm text-slate-600">{r.package_note}</p>}
                  </article>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                <p className="max-w-md text-sm text-slate-600">{s.nombre ? "Solicita la cotización de esta sede. Indica al equipo si prefieres a un especialista." : "Te ayudamos a confirmar la sede con el especialista."}</p>
                <Link href={url + (s.nombre ? "&hospital=" + encodeURIComponent(s.nombre) : "")} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#c8f031] px-5 font-bold">
                  {s.nombre ? "Cotizar aquí" : "Consultar hospital"} <MoveRight size={18} />
                </Link>
              </div>
            </div>
          </details>
        ))}
      </div>
      <Link href={url} className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">Quiero ayuda para elegir hospital →</Link>
    </section>
  );
}
