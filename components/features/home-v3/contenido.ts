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
  // Solo donde ya hay operación completa (Dr. Parra, 21-dic-2026): Juárez y Delicias, no todo Chihuahua.
  kicker: "Especialistas en Juárez y Delicias",
  titulo: "Tu cirugía, coordinada de principio a fin.",
  descripcion:
    "Especialista, hospital, precio claro y pagos a meses, con un coordinador que te acompaña en cada paso.",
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
    "Farmacia, estudios y cirugía con la misma red",
  ],
};

/**
 * Seguros y concierge. No nombrar aseguradoras ni decir «convenio» o «pago directo» garantizado
 * hasta que el Dr. Parra confirme con cuáles hay: la aprobación siempre es de la aseguradora.
 */
export const SEGUROS_CONCIERGE: {
  titulo: string;
  servicios: { clave: "seguro" | "concierge"; titulo: string; detalle: string; incluye: string[]; accion: string; mensaje: string; nota?: string }[];
} = {
  titulo: "¿Tienes seguro? Nosotros te ayudamos con el trámite.",
  servicios: [
    {
      clave: "seguro",
      titulo: "Seguro de gastos médicos",
      detalle: "Usa tu póliza sin pelearte con el papeleo.",
      incluye: [
        "Revisamos contigo qué pide tu aseguradora",
        "Juntamos informe médico, estudios y formatos",
        "Coordinamos especialista y hospital para tu caso",
      ],
      accion: "Quiero usar mi seguro",
      mensaje: "Hola, tengo seguro de gastos médicos y quiero ayuda para usarlo en una cirugía.",
      nota: "La cobertura y la aprobación las decide tu aseguradora.",
    },
    {
      clave: "concierge",
      titulo: "Concierge médico",
      detalle: "Una persona que se encarga de todo por ti.",
      incluye: [
        "Citas, estudios y hospital en un solo chat",
        "Apoyo si vienes de otra ciudad o de Estados Unidos",
        "Seguimiento contigo y con tu familia",
      ],
      accion: "Hablar con mi concierge",
      mensaje: "Hola, me interesa el concierge médico de Lymbika.",
    },
  ],
};

/**
 * Logos de la franja «Dónde estamos»: las sedes y organizaciones donde trabaja, con
 * permiso para mostrarlos (Dr. Parra, 21-dic-2026: «tenemos ya los permisos»). Sin `logo` se
 * pinta el nombre con la misma altura. EMA y UME salen de las fotos de su fachada (ficha de
 * Strapi): el emblema de EMA recortado (`emblema` + `texto`) y el de UME redibujado en SVG.
 * Para sumar una: su archivo en `public/logos/aliados/` (PNG ≤ 480 px) y una línea aquí.
 */
export const ALIADOS: {
  nombre: string;
  logo?: string;
  ancho?: number;
  alto?: number;
  conNombre?: boolean;
  emblema?: string;
  texto?: string;
}[] = [
  { nombre: "Star Médica", logo: "/logos/aliados/star-medica.png", ancho: 480, alto: 128 },
  { nombre: "Hospital EMA", emblema: "/logos/aliados/ema-emblema.png", texto: "ema" },
  { nombre: "UME", logo: "/logos/aliados/ume.svg", ancho: 420, alto: 120 },
  { nombre: "Wiebe Healthcare", logo: "/logos/aliados/wiebe.png", ancho: 240, alto: 240 },
  { nombre: "R+C Farma", logo: "/unidades/rc-farma/logo.svg", ancho: 1546, alto: 418 },
  { nombre: "CANACO Servytur Juárez", logo: "/logos/aliados/canaco-juarez.png", ancho: 240, alto: 240 },
];

/**
 * Sedes Lymbika que no son páginas de farmacia (`FARMACIAS`): consultorios dentro de hospital y
 * puntos de la red. `href` interno = subsitio; externo = WhatsApp del punto.
 */
export type Sede = {
  clave: string;
  nombre: string;
  ciudad: string;
  detalle: string;
  /** Foto local (`/unidades/...`) o slug de hospital en Strapi cuya foto se usa. */
  foto?: string;
  fotoHospital?: string;
  logo?: string;
  href: string;
  externo?: boolean;
  accion: string;
  color: string;
};

export const SEDES: Sede[] = [
  {
    clave: "star-medica",
    nombre: "Lymbika en Star Médica",
    ciudad: "Ciudad Juárez, Chihuahua",
    detalle: "Consultorio 631 y coordinación quirúrgica dentro del hospital.",
    foto: "/unidades/farmacia-lymbika/hospital-star-medica-640.webp",
    href: "/star-medica-juarez",
    accion: "Ver sede y cirugías",
    color: "#0e1840",
  },
  {
    clave: "ume",
    nombre: "Lymbika en UME",
    ciudad: "Ciudad Juárez, Chihuahua",
    detalle: "Cirugía con precio accesible y especialistas de la red.",
    fotoHospital: "ume",
    href: "/ume-juarez",
    accion: "Ver sede y cirugías",
    color: "#1f4fd8",
  },
  {
    clave: "wiebe",
    nombre: "Wiebe Healthcare",
    ciudad: "Janos, Chihuahua",
    detalle: "Campo 6, colonia Las Virginias. Consulta, laboratorio y especialistas que llegan a la comunidad.",
    // Foto del cartel de la jornada Lymbika × Wiebe en Janos (consultas de pediatría y ginecología).
    foto: "/images/home-v3/wiebe-comunidad.jpg",
    logo: "/logos/aliados/wiebe.png",
    href: "https://wa.me/526361227050",
    externo: true,
    accion: "Escribir por WhatsApp",
    color: "#2b5ea8",
  },
];

/** Ciudad anunciada, todavía sin operación: no cuenta como espacio ni lleva enlace. */
export const PROXIMA_CIUDAD: { nombre: string; ciudad: string; detalle: string; foto?: string } = {
  nombre: "Chihuahua capital",
  ciudad: "Chihuahua, Chihuahua",
  detalle: "Muy pronto. Mientras tanto te atendemos en Juárez y Delicias.",
  // Falta la foto de la ciudad (con permiso de uso): va en public/images/home-v3/ y su ruta aquí.
};

/**
 * Fondo favorito del Dr. Parra (21-dic-2026): el de «Especialistas, hospitales y cirugías» del
 * Centro de Atención Juárez (`.red` en `public/unidades/farmacia.css`, con acento #1f4fd8 y menta
 * #0f9d8a): azul profundo a azul a turquesa, brillo azul arriba a la derecha y menta abajo.
 */
export const FONDO_RED = {
  backgroundColor: "#1553c0",
  backgroundImage: [
    "radial-gradient(70% 45% at 100% 0, rgba(31,79,216,.28), transparent 70%)",
    "radial-gradient(60% 40% at 0 100%, rgba(15,157,138,.45), transparent 75%)",
    "linear-gradient(165deg, #0d3d9e 0%, #1553c0 50%, #0f7590 100%)",
  ].join(","),
};

/**
 * Lista deslizable de orilla a orilla en celular; desde `sm` es cuadrícula (las columnas las pone
 * cada sección). Con todo apilado, la home medía 17,000 px en un teléfono (unas 26 pantallas).
 */
export const CARRUSEL_CELULAR =
  "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:overflow-visible sm:px-0 sm:pb-0";
