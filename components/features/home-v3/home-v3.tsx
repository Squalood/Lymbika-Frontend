import TopContact from "@/components/top-contact";
import Faq from "@/components/faq";
import PromoCarousel from "@/components/promosection";
import { getSiteConfig } from "@/lib/strapi/pages";
import { getCirugiasDestacadas } from "@/lib/strapi/cirugias-destacadas";
import { getHospitalesRed } from "@/lib/strapi/home-v3";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import type { HomePageType, HomeSection } from "@/types/single-types/home";
import Portada from "./portada";
import Aliados from "./aliados";
import Necesidades from "./necesidades";
import Cirugias from "./cirugias";
import ComoFunciona from "./como-funciona";
import Hospitales from "./hospitales";
import Centros from "./centros";
import Organizaciones from "./organizaciones";
import Confianza from "./confianza";
import Cierre from "./cierre";
import DatosEstructurados from "./datos-estructurados";
import type { CirugiaRapida } from "./cotizador-rapido";
import { telefonoVisible } from "@/lib/site-config";
import { mensualidadMinima } from "@/lib/financiamiento";
import { SEDES } from "./contenido";

type Seccion<C extends HomeSection["__component"]> = Extract<HomeSection, { __component: C }>;

/** El primer bloque de ese tipo en la zona dinámica de la home; undefined si no está. */
function bloque<C extends HomeSection["__component"]>(home: HomePageType | null, tipo: C) {
  return home?.sections?.find((s): s is Seccion<C> => s?.__component === tipo);
}

/**
 * Home v3: orden fijo en código (pacientes primero, organizaciones después) y contenido de
 * Strapi donde ya existe, con respaldo en `contenido.ts`. Todo se pide en el servidor y en
 * paralelo; cada sección se oculta sola si su dato viene vacío, así que Strapi caído deja una
 * página completa con textos de respaldo en vez de un error.
 *
 * Lo que manda Strapi: título, descripción y buscador (`hero.hero`), satisfacción
 * (`home.text-banner`), encabezado de las etapas, botón y testimonio (`home.turist-section`),
 * textos de cirugías (`home.carousel-services`), título de hospitales (`home.hospital-section`),
 * promociones (`home.promo-carousel`), galería, videos, FAQ y organizaciones
 * (`home.are-doctors-section`). Sin efecto todavía: orden de los bloques, imagen y botón del hero,
 * video de `turist-section`, `home.clinics`, `home.choose-category` y `home.alyus-section`.
 */
export default async function HomeV3({ homePage }: { homePage: HomePageType | null }) {
  const [config, cirugias, hospitales] = await Promise.all([
    getSiteConfig(),
    getCirugiasDestacadas(),
    getHospitalesRed(),
  ]);

  const hero = bloque(homePage, "hero.hero");
  const banner = bloque(homePage, "home.text-banner");
  const turista = bloque(homePage, "home.turist-section");
  const galeria = bloque(homePage, "gallery.gallery");
  const videos = bloque(homePage, "home.videos-section");
  const faq = bloque(homePage, "home.surgery-faq");
  const servicios = bloque(homePage, "home.carousel-services");
  const tituloHospitales = bloque(homePage, "home.hospital-section")?.title;
  const promos = bloque(homePage, "home.promo-carousel");
  const orgs = bloque(homePage, "home.are-doctors-section");

  // «Más del 90% de satisfacción» → «90%». Solo si el texto trae un porcentaje.
  const satisfaccion =
    banner?.item?.map((i) => i?.text?.match(/(\d{2,3}\s?%)/)?.[1]).find(Boolean)?.replace(/\s/g, "") ?? null;

  const centros = Object.values(FARMACIAS);
  const otrasCiudades = centros
    .filter((c) => c.ciudad !== "Ciudad Juárez")
    .map((c) => ({ ciudad: c.ciudadCompleta, hospitales: c.hospitales ?? [] }));
  const totalHospitales = hospitales.length + otrasCiudades.reduce((n, o) => n + o.hospitales.length, 0);

  // Para el cotizador del inicio: las destacadas con precio y URL (mismo orden comercial).
  const cirugiasRapidas: CirugiaRapida[] = cirugias
    .filter((c) => c.minPrice > 0 && c.service.slug && c.service.specialty?.slug)
    .map((c) => {
      const plan = mensualidadMinima(c.minPrice);
      return {
        slug: c.service.slug,
        nombre: c.service.name,
        href: `/specialty/${encodeURIComponent(c.service.specialty!.slug)}/${encodeURIComponent(c.service.slug)}`,
        precio: c.minPrice,
        mensual: plan ? { monto: plan.monthly, meses: plan.meses } : null,
      };
    });

  return (
    <main>
      <DatosEstructurados config={config} descripcion={homePage?.seoDescription} />
      <TopContact />
      <Portada
        cirugias={cirugiasRapidas}
        titulo={hero?.title}
        descripcion={hero?.description}
        buscador={{
          placeholder: hero?.searchPlaceholder,
          boton: hero?.searchButtonText,
          sugerencias: hero?.searchSuggestions,
        }}
        hospitales={totalHospitales}
        centros={centros.length + SEDES.length}
        telefono={telefonoVisible(config.whatsappNumber)}
        satisfaccion={satisfaccion ? `+${satisfaccion}` : null}
      />
      <Necesidades whatsapp={config.whatsappNumber} />
      <Aliados />
      <PromoCarousel promos={promos?.promos ?? []} aspectRatio={promos?.aspectRatio} />
      <Cirugias
        cirugias={cirugias}
        textos={{
          titulo: servicios?.title,
          subtitulo: servicios?.subTitle,
          descripcion: servicios?.description,
          desde: servicios?.priceLabel,
        }}
      />
      <ComoFunciona
        proceso={{
          etiqueta: turista?.label,
          titulo: turista?.title,
          descripcion: turista?.description,
          botonTexto: turista?.ctaText,
          botonUrl: turista?.ctaHref,
        }}
      />
      <Hospitales titulo={tituloHospitales} juarez={hospitales} otras={otrasCiudades} />
      <Centros
        farmacias={centros}
        sedes={SEDES}
        fotosHospital={Object.fromEntries(hospitales.filter((h) => h.slug && h.foto).map((h) => [h.slug!, h.foto!]))}
      />
      <Confianza
        galeria={galeria ? { titulo: galeria.title, fotos: galeria.images ?? [] } : null}
        videos={videos ? { titulo: videos.title, lista: videos.videos ?? [] } : null}
        testimonio={turista?.testimonial}
      />
      <Organizaciones
        badge={orgs?.badge}
        titulo={orgs?.title}
        descripcion={orgs?.description}
        beneficios={orgs?.perks?.map((p) => p?.text).filter(Boolean)}
      />
      {faq?.faq_group && <Faq faqGroup={faq.faq_group} title={faq.title === "FAQ" ? "Preguntas frecuentes" : faq.title} />}
      <Cierre whatsapp={config.whatsappNumber} />
    </main>
  );
}
