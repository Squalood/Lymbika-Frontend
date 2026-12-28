import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CreditCard, ShieldCheck } from "lucide-react";
import { nombreSencillo } from "@/lib/case/buscar-procedimiento";
import type { FeaturedSurgeryType } from "@/lib/featured-surgeries";
import { MAX_MESES, mensualidadMinima } from "@/lib/financiamiento";
import { formatPrice } from "@/lib/format-price";
import { rutaCotizar } from "@/lib/hospitales-red";
import type { CirugiaRapida } from "./buscador-cirugia";

const MAXIMO = 6;
/** En celular van las primeras; las demás siguen en el HTML y en «Ver todas». */
const EN_CELULAR = 4;

/**
 * Cirugías con precio desde, en el servidor. Son las destacadas de siempre (`destacado` y
 * `comercialidad` en Strapi). Renglones y no tarjetas con carrusel: en celular se leen de
 * corrido con su precio. Dos caminos: qué incluye (landing) o comparar hospitales.
 */
export default function Cirugias({ cirugias, sedes }: { cirugias: FeaturedSurgeryType[]; sedes: CirugiaRapida[] }) {
  const lista = cirugias.filter((c) => c.minPrice > 0 && c.service.specialty?.slug).slice(0, MAXIMO);
  const conSedes = new Map(sedes.map((c) => [c.slug, c.sedes]));

  return (
    <section id="cirugias" className="scroll-mt-4 bg-white py-9 sm:py-20" aria-labelledby="cirugias-titulo">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex items-end justify-between gap-4">
          <h2 id="cirugias-titulo" className="text-3xl font-bold tracking-tight text-navy sm:text-4xl">Conoce el precio antes de decidir</h2>
          <Link href="/specialty" className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline sm:text-base">
            Ver todas <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <p className="mt-1 text-sm text-slate-600">Precios de referencia en Ciudad Juárez.</p>

        {lista.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100 sm:mt-6 sm:grid sm:grid-cols-2 sm:gap-4 sm:divide-y-0 lg:grid-cols-3">
            {lista.map(({ service, minPrice }, i) => {
              const plan = mensualidadMinima(minPrice);
              const nombre = nombreSencillo({ slug: service.slug, nombre: service.name });
              const n = conSedes.get(service.slug) ?? 0;
              return (
                <li key={service.slug} className={`${i < EN_CELULAR ? "flex" : "hidden sm:flex"} gap-3 py-2.5 sm:rounded-3xl sm:border sm:p-4`}>
                  <div className="relative h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden rounded-2xl bg-primary/10 sm:h-20 sm:w-20">
                    {service.image?.url && <Image src={service.image.url} alt="" fill sizes="96px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold leading-tight text-navy">{nombre}</h3>
                    <p className="mt-0.5 text-lg font-bold leading-tight text-navy">
                      <span className="text-xs font-normal text-slate-600">desde </span>{formatPrice(minPrice, 0)}
                      {plan && <span className="block text-xs font-medium text-primary">{formatPrice(plan.monthly, 0)} al mes a {plan.meses} meses</span>}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-[13px] font-semibold text-primary">
                      <Link href={`/specialty/${encodeURIComponent(service.specialty!.slug)}/${encodeURIComponent(service.slug)}`} aria-label={`Qué incluye: ${service.name}`} className="flex min-h-11 items-center hover:underline">Qué incluye</Link>
                      <Link href={rutaCotizar({ servicio: service.slug })} aria-label={`${n > 1 ? "Comparar hospitales" : "Cotizar"}: ${service.name}`} className="flex min-h-11 items-center hover:underline">
                        {n > 1 ? `Comparar ${n} hospitales` : "Cotizar"}
                      </Link>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div id="financiamiento" className="mt-4 grid scroll-mt-8 gap-3 sm:mt-6 sm:grid-cols-2 sm:gap-4">
          <Link href={rutaCotizar({ pago: "meses" })} className="group flex items-center gap-3 rounded-3xl bg-navy p-4 text-white sm:p-6">
            <CreditCard className="h-7 w-7 shrink-0 text-[#c8f031]" aria-hidden />
            <span className="flex-1">
              <span className="block font-bold sm:text-lg">Págala hasta en {MAX_MESES} meses</span>
              <span className="block text-sm text-blue-100">Con tarjeta de crédito participante. Lleva sobretasa del banco; ves el total antes de pagar.</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-[#c8f031] transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <Link href={rutaCotizar({ pago: "seguro" })} className="group flex items-center gap-3 rounded-3xl border border-primary/20 bg-primary/5 p-4 text-navy sm:p-6">
            <ShieldCheck className="h-7 w-7 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">
              <span className="block font-bold sm:text-lg">Usa tu seguro de gastos médicos</span>
              <span className="block text-sm text-slate-700">Un coordinador revisa contigo los requisitos.</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0 text-primary transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
