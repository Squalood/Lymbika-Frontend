import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CreditCard } from "lucide-react";
import { formatPrice } from "@/lib/format-price";
import { MAX_MESES, mensualidadMinima } from "@/lib/financiamiento";
import type { FeaturedSurgeryType } from "@/lib/featured-surgeries";
import { CARRUSEL_CELULAR } from "./contenido";

const MAXIMO = 6;

/**
 * Cirugías con precio desde, en el servidor (antes un carrusel de cliente que pedía 500
 * tarifas y Google no veía). Son las destacadas de siempre (`destacado` en Strapi), las mismas
 * que usan R+C y Farmacia Lymbika: no se re-curan desde aquí.
 */
type CirugiasProps = {
  cirugias: FeaturedSurgeryType[];
  /** Textos del bloque «home.carousel-services» de Strapi. */
  textos?: { titulo?: string; subtitulo?: string; descripcion?: string; desde?: string };
};

export default function Cirugias({ cirugias, textos }: CirugiasProps) {
  const lista = cirugias.filter((c) => c.minPrice > 0 && c.service.specialty?.slug).slice(0, MAXIMO);
  const ejemplo = lista.map((c) => mensualidadMinima(c.minPrice)).find(Boolean);

  return (
    <section id="cirugias" className="scroll-mt-24 bg-slate-50 py-14 sm:py-20" aria-labelledby="cirugias-titulo">
      <div className="mx-auto max-w-6xl px-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">{textos?.subtitulo?.trim().replace(/:$/, "") || "Cirugías con precio"}</p>
            <h2 id="cirugias-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
              {textos?.titulo?.trim() || "Conoce el costo antes de decidir"}
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              {textos?.descripcion?.trim() ||
                "Paquetes con hospital, honorarios y seguimiento. Un coordinador te confirma el precio final por escrito."}
            </p>
          </div>
          <Link href="/specialty" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
            Ver todas las especialidades <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {lista.length > 0 ? (
          <ul className={`mt-8 ${CARRUSEL_CELULAR} sm:grid-cols-2 lg:grid-cols-3`}>
            {lista.map(({ service, minPrice }) => {
              const plan = mensualidadMinima(minPrice);
              const href = `/specialty/${encodeURIComponent(service.specialty!.slug)}/${encodeURIComponent(service.slug)}`;
              return (
                <li key={service.slug} className="group flex w-[80%] shrink-0 snap-start flex-col overflow-hidden sm:h-full sm:w-auto rounded-3xl border bg-white transition hover:-translate-y-0.5 hover:shadow-xl">
                  <Link href={href} className="flex flex-1 flex-col">
                    <div className="relative aspect-[16/9] bg-navy/5">
                      {service.image?.url ? (
                        <Image
                          src={service.image.url}
                          alt={service.name}
                          fill
                          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 80vw"
                          className="object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-navy to-primary text-lg font-semibold text-white">
                          {service.name}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-semibold text-navy">{service.name}</h3>
                      <p className="mt-3 text-sm text-muted-foreground">{textos?.desde?.trim() || "Desde"}</p>
                      <p className="text-2xl font-bold text-navy">{formatPrice(minPrice, 0)}</p>
                      {plan && (
                        <p className="text-sm text-primary">o {formatPrice(plan.monthly, 0)} al mes a {plan.meses} meses</p>
                      )}
                    </div>
                  </Link>
                  {/* Dos acciones: ver el paquete (landing) o pedir la cotización directo. */}
                  <div className="grid grid-cols-2 gap-2 px-5 pb-5">
                    <Link
                      href={href}
                      className="flex items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-semibold text-navy hover:border-primary hover:text-primary"
                    >
                      Ver paquete
                    </Link>
                    <Link
                      href={`/case/start?servicio=${encodeURIComponent(service.slug)}`}
                      className="flex items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:brightness-110"
                    >
                      Cotizar <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-8 rounded-3xl border bg-white p-8 text-center">
            <p className="text-navy">Cuéntanos qué cirugía te indicaron y te mandamos opciones con precio.</p>
            <Link href="/case/start" className="mt-4 inline-flex rounded-full bg-navy px-5 py-3 font-semibold text-white">
              Cotizar mi cirugía
            </Link>
          </div>
        )}

        <div
          id="financiamiento"
          className="mt-8 flex scroll-mt-24 flex-col gap-4 rounded-3xl bg-navy p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8"
        >
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#c8f031] text-navy">
              <CreditCard className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <h3 className="text-xl font-bold">Financia tu cirugía hasta {MAX_MESES} meses</h3>
              <p className="mt-1 text-sm text-blue-100">
                Con tarjeta de crédito participante.
                {ejemplo ? ` Pagos desde ${formatPrice(ejemplo.monthly, 0)} al mes.` : ""} Todos los plazos llevan sobretasa
                del banco; te la decimos antes de pagar.
              </p>
            </div>
          </div>
          <Link
            href="/case/start"
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#c8f031] px-5 py-3 font-semibold text-navy hover:brightness-95"
          >
            Cotizar a meses
          </Link>
        </div>
      </div>
    </section>
  );
}
