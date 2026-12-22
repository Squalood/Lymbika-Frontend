import { FaqItemType } from "./faq";
import { ReviewType } from "./review";
import { ServiceRateType } from "./medical-service";
import { RichTextNode } from "./rich-text";

export type DoctorType = {
    id: number;
    doctorName: string;
    slug: string;
    image: {
      id: number;
      url: string;
    }[];
    review: number;
    services: {
      id: number;
      serviceName: string;
      slug: string;
    }[];
    about: string;
    languagesSpoken: string;
    location: string;
    bannerImage: {
      url: string;
      width: number | null;
      height: number | null;
    } | null;
    priceCon: number | null;
    /** Cargo y cédula, en una línea (p. ej. "Médico general. Cédula profesional 1049164"). */
    credentials?: string | null;
    facebook: string;
    instagram: string;
    tiktok: string;
    web: string;
    gallery: {
      id: number;
      url: string;
    }[];
    startAvailability: string;
    closedAvailability: string;
    dayAvailable: string;
    videos: {
      id: number;
      videoID: string;
    }[];
    reviews: ReviewType[];
    contactButton: string;
    clinic: {
      id: number;
      title: string;
      slug: string;
    };
    service_rates: ServiceRateType[];
    experience: RichTextNode[];
    mainImage:{
      url: string;
    };
  };

// ─── Perfil público (/doctor/[doctorSlug]) ───────────────────────────────────

type TextoPlus = { id: number; text: string | null };

/** Datos propios de la landing del médico (componente `doctor.landing`). */
export type DoctorLandingType = {
  consultorio?: string | null;
  hospital?: { hospitalName: string; slug?: string; direccion?: string | null } | null;
  mapsUrl?: string | null;
  googleCalificacion?: number | string | null;
  googleOpiniones?: number | null;
  googleResenasUrl?: string | null;
  textoUrgencias?: string | null;
  nombreCorto?: string | null;
  especialidad?: string | null;
  resenaDestacada?: string | null;
  credenciales?: TextoPlus[] | null;
  /** Viñetas junto al precio; `**texto**` va en negritas. */
  beneficiosPortada?: TextoPlus[] | null;
  beneficios?: { id: number; title: string | null; description: string | null; icon: string | null }[] | null;
};

/** "¿Qué te está pasando?" (componente `doctor.caso-landing`). */
export type DoctorCasoType = {
  id: number;
  chip: string;
  titulo?: string | null;
  frase?: string | null;
  oferta?: string | null;
  incluye?: TextoPlus[] | null;
  precioTexto?: string | null;
  nota?: string | null;
  boton?: string | null;
  destino?: DestinoCaso | null;
  botonSecundario?: string | null;
  destinoSecundario?: DestinoCaso | null;
  motivo?: string | null;
};
export type DestinoCaso = "agenda" | "mensajes" | "creatinina" | "cateter" | "estudios";

/** Historia tipo Instagram (componente `doctor.historia`). */
export type DoctorHistoriaType = {
  id: number;
  titulo: string;
  miniatura?: { url: string } | null;
  cuadros?: { id: number; texto?: string | null; archivo?: { url: string; mime?: string | null } | null }[] | null;
  boton?: string | null;
  /** Posición del caso en `landingCasos`, contando desde 1. */
  caso?: number | null;
  agregarResenas?: boolean | null;
};

/** Doctor con lo que pide el perfil público (`getPerfilDoctor`). */
export type DoctorPerfilType = Omit<DoctorType, "gallery" | "reviews" | "mainImage"> & {
  gallery: { id: number; url: string; name?: string; mime?: string | null; width?: number | null }[] | null;
  mainImage: { url: string } | null;
  landing?: DoctorLandingType | null;
  landingCasos?: DoctorCasoType[] | null;
  landingHistorias?: DoctorHistoriaType[] | null;
  landingFaq?: { faq?: FaqItemType[] | null } | null;
};
