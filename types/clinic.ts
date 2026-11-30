import { RichTextNode } from "./rich-text";
import { FaqType } from "./faq";

export type ClinicType = {
  id: number;
  title: string;
  slug: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: {
    url: string;
  };
  contactLocation: string;
  contactSchedule: string;
  contactPhone: string;
  contactWhatsappLink: string;
  scheduleLink: string;
  icon: string;

  services: {  
    id: number;
    title: string;
    description: string;
    price: number;
    icon: string; 
    image: {
      url: string;
    }; 
  }[];

  features: {
    id: number;
    title: string;
    description: string;
    icon: string;
  }[];

  testimonials: {
    id: number;
    name: string;
    text: string;
    rating: number;
  }[];

  doctor: {
    id: number;
    name: string;
    description: string;
    image: {
      url: string;
    }; 
    points: RichTextNode[];
    mapsEmbedUrl: string;
  };

  gallery: {
    id: number;
    url: string;
  }[];
  videos: {
    id: number;
    videoID: string;
  }[];

  products: {
    id: number;
    productName: string;
    slug: string;
  };

  featuredClinic: boolean;

  doctorPage: {
    id: number;
    doctorName: string;
    slug: string;
  };

  pageTexts: {
    hero: {
      badge: string;
      scheduleButton: string;
      servicesButton: string;
      statsServices: string;
      statsTestimonials: string;
    };
    services: {
      badge: string;
      title: string;
      description: string;
      typeConsultation: string;
      typeProcedure: string;
      typeStudy: string;
      durationTooltip: string;
      scheduleButton: string;
    };
    whyUs: {
      badge: string;
      title: string;
    };
    doctor: {
      badge: string;
      title: string;
      roleBadge: string;
      accordionTrigger: string;
      viewProfile: string;
    };
    video: {
      badge: string;
      title: string;
    };
    testimonials: {
      badge: string;
      title: string;
      basedOn: string;
      reviewSingular: string;
      reviewPlural: string;
      reviewSuffix: string;
    };
    gallery: {
      badge: string;
      title: string;
      dialogTitle: string;
      noContent: string;
      videoBadge: string;
    };
    contact: {
      badge: string;
      title: string;
      infoTitle: string;
      addressLabel: string;
      scheduleLabel: string;
      scheduleButton: string;
      whatsappButton: string;
      fallbackCity: string;
    };
    breadcrumb: {
      home: string;
      clinics: string;
    };
    floatingCta: string;
    notFound: string;
    doctorNotFound: string;
  } | null;

  colorPage: "navy" | "pink" | "green" | "blue" | "red" | null;
};

// ─── Diseño nuevo de la ficha de clínica (catálogo de paquetes) ──────────────
// Lo pide getClinicaNueva() de lib/strapi/clinics.ts con populate explícito.
// Todo es opcional/nullable: mientras un campo no exista o no esté capturado
// en Strapi, la sección que lo usa simplemente no se pinta.

/** Imagen con solo la URL (populate[...][fields][0]=url). */
type MediaUrl = { url: string } | null;

export type EstiloTarjeta = "claro" | "tinte" | "oscuro";

/** Íconos permitidos en `service_rate.icono` (enum de Strapi = nombres de lucide). */
export type IconoTarifa =
  | "Stethoscope" | "UserRound" | "Droplet" | "Activity" | "Heart" | "HeartPulse"
  | "HeartHandshake" | "Route" | "Syringe" | "Microscope" | "ClipboardCheck" | "Pill"
  | "Ambulance" | "Hospital" | "Scissors" | "Bandage" | "Baby" | "Brain" | "Bone"
  | "ScanHeart" | "Venus" | "Ribbon" | "Sparkles";

/** Doctor tal como lo pinta "Quién te atiende". */
export type DoctorEquipoType = {
  id: number;
  doctorName: string;
  slug: string;
  /** Cargo y cédula en una línea. */
  credentials: string | null;
  /** Calificación 0–5. */
  review: number | null;
  /** Retratos del doctor: el primero es la foto del avatar. */
  image: { url: string }[] | null;
  /** Respaldo si no hay retrato (suele ser una portada, no una cara). */
  mainImage: MediaUrl;
};

/** Servicio médico de una tarifa, lo mínimo para la tarjeta y su enlace. */
export type ServicioDeTarifaType = {
  id: number;
  name: string;
  slug: string;
  type: "consultation" | "procedure" | "study";
  /** Sin especialidad no hay página /specialty: la tarjeta no enlaza. */
  specialty: { slug: string } | null;
};

