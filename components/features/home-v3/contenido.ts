/**
 * Textos de la home v3 que todavía no tienen campo en Strapi. Lo editable sigue saliendo de
 * Strapi cuando existe (buscador del hero, galería, videos, FAQ, bloque de organizaciones);
 * esto es solo el respaldo y lo que es nuevo en este diseño.
 *
 * Cifras: solo las confirmadas por el Dr. Parra. «Más de 5,000 pacientes atendidos» (21-dic-2026)
 * son pacientes de todo tipo, no cirugías: no escribir «5,000 cirugías».
 */

export const PACIENTES_ATENDIDOS = "5,000";

export const PORTADA = {
  kicker: "Infraestructura de salud con inteligencia artificial",
  titulo: "Tu cirugía, coordinada de principio a fin.",
  descripcion:
    "Especialistas, hospitales, estudios y financiamiento en un solo lugar. Tú decides; nosotros coordinamos cada paso.",
  ctaPaciente: "Cotizar mi cirugía",
  ctaOrganizacion: "Soy una organización",
};

/** Etapas del caso que se ven en la tarjeta del hero y en «Cómo funciona». */
export const ETAPAS = [
  { titulo: "Cuéntanos tu caso", detalle: "Por WhatsApp o en línea, en 2 minutos. Sin costo." },
  { titulo: "Valoración y estudios", detalle: "Te agendamos con el especialista y los estudios que hagan falta." },
  { titulo: "Cotización clara", detalle: "Un precio por escrito con hospital, honorarios y lo que incluye." },
  { titulo: "Cirugía y seguimiento", detalle: "Te acompañamos el día de la cirugía y en tu recuperación." },
];

export const ORGANIZACIONES = {
  badge: "Para organizaciones",
  titulo: "Salud coordinada para tus colaboradores y afiliados",
  descripcion:
    "Conectamos a tu población con consultas, medicamentos, estudios, especialistas y cirugías a precio de red, con reportes claros y un solo punto de contacto.",
  segmentos: [
    { clave: "empresa", titulo: "Empresas y maquiladoras", detalle: "Consulta en planta o cerca, medicamentos a precio de proveedor y casos quirúrgicos sin incapacidades eternas." },
    { clave: "corporativo", titulo: "Corporativos", detalle: "Beneficio de salud para tus equipos en varias ciudades, con un solo coordinador." },
    { clave: "gobierno", titulo: "Gobiernos y municipios", detalle: "Farmacias y centros de atención operados por Lymbika para tu población." },
    { clave: "aseguradora", titulo: "Aseguradoras y TPA", detalle: "Red de especialistas y hospitales con precios cerrados y seguimiento de cada caso." },
    { clave: "hospital", titulo: "Hospitales", detalle: "Pacientes coordinados hacia tus quirófanos, con estudios y cotización listos." },
    { clave: "internacional", titulo: "Organizaciones internacionales de salud", detalle: "Atención en la frontera para afiliados de EE. UU.: cirugía, estudios y seguimiento en México." },
  ],
  beneficios: [
    "Un coordinador por cuenta",
    "Precios de red por escrito",
    "Reportes de uso y de casos",
    "Farmacia, estudios y cirugía en un solo lugar",
  ],
};
