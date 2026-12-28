import TopContact from "@/components/top-contact";
import Faq from "@/components/faq";
import { getSiteConfig } from "@/lib/strapi/pages";
import { getCirugiasDestacadas } from "@/lib/strapi/cirugias-destacadas";
import { HOSPITAL_POR_CONFIRMAR } from "@/lib/case/opciones";
import { getDirectorioHospitales } from "@/lib/hospitales-directorio";
import { unidadDigital } from "@/lib/hospitales-red";
import { getEspecialistasRed } from "@/lib/strapi/catalogo-cirugias";
import { getProcedimientosCaso } from "@/lib/strapi/opciones-caso";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import type { HomePageType, HomeSection } from "@/types/single-types/home";
import Portada from "./portada";
import Hospitales from "./hospitales";
import Cirugias from "./cirugias";
import AsistenteSalud from "./asistente-salud";
import Especialistas from "./especialistas";
import Centros from "./centros";
import Organizaciones from "./organizaciones";
import Cierre from "./cierre";
import DatosEstructurados from "./datos-estructurados";
import type { CirugiaRapida } from "./buscador-cirugia";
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
 * Lo que sí sigue mandando Strapi: imagen y buscador del hero (`hero.hero`), satisfacción
 * (`home.text-banner`), testimonio (`home.turist-section`), galería, videos, FAQ y el bloque
 * de organizaciones (`home.are-doctors-section`).
 */
export default async function HomeV3({ homePage }: { homePage: HomePageType | null }) {
  const [config, cirugias, hospitales, procedimientos, doctores] = await Promise.all([
    getSiteConfig(),
    getCirugiasDestacadas(),
    getDirectorioHospitales(),
    getProcedimientosCaso(),
    getEspecialistasRed(),
  ]);

  const hero = bloque(homePage, "hero.hero");
  const banner = bloque(homePage, "home.text-banner");
  const turista = bloque(homePage, "home.turist-section");
  const galeria = bloque(homePage, "gallery.gallery");
  const videos = bloque(homePage, "home.videos-section");
  const faq = bloque(homePage, "home.surgery-faq");
  const orgs = bloque(homePage, "home.are-doctors-section");

  // «Más del 90% de satisfacción» → «90%». Solo si el texto trae un porcentaje.
  const satisfaccion =
    banner?.item?.map((i) => i?.text?.match(/(\d{2,3}\s?%)/)?.[1]).find(Boolean)?.replace(/\s/g, "") ?? null;

  const centros = Object.values(FARMACIAS);
  // Star Médica y UME van como hospitales; aquí solo lo que no es una sede dentro de hospital.
  const otrosCentros = SEDES.filter((sede) => !unidadDigital({ slug: sede.clave }));

  // El buscador usa el mismo catálogo que /case/start; la página propia solo la tienen las destacadas.
  const paginas = new Map(cirugias.filter((c) => c.service.specialty?.slug).map((c) => [c.service.slug, `/specialty/${encodeURIComponent(c.service.specialty!.slug)}/${encodeURIComponent(c.service.slug)}`]));
  const cirugiasRapidas = procedimientos.map((p): CirugiaRapida => {
    const conPrecio = p.opciones.filter((o) => o.precio);
    const precio = conPrecio.length ? Math.min(...conPrecio.map((o) => o.precio!)) : null;
    const plan = precio ? mensualidadMinima(precio) : null;
    return {
      slug: p.slug,
      nombre: p.nombre,
      especialidad: p.especialidad,
      popular: p.popular,
      precio,
      sedes: conPrecio.filter((o) => o.lugar !== HOSPITAL_POR_CONFIRMAR).length,
      mensual: plan ? { monto: plan.monthly, meses: plan.meses } : null,
      href: paginas.get(p.slug) ?? null,
    };
  });
  // Una destacada que no esté en el catálogo del cotizador también se puede buscar.
  const enCatalogo = new Set(cirugiasRapidas.map((c) => c.slug));
  for (const { service, minPrice } of cirugias) {
    if (!service.slug || enCatalogo.has(service.slug)) continue;
    const plan = minPrice > 0 ? mensualidadMinima(minPrice) : null;
    cirugiasRapidas.push({
      slug: service.slug,
      nombre: service.name,
      especialidad: null,
      popular: false,
      precio: minPrice > 0 ? minPrice : null,
      sedes: 0,
      mensual: plan ? { monto: plan.monthly, meses: plan.meses } : null,
      href: paginas.get(service.slug) ?? null,
    });
  }

  const buscador = {
    placeholder: hero?.searchPlaceholder,
    boton: hero?.searchButtonText,
    sugerencias: hero?.searchSuggestions,
  };

  return (
    <main>
      <DatosEstructurados config={config} descripcion={homePage?.seoDescription} />
      <TopContact />
      <Portada
        cirugias={cirugiasRapidas}
        buscador={buscador}
        hospitales={hospitales.length}
        telefono={telefonoVisible(config.whatsappNumber)}
        satisfaccion={satisfaccion ? `+${satisfaccion}` : null}
      />
      <Hospitales hospitales={hospitales} />
      <Cirugias cirugias={cirugias} sedes={cirugiasRapidas} />
      <AsistenteSalud cirugias={cirugiasRapidas} buscador={buscador} />
      <Especialistas
        doctores={doctores}
        galeria={galeria ? { titulo: galeria.title, fotos: galeria.images ?? [] } : null}
        videos={videos ? { titulo: videos.title, lista: videos.videos ?? [] } : null}
        testimonio={turista?.testimonial}
      />
      <Centros farmacias={centros} sedes={otrosCentros} />
      <Organizaciones
        badge={orgs?.badge}
        titulo={orgs?.title}
        descripcion={orgs?.description}
        beneficios={orgs?.perks?.map((p) => p?.text).filter(Boolean)}
      />
      {faq?.faq_group && <Faq compacta faqGroup={faq.faq_group} title={faq.title === "FAQ" ? "Preguntas frecuentes" : faq.title} />}
      <Cierre whatsapp={config.whatsappNumber} />
    </main>
  );
}