/**
 * Clínica de una tarifa, con lo que la página de procedimiento necesita del
 * proveedor: WhatsApp, urgencias, equipo y aviso legal. Con varias clínicas,
 * el paquete elegido decide cuál se muestra.
 */
export type ClinicaDeTarifaType = {
  id: number;
  title: string;
  slug: string;
  disenoNuevo: boolean | null;
  contactPhone: string | null;
  contactWhatsappLink: string | null;
  textoEquipo: string | null;
  avisoLegal: string | null;
  urgencia: UrgenciaClinicaType | null;
  hospitals: { id: number; hospitalName: string }[] | null;
  doctorPage: DoctorEquipoType | null;
};

/**
 * Un servicio médico con el contenido de su página de procedimiento
 * (/specialty/[especialidad]/[servicio] sin landing) y todas sus tarifas.
 */
export type ProcedimientoType = ServicioDeTarifaType & {
  description: string | null;
  has_landing_page: boolean | null;
  image: MediaUrl;
  landingHero: { subtitle: string | null; hero_image: MediaUrl } | null;
  /** Los tres datos rápidos del hero ("30 min · consulta"). */
  landingStat: { id: number; number: string | null; label: string | null }[] | null;
  /** "¿Es para mí?" */
  paraQuien: { id: number; text: string | null }[] | null;
  /** "Cómo funciona" */
  pasos: { id: number; titulo: string | null; descripcion: string | null }[] | null;
  /** Si tiene, el paquete muestra los chips para elegir hospital. */
  hospitals: { id: number; hospitalName: string }[] | null;
  faq_group: FaqType | null;
  service_rates: PaqueteType[] | null;
};

/**
 * Una tarifa = un paquete. Las tarifas de un mismo servicio médico forman un
 * procedimiento; las que tienen `enCatalogo` son además una tarjeta del
 * catálogo de su clínica.
 */
export type PaqueteType = {
  id: number;
  /** 0 = sin precio publicado: se muestra `textoSinPrecio`. */
  price: number;
  comercialidad: number | null;
  package_label: string | null;
  package_note: string | null;
  /** Tag del paquete y de su tarjeta ("Todo incluido"). */
  badgePrestigio: string | null;
  items: { id: number; text: string | null }[] | null;
  noIncluye: { id: number; text: string | null }[] | null;
  /** "al mes": precio recurrente, no se ofrece a meses. */
  periodo: string | null;
  /** Línea bajo el precio ("12 sesiones · $1,549 c/u"). */
  detallePrecio: string | null;
  textoSinPrecio: string | null;
  enCatalogo: boolean | null;
  tituloTarjeta: string | null;
  descripcion: string | null;
  estiloTarjeta: EstiloTarjeta | null;
  icono: IconoTarifa | null;
  /** Lo trae el catálogo de la clínica. */
  medical_service?: ServicioDeTarifaType | null;
  /** Lo trae la página de procedimiento. */
  clinic?: ClinicaDeTarifaType | null;
  doctor: DoctorEquipoType | null;
};

export type UrgenciaClinicaType = {
  etiqueta: string | null;
  titulo: string | null;
  texto: string | null;
  imagen: MediaUrl;
  pieImagen: string | null;
  mensajeWhatsapp: string | null;
  nota: string | null;
};

export type ClinicaNuevaType = {
  id: number;
  title: string;
  slug: string;
  /** null en registros viejos = false: la ficha usa el diseño anterior. */
  disenoNuevo: boolean | null;
  heroEyebrow: string | null;
  heroTitle: string | null;
  heroSubtitle: string | null;
  heroImage: MediaUrl;
  heroImageMobile: MediaUrl;
  heroPills: { id: number; text: string | null }[] | null;
  contactPhone: string | null;
  contactWhatsappLink: string | null;
  mensajeWhatsapp: string | null;
  textoEquipo: string | null;
  avisoLegal: string | null;
  /** "Además, te ayudamos con" */
  features: { id: number; title: string | null; description: string | null }[] | null;
  urgencia: UrgenciaClinicaType | null;
  hospitals: { id: number; hospitalName: string }[] | null;
  faq_group: FaqType | null;
  doctorPage: DoctorEquipoType | null;
  service_rates: PaqueteType[] | null;
};
