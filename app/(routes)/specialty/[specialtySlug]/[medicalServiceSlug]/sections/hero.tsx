import Image from "next/image";
import { MoveRight } from "lucide-react";
import { MedicalServiceType } from "@/types/medical-service";
import { urlPoster, imgUrl } from "@/lib/media";
import { getPackageItems } from "@/lib/package-items";
import { mensualidadMinima } from "@/lib/financiamiento";
import { formatPrice } from "@/lib/format-price";

/**
 * Portada de la landing con la envoltura de la home v3 (Dr. Parra, 22-dic-2026: «reajuste de
 * envoltura, mismo contenido»): foto o video con velo navy de la marca en vez del gris, texto a
 * la izquierda, botón principal lima y sin el indicador «Scroll». Los textos siguen saliendo de
 * Strapi (`landingHero`, `landingTexts`).
 */
/** `conSedes`: la página va por hospital (`tieneSedes`); el botón lleva a esa sección. */
export default function Hero({ service, conSedes = false }: { service: MedicalServiceType; conSedes?: boolean }) {
  const cirugia = conSedes;
  const hero = service.landingHero;
  const t = service.landingTexts;
  // Mensualidad del paquete más barato, igual que «Desde $X/mes» de Financiamiento.
  const precios = (service.service_rates ?? [])
    .filter((r) => getPackageItems(r).length > 0 && r.price > 0)
    .map((r) => r.price);
  const mensual = service.type === "procedure" && precios.length ? mensualidadMinima(Math.min(...precios)) : null;

  return (
    <section className="relative isolate overflow-hidden text-white">
      {hero?.hero_video?.url ? (
        <video
          className="absolute inset-0 -z-10 h-full w-full object-cover object-top"
          src={imgUrl(hero.hero_video.url)}
          poster={urlPoster(imgUrl(hero.hero_video.url))}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        />
      ) : hero?.hero_image?.url ? (
        <Image src={imgUrl(hero.hero_image.url)} alt={service.name} fill sizes="100vw" className="-z-10 object-cover object-top" priority />
      ) : null}
      <div
        className="absolute inset-0 -z-10"
        aria-hidden
        style={{
          background:
            "linear-gradient(180deg, rgba(14,24,64,.30) 0%, rgba(14,24,64,.55) 40%, rgba(14,24,64,.94) 100%), radial-gradient(80% 60% at 100% 0, rgba(31,79,216,.45), transparent 70%)",
          backgroundColor: hero?.hero_video?.url || hero?.hero_image?.url ? undefined : "#0e1840",
        }}
      />

      <div className={`mx-auto flex max-w-6xl flex-col justify-end px-5 pb-12 pt-16 sm:px-8 sm:pb-16 ${cirugia ? "min-h-[400px] sm:min-h-[460px]" : "min-h-[600px] sm:min-h-[680px]"}`}>
        {hero?.eyebrow && (
          <p className="mb-5 inline-flex w-fit items-center gap-2 rounded-full bg-white/12 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-white/90 backdrop-blur">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#c8f031]" aria-hidden />
            {hero.eyebrow}
          </p>
        )}

        <span className="mb-4 block h-1 w-14 rounded-full bg-[#c8f031]" aria-hidden />
        <h1 className="max-w-3xl text-[2.6rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">{service.name}</h1>

        {hero?.subtitle && <p className="mt-4 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">{hero.subtitle}</p>}

        {hero?.price_display && (
          <div className="mt-6 w-fit rounded-2xl bg-white/12 px-5 py-3 backdrop-blur">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/70">{t?.hero_price_label ?? "Todo incluido"}</p>
            <p className="text-3xl font-extrabold tracking-tight">{hero.price_display}</p>
            {mensual && (
              <p className="text-sm font-semibold text-[#c8f031]">
                o {formatPrice(mensual.monthly, 0)} al mes a {mensual.meses} meses
              </p>
            )}
          </div>
        )}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <a
            href="#package"
            className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#c8f031] px-8 text-lg font-bold text-navy transition hover:brightness-95"
          >
            {cirugia ? "Ver opciones de hospital" : t?.hero_primary_button ?? "Ver los paquetes"} <MoveRight className="h-5 w-5" aria-hidden />
          </a>
          <a
            href="#beneficios"
            className="flex min-h-14 items-center justify-center rounded-full border-2 border-white/40 px-8 font-semibold text-white transition hover:bg-white/10"
          >
            {t?.hero_secondary_button ?? "Conocer más"}
          </a>
        </div>

        {hero?.trust_pills && hero.trust_pills.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {hero.trust_pills.map((pill, i) => (
              <li key={i} className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/80">
                {pill.text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
