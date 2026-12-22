/**
 * Nodos de farmacia de Lymbika: una farmacia con consultorio al lado y la red de Lymbika
 * detrás (especialistas y coordinación de cirugías). El código es uno solo
 * (`pagina-farmacia.ts` + `public/unidades/farmacia.css`); cada farmacia es solo esta
 * configuración y su route handler en `app/(unidades)/<ruta>/route.ts`.
 *
 * Aquí no van precios: los de productos y cirugías salen de Strapi. La única excepción es la
 * consulta general, que no tiene tarifa en Strapi y la fija el responsable de cada farmacia.
 */
import { DESTACADOS_DELICIAS, ESTUDIOS_DELICIAS, type GrupoEstudios } from "./estudios-imagen";

/**
 * Doctor con el que se agenda directo desde la página. Nombre, foto y cédula salen de su ficha
 * en Strapi (`slug`); aquí solo lo propio de esta farmacia: precio, días y horario en que
 * atiende ahí. La cita no se reserva en un sistema: el paciente elige día y hora y la solicitud
 * llega por WhatsApp (o correo) a la farmacia, que la confirma.
 */
export type DoctorAgenda = {
  slug: string;
  /** Como se anuncia al paciente ("Medicina general", "Cirugía general"…). */
  especialidad: string;
  /** Frase corta bajo el nombre; null = sin frase. */
  enfoque: string | null;
  /** Precio de su consulta en esta farmacia, MXN; null = no se publica. */
  precio: number | null;
  /** Días que atiende: 0 = domingo … 6 = sábado. */
  dias: number[];
  /** Horario de citas en HH:MM (24 h); la última cita empieza `duracion` minutos antes de `hasta`. */
  desde: string;
  hasta: string;
  /** Minutos por cita (separación entre horarios ofrecidos). */
  duracion: number;
  /**
   * Hueco sin citas dentro de `desde`–`hasta` (HH:MM), p. ej. la Dra. Dalilah en Farmacia Lymbika:
   * mañana y después de las 5 (21-dic-2026). No se ofrece ninguna cita que se encime con él.
   */
  pausa?: { desde: string; hasta: string };
};

/**
 * Especialidad con médico presencial en la ciudad de la farmacia, aún sin agenda en línea: se
 * anuncia por especialidad, sin nombres (decisión del Dr. Parra, 17-dic-2026: el paciente busca
 * "ginecólogo", no un nombre, y los médicos todavía no están en la plataforma). Se agenda con
 * asistencia: la guía arma el WhatsApp o se llama. `medico` es solo referencia interna para el
 * equipo y no se muestra.
 */
export type Especialista = {
  especialidad: string;
  /** Línea corta bajo la especialidad (p. ej. su papel en la red). */
  nota?: string;
  /** Referencia interna; no se publica. */
  medico?: string;
};

/**
 * Hospital de la red en la ciudad de la farmacia. `foto`: base de un WebP 3:2 en 640 y 1080 px
 * (`<base>-640.webp`) en `public/unidades/<farmacia>/`; sin foto sale una tarjeta con su nombre.
 */
export type Hospital = { nombre: string; direccion?: string; foto?: { base: string; alt: string } };

export type Farmacia = {
  clave: string;
  ruta: string;
  nombre: string;
  lema: string;
  ciudad: string;
  /**
   * Zona horaria de la farmacia: las citas apartadas en línea se guardan en su hora, no en la del
   * teléfono del paciente. Debe estar en `ZONAS` del backend (`src/api/case/utils/cita-web.ts`).
   */
  zona: "America/Chihuahua" | "America/Ciudad_Juarez";
  /** Ciudad y estado para títulos y datos estructurados. */
  ciudadCompleta: string;
  logo: string;
  favicon: string;
  /**
   * Colores sacados del logo. `marca` es el principal; `acento` el que llama a la acción.
   * `brillo` (opcional): color comercial de los botones principales y las olas del inicio, con
   * `brilloTexto` como color de letra encima (Farmacia Lymbika: lima con navy, 21-dic-2026). Sin
   * él, botones y olas van en `acento` (R+C: naranja con blanco).
   */
  colores: { marca: string; acento: string; brillo?: string; brilloTexto?: string };
  /** Texto junto al logo cuando el logo es solo un isotipo (Farmacia Lymbika). */
  logoTexto?: string;
  /** Segunda línea, en chico, bajo `logoTexto` (Farmacia Lymbika: «Centro de atención y farmacia»). */
  logoSubtexto?: string;
  /** «Powered by Lymbika» en la barra y el pie; false cuando la farmacia ya se llama Lymbika. */
  powered?: boolean;
  /** Solo dígitos, con lada 52. */
  whatsapp: string;
  telefonoVisible: string;
  /** Dirección tal como se muestra. `direccionConfirmada: false` la marca como aproximada. */
  direccion: string;
  direccionConfirmada: boolean;
  codigoPostal?: string;
  /** Búsqueda para Google Maps (enlace "Cómo llegar" y mapa). */
  mapa: string;
  horario: string;
  /** El mismo horario en formato schema.org (`openingHours`). */
  horarioSchema: string;
  responsableSanitario: string;
  /** Cédula profesional del responsable sanitario; null = no se muestra. */
  cedulaResponsable: string | null;
  /**
   * Franja de agradecimiento sobre el inicio: "Nace <nombre>, gracias a la gestión de …".
   * `gracias`: en orden, la preposición ("del", "de") y el nombre, que va en negritas.
   * null = sin franja.
   */
  agradecimiento: { titulo: string; gracias: { de: string; nombre: string }[] } | null;
  /** Foto de la farmacia (WebP en 640 y 1080 px de ancho, `<base>-640.webp`); null = sin foto. */
  foto: { base: string; alt: string; ancho: number; alto: number } | null;
  /**
   * Retrato real para el inicio (WebP en 640 y 1200 px, `<base>-640.webp`, 4:3). Solo una
   * persona real de la farmacia, con su cargo verdadero: nunca un modelo de banco de imágenes,
   * porque el paciente entiende que es quien lo atiende. Con retrato, la fachada pasa a
   * "Visítanos". null = la fachada va en el inicio.
   */
  retrato: {
    base: string;
    nombre: string;
    cargo: string;
    alt: string;
    /**
     * Frase junto a la persona: botón que abre la guía desde "¿Qué necesitas?"; debajo va solo
     * el nombre, en chico (sin cargo). El responsable sanitario y su cédula van en el pie.
     */
    ayuda?: string;
    /**
     * La misma persona sin fondo (WebP con transparencia, tamaño natural `ancho`×`alto`).
     * Con él, el inicio va al estilo del banner impreso del consultorio: fondo naranja deslavado
     * a blanco, letras grandes y las olas de la marca abajo.
     */
    recorte?: { src: string; ancho: number; alto: number };
    /** Isotipo de Lymbika grande y tenue detrás del recorte (Juárez, 21-dic-2026, Dr. Parra: «para que no se vea tan sola la parte de atrás»). */
    isotipo?: string;
  } | null;
  /** Frase de la farmacia para la sección de productos (la de su anuncio). */
  fraseAhorro: string;
  /** Precio de la consulta general en MXN; null = no se publica. */
  precioConsulta: number | null;
  /** El precio es el más bajo de varias consultas: se anuncia «desde $X». */
  consultaDesde?: boolean;
  /**
   * Página orientada a cirugía (Farmacia Lymbika, 21-dic-2026, Dr. Parra): la consulta es la
   * puerta y la cirugía el objetivo. Cambia el titular, los accesos del inicio (Cirugía en lugar
   * de Estudios), el segundo botón del inicio («Me indicaron una cirugía»), sube «¿Te indicaron
   * cirugía?» justo después de la agenda con tres pasos, y muestra el precio de cirugía también en
   * dólares (tipo de cambio de site-config). `ingles`: línea para pacientes de El Paso.
   */
  /**
   * Lymbika Centro de Atención (21-dic-2026, Dr. Parra): agencia integral de salud y puerta de
   * entrada a la red. Cambia el inicio («Consulta $199, especialistas y cirugía en Ciudad Juárez», sin subtítulo, con cuatro acciones; «Tu salud, en un solo lugar» se quitó el 21-dic-2026 por muy visto), pone
   * los especialistas de la red (`getEspecialistasRed`, Strapi) con buscador por especialidad o
   * necesidad, estudios y diagnóstico, cirugía con financiamiento, farmacia con menos peso y salud
   * empresarial. `origen` va en el saludo de cada mensaje para saber de dónde vino la solicitud
   * aunque el servicio se haga en otra sede. Distingue lo que hay aquí («Aquí») de lo que se
   * coordina con la red («Red Lymbika»).
   */
  centro?: {
    origen: string;
    titulo: string;
    /** Opcional: sin él, el titular va solo (21-dic-2026, Dr. Parra: «no saturar con subtítulo»). */
    subtitulo?: string;
    /** Tipos de estudio que se cotizan (se hacen con proveedores de la red; no se publica precio). */
    estudios: string[];
    empresas: boolean;
    /** Más especialistas de Strapi además de la lista curada (`getEspecialistasRed`). */
    redExtra: string[];
    /** Texto de la franja de enfermería (p. ej. curaciones e inyecciones que hace el médico). */
    enfermeria?: { titulo: string; texto: string };
  };
  enfoqueCirugia?: {
    titulo: string;
    resaltado: string;
    /** Una línea: qué pasa con la valoración con cirujano. */
    valoracion: string;
    /** Detalle bajo «Consulta $X» en los accesos del inicio. */
    detalleConsulta: string;
    /** Frase de la agenda en lugar de «Eliges día y hora; te confirmamos por WhatsApp.». */
    notaAgenda?: string;
    ingles?: string;
  };
  /**
   * Productos de venta libre o herbolarios que se anuncian con precio, por slug de Strapi.
   * Lista curada por el responsable sanitario: el campo `conReceta` de Strapi no es confiable
   * (dic-2026 marcaba sin receta a atorvastatina, carbamazepina, testosterona o aciclovir), así
   * que no basta con filtrarlo. Además `pagina-farmacia.ts` descarta cualquiera con receta,
   * antibiótico o de la categoría "especiales".
   */
  productos: string[];
  /** Hospitales a los que se envían los casos. Vacío = no se nombra ninguno. */
  hospitales: Hospital[];
  /** Dónde se hacen los estudios y laboratorios; null = no se nombra. */
  estudiosEn: string | null;
  /**
   * Especialidades que se anuncian: primero las quirúrgicas (prioridad del Dr. Parra), luego las
   * demás. En configuración porque en Strapi no todas las cirugías traen su especialidad.
   */
  especialidades: { quirurgicas: string[]; otras: string[] };
  /** Precio de la enfermería a domicilio en MXN; null = no se ofrece o no se publica. */
  enfermeriaDomicilio: number | null;
  /** Cirugías en otras ciudades de la red, con enlace a su subsitio si lo tienen. */
  otrasCiudades: { ciudad: string; sedes: { nombre: string; ruta: string }[] }[];
  /** Nombre de la membresía en esta farmacia; null = el de site-config. */
  membresia: string | null;
  /**
   * Precio anual de la membresía local a partir del segundo año (el primero es sin costo), en
   * MXN; null = no se publica. Va en la configuración porque no es un plan de Strapi (los de
   * `memberships` son Lymbika+ y Lymbika+ Total, con otros precios).
   */
  preciosMembresia: { personal: number; familiar: number } | null;
  /** Enlace de Stripe para dar de alta la membresía; null = el botón abre WhatsApp. */
  enlaceMembresia: string | null;
  /** Mostrar la membresía (sección, mosaico y guía). R+C: no (decisión de la usuaria, 9-dic-2026). */
  mostrarMembresia: boolean;
  /**
   * Precios de cirugía propios de la farmacia: el precio de lymbika.com (tarifa más barata) por
   * `factor`, redondeado a ...,999. `primero`: slugs de servicios que van antes de las
   * destacadas aunque no lo sean. Con esto las tarjetas abren la guía de WhatsApp en lugar de la
   * landing (ahí se ve el precio de lymbika.com). null = precios de lymbika.com.
   */
  preciosCirugia: { factor: number; leyenda: string; primero: string[] } | null;
  /** Doctores para agendar directo (sección "Agenda tu cita"). Vacío = sin sección. */
  agenda: DoctorAgenda[];
  /** Especialidades presenciales en la ciudad, con cita por asistencia. Vacío = sin bloque. */
  especialistas: Especialista[];
  /** Tarjeta final: más especialistas en otra ciudad o por videollamada; null = sin tarjeta. */
  especialistasMas: {
    titulo: string;
    texto: string;
    /** Slug en Strapi de un doctor de la red cuya foto acompaña la tarjeta (sin foto: ícono). */
    fotoDe?: string;
  } | null;
  /** Correo que recibe solicitudes (citas, enfermería) como alternativa a WhatsApp; null = solo WhatsApp. */
  correo: string | null;
  /**
   * Estudios de imagen con precio (`estudios-imagen.ts`) y dónde se hacen; null = sin sección.
   * Cada farmacia trae su lista con sus precios.
   */
  estudiosImagen: { lugar: string | null; grupos: GrupoEstudios[]; destacados: string[] } | null;
  /** Buscador de medicamentos del catálogo de Lymbika (`/api/unidades/medicamentos`). */
  buscador: boolean;
  /**
   * Simulador «Arma tu presupuesto» (19-dic-2026, pedido del Dr. Parra): el paciente suma
   * consulta, estudios, medicamentos con precio, enfermería y cirugía «desde», ve el total y lo
   * manda por WhatsApp. Sin él, el carrito solo junta estudios.
   */
  presupuesto: boolean;
  /** Indexar en Google. Apagado hasta que el Dr. Parra lo apruebe. */
  indexar: boolean;
  /**
   * Puentes internacionales con ruta en Google Maps hasta la farmacia (pacientes que cruzan desde
   * El Paso). `origen` = búsqueda de Maps del puente; `km` y `minutos` en auto, sin contar la fila
   * del puente.
   */
  puentes?: { nombre: string; origen: string; km?: number; minutos?: number }[];
};

export const FARMACIAS: Record<string, Farmacia> = {
  "rc-farma-delicias": {
    clave: "rc-farma-delicias",
    ruta: "/rc-farma-delicias",
    nombre: "R+C Farma",
    lema: "La farmacia que sí ayuda",
    ciudad: "Delicias",
    zona: "America/Chihuahua",
    ciudadCompleta: "Cd. Delicias, Chihuahua",
    logo: "/unidades/rc-farma/logo.svg",
    favicon: "/unidades/rc-farma/favicon.svg",
    colores: { marca: "#021e59", acento: "#fd5704" },
    whatsapp: "526391889070",
    telefonoVisible: "639 188 9070",
    // Ficha de Google Maps de R+C Farma (enlace del Dr. Parra, 8-dic-2026). Cruce y "Oriente" (no
    // poniente) corregidos por el Dr. Parra el 21-dic-2026: Av. del Parque y Fernando Baeza.
    direccion: "Av. del Parque Oriente y Fernando Baeza, dentro de Plaza Campanario, local 12, col. Tierra y Libertad, C.\u00a0P.\u00a033089, Cd. Delicias, Chih.",
    codigoPostal: "33089",
    direccionConfirmada: true,
    mapa: "R+C Farma, Delicias, Chihuahua",
    horario: "Lunes a sábado, de 8:00 a. m. a 8:00 p. m.",
    horarioSchema: "Mo-Sa 08:00-20:00",
    responsableSanitario: "Dr. Gabriel Omar Parra Pizarro",
    // Leída del aviso en el escaparate (foto del Dr. Parra, 8-dic-2026).
    cedulaResponsable: "10849164",
    // Franja de agradecimiento retirada el 18-dic-2026: terminó la precampaña (pedido de la usuaria).
    agradecimiento: null,
    foto: {
      base: "/unidades/rc-farma/fachada",
      alt: "Fachada de R+C Farma en Plaza Comercial Campanario, Delicias",
      ancho: 1080,
      alto: 1350,
    },
    // Imagen del Dr. Parra que mandó la usuaria (8-dic-2026). La consulta de $70 la da un
    // médico general: la tarjetita no dice que él la atiende. Responsable sanitario y cédula
    // van en el pie (decisión de la usuaria: en la foto, algo que ayude al público).
    retrato: {
      base: "/unidades/rc-farma/dr-parra",
      nombre: "Dr. Gabriel Omar Parra Pizarro",
      cargo: "Red médica Lymbika",
      alt: "Dr. Gabriel Omar Parra Pizarro, de la red médica Lymbika",
      // Frase junto al doctor (botón a la guía) y, debajo, solo su nombre en chico (usuaria, 9-dic-2026).
      ayuda: "¿En qué te ayudamos hoy?",
      // Recortado en local con Vision de macOS (8-dic-2026) de la imagen que mandó la usuaria
      // ("Consultorio R+C Farma: Cerca de Ti"), sin letras ni logo.
      recorte: { src: "/unidades/rc-farma/dr-parra-recorte.webp", ancho: 750, alto: 968 },
    },
    fraseAhorro: "Aquí cuidar tu salud cuesta menos.",
    precioConsulta: 70,
    productos: [
      "tempra-24hrs-caja-c-12-tabletas",
      "aspirina-500-mg-caja-c-40-tabletas-1",
      "tabcin-caja-c-12-tabletas-efervescentes",
      "xl-3-antigripal-caja-c-10-tabletas",
      "pepto-bismol-caja-c-12-tabletas",
      "vick-vaporub-unguento-tarro-c-50g",
      "arnica-nartex-caja-c-30-tabletas-1",
      "cali-pomada-emoliente-arnica-c-50g",
      "electrolit-fresa-625-ml",
      "suerox-adulto-8-iones-lima-limon-630-ml-1",
      "redoxon-activ-frasco-c-30-comprimidos",
      "bepanthen-5-tubo-c-30g",
      "termometro-clinico-digital-sensi-medical-1-pieza",
      "curitas-transpiel-caja-c-10-unidades",
    ],
    // Fotos (17-dic-2026): San Felipe y Clínica Delicias las mandó el Dr. Parra; Vistas del Sol,
    // fachada de su sitio oficial (la que mandó era de Street View, con marca de Google).
    hospitales: [
      {
        nombre: "Hospital Vistas del Sol",
        direccion: "Av. 12a Sur y Calle Novena Sur, col. Centro",
        foto: { base: "/unidades/rc-farma/hospital-vistas-del-sol", alt: "Fachada del Hospital Vistas del Sol en Delicias" },
      },
      {
        nombre: "Clínica Hospital San Felipe",
        direccion: "Carretera Delicias-Ortiz Norte 2605",
        foto: { base: "/unidades/rc-farma/hospital-san-felipe", alt: "Vista aérea de la Clínica Hospital San Felipe en Delicias" },
      },
      {
        nombre: "Clínica Delicias",
        // Confirmada el 19-dic-2026 en Sección Amarilla (Clínica Delicias S.A.) y Doctoralia.
        direccion: "Av. 4a Oriente 300, sector Oriente, C.\u00a0P.\u00a033000",
        foto: { base: "/unidades/rc-farma/clinica-delicias", alt: "Fachada de Clínica Delicias" },
      },
    ],
    estudiosEn: "CIMAE",
    especialidades: {
      quirurgicas: [
        "Cirugía general",
        "Traumatología y ortopedia",
        "Neurocirugía",
        "Ginecología y obstetricia",
        "Otorrinolaringología",
        "Cirugía plástica",
      ],
      otras: ["Cardiología", "Oncología", "Pediatría", "Gastroenterología"],
    },
    enfermeriaDomicilio: 999,
    otrasCiudades: [
      { ciudad: "Chihuahua", sedes: [] },
      {
        ciudad: "Ciudad Juárez",
        sedes: [
          { nombre: "Star Médica", ruta: "/star-medica-juarez" },
          { nombre: "UME", ruta: "/ume-juarez" },
        ],
      },
    ],
    membresia: "R+C",
    // Decisión del Dr. Parra (8-dic-2026): $49 personal y $99 familiar al año, desde el 2.º año.
    preciosMembresia: { personal: 49, familiar: 99 },
    enlaceMembresia: null,
    mostrarMembresia: false,
    // Evaluación con clientes de la usuaria (9-dic-2026): colecistectomía a $32,999 (en
    // lymbika.com, $55,990) y las demás cirugías con el mismo descuento (~41 %).
    preciosCirugia: {
      factor: 32999 / 55990,
      leyenda: "Precios para pacientes de R+C Farma en Delicias",
      primero: ["colecistectomia-laparoscopica-vesicula"],
    },
    // Pedido del Dr. Parra (17-dic-2026): agendar directo con tres doctores; empieza el
    // Dr. David Fernando Rodríguez Chávez: todos los días, de 9:00 a 19:00, consulta a $70
    // (Dr. Parra, 17-dic-2026).
    agenda: [
      {
        slug: "dr-david-fernando-rodriguez-chavez",
        especialidad: "Medicina general",
        enfoque: "Manejo del dolor, enfermedades crónicas y urgencias",
        precio: 70,
        dias: [0, 1, 2, 3, 4, 5, 6],
        // Citas de 20 min de 10:00 a 19:30 (Dr. Parra, 19-dic-2026): la última empieza a las 19:10.
        desde: "10:00",
        hasta: "19:30",
        duracion: 20,
      },
    ],
    // Especialidades presenciales en Delicias (Dr. Parra, 17-dic-2026). Se anuncian sin nombres;
    // se agenda con asistencia por WhatsApp o llamada.
    especialistas: [
      { especialidad: "Cirugía general", medico: "Dr. Javier García Rubio" },
      { especialidad: "Ginecología", medico: "Dr. Fernando Jiménez" },
      { especialidad: "Pediatría", medico: "Dra. Yazmín Guadalupe García" },
      { especialidad: "Ortopedia", medico: "Dr. César Morales" },
      { especialidad: "Cardiología", medico: "Dra. Flor Benavidez" },
      { especialidad: "Neurocirugía", medico: "Dr. José Orlando Guinto Nava" },
      // Radio-oncólogo; funge como agente oncológico de la red.
      { especialidad: "Oncología", nota: "Te acompañamos en todo tu tratamiento", medico: "Dr. Christhian Helbert Holguín" },
    ],
    especialistasMas: {
      titulo: "¿Otra especialidad?",
      texto: "Tenemos muchos más especialistas en Chihuahua y por videollamada. Dinos qué necesitas y te conectamos.",
      // Pedido del Dr. Parra (18-dic-2026): la foto del Dr. Guinto, neurocirujano de la red.
      fotoDe: "dr-jose-orlando-guinto-nava",
    },
    correo: "lymbikagroup@gmail.com",
    estudiosImagen: { lugar: null, grupos: ESTUDIOS_DELICIAS, destacados: DESTACADOS_DELICIAS },
    buscador: true,
    presupuesto: true,
    // Indexada desde el 8-dic-2026 (decisión del Dr. Parra).
    indexar: true,
  },
  // Farmacia Lymbika en Ciudad Juárez (21-dic-2026, Dr. Parra): el mismo diseño de R+C con los
  // colores de Lymbika. Sustituirá a /schedules (diseño anterior). Doctores: la Dra. Dalilah Lara
  // en la mañana y, después de las 5, ella y el Dr. Mireles. La Dra. Calleros no atiende en esta
  // dirección. Sin lista de precios de estudios en Juárez ni enfermería a domicilio. Cirugías al
  // precio de lymbika.com (Strapi), sin factor.
  "farmacia-lymbika-juarez": {
    clave: "farmacia-lymbika-juarez",
    ruta: "/farmacia-lymbika-juarez",
    // Lymbika Centro de Atención (Dr. Parra, 21-dic-2026): ya no se anuncia como farmacia.
    nombre: "Lymbika Centro de Atención",
    lema: "Consulta, especialistas, estudios y cirugía",
    centro: {
      origen: "Lymbika Centro de Atención Ciudad Juárez",
      // Datos concretos, sin subtítulo (21-dic-2026, Dr. Parra: «se ve IA»; «no saturar con subtítulo»).
      titulo: "Consulta $199, especialistas y cirugía en Ciudad Juárez.",
      estudios: [
        "Análisis clínicos",
        "Perfiles de laboratorio",
        "Ultrasonido",
        "Radiografía",
        "Tomografía",
        "Resonancia magnética",
        "Estudios preoperatorios",
      ],
      empresas: true,
      // Dr. Parra (21-dic-2026): «prioricemos cirugías pero hay más». Los de Strapi con Ciudad
      // Juárez en su ficha, especialidad y foto que no estaban en la lista curada.
      redExtra: [
        "dr-adrian-martinez-ruiz-1",
        "dr-fabian-contreras",
        "dr-mario-loui-soltero-chavira",
        "dr-carlos-escudero-agonizante-1",
        "dr-armando-zuniga-dominguez",
        "dr-edgar-christian-maynez-sibrian",
        "dr-jorge-de-la-salud-rodriguez-rodriguez",
        "dr-alejandro-ordonez-sawatsky",
        "dr-carlos-alberto-silva-torres",
        "dr-ernesto-camacho",
        "dr-lorenzo-soberanes-maya",
      ],
      // Dr. Parra (21-dic-2026): sí hay curaciones e inyecciones, pero solo las hace el médico.
      enfermeria: { titulo: "Curaciones e inyecciones", texto: "Las hace el médico del centro. Pregunta por el servicio que necesitas." },
    },
    ciudad: "Ciudad Juárez",
    zona: "America/Ciudad_Juarez",
    ciudadCompleta: "Ciudad Juárez, Chihuahua",
    logo: "/logos/logo-lymbika.svg",
    // Dr. Parra (21-dic-2026): «centro de atención y farmacia».
    logoTexto: "Lymbika",
    logoSubtexto: "Centro de Atención · Ciudad Juárez",
    powered: false,
    favicon: "/favicon.svg",
    // Lima del isotipo para el toque comercial de R+C (21-dic-2026), con letra navy.
    colores: { marca: "#0e1840", acento: "#1f4fd8", brillo: "#c8f031", brilloTexto: "#0e1840" },
    whatsapp: "526561100446",
    telefonoVisible: "656 110 0446",
    // La de la página actual (/schedules) y la ficha de la Dra. Dalilah Lara en Strapi.
    direccion: "Av. Paseo de la Victoria 9350, Ciudad Juárez, Chih.",
    direccionConfirmada: true,
    mapa: "Av. Paseo de la Victoria 9350, Ciudad Juárez, Chihuahua",
    horario: "Lunes a sábado, de 8:00 a. m. a 8:00 p. m.",
    horarioSchema: "Mo-Sa 08:00-20:00",
    responsableSanitario: "Dr. Gabriel Omar Parra Pizarro",
    cedulaResponsable: "10849164",
    agradecimiento: null,
    // Fachada de la página anterior (/schedules, imagen de contacto en Strapi), 1000×563.
    foto: {
      base: "/unidades/farmacia-lymbika/fachada",
      alt: "Fachada de Farmacia by Lymbika, servicios médicos, en Av. Paseo de la Victoria",
      ancho: 1000,
      alto: 563,
    },
    // El mismo recorte del Dr. Parra que en R+C (red médica Lymbika, no quien da la consulta).
    retrato: {
      base: "/unidades/rc-farma/dr-parra",
      nombre: "Dr. Gabriel Omar Parra Pizarro",
      cargo: "Red médica Lymbika",
      alt: "Dr. Gabriel Omar Parra Pizarro, de la red médica Lymbika",
      ayuda: "¿En qué te ayudamos hoy?",
      recorte: { src: "/unidades/rc-farma/dr-parra-recorte.webp", ancho: 750, alto: 968 },
      isotipo: "/unidades/farmacia-lymbika/isotipo.svg",
    },
    fraseAhorro: "Aquí cuidar tu salud cuesta menos.",
    // $199, lo que siempre se ha cobrado en Juárez (Dr. Parra, 21-dic-2026; antes «desde $99»).
    precioConsulta: 199,
    enfoqueCirugia: {
      titulo: "Tu consulta hoy.",
      resaltado: "Tu cirugía, resuelta.",
      // La valoración con cirujano sirve para cerrar la cirugía y se descuenta de su precio.
      valoracion: "La valoración con cirujano se descuenta del precio de tu cirugía.",
      detalleConsulta: "Citas hasta las 8 p. m., también sábado",
      notaAgenda: "Atendemos después del trabajo: hasta las 8 p. m., también sábado.",
      // Atienden en inglés el Dr. Parra, la Dra. Calleros y la Dra. Dalilah (Dr. Parra, 21-dic-2026).
      ingles: "We speak English. Surgery prices in USD, 10 minutes from the Zaragoza bridge.",
    },
    productos: [
      "tempra-24hrs-caja-c-12-tabletas",
      "aspirina-500-mg-caja-c-40-tabletas-1",
      "tabcin-caja-c-12-tabletas-efervescentes",
      "xl-3-antigripal-caja-c-10-tabletas",
      "pepto-bismol-caja-c-12-tabletas",
      "vick-vaporub-unguento-tarro-c-50g",
      "arnica-nartex-caja-c-30-tabletas-1",
      "cali-pomada-emoliente-arnica-c-50g",
      "electrolit-fresa-625-ml",
      "suerox-adulto-8-iones-lima-limon-630-ml-1",
      "redoxon-activ-frasco-c-30-comprimidos",
      "bepanthen-5-tubo-c-30g",
      "termometro-clinico-digital-sensi-medical-1-pieza",
      "curitas-transpiel-caja-c-10-unidades",
    ],
    hospitales: [
      {
        nombre: "Hospital Star Médica Ciudad Juárez",
        // La misma fachada del subsitio de Star Médica (public/unidades/fachada.jpg), recortada a 3:2.
        foto: { base: "/unidades/farmacia-lymbika/hospital-star-medica", alt: "Fachada del Hospital Star Médica en Ciudad Juárez" },
      },
      // Fotos de UME, EMA y Cirugía Especializada: las de su ficha en Strapi (21-dic-2026, Dr.
      // Parra), recortadas a 3:2 (a la de Cirugía Especializada se le quitó el texto de anuncio).
      { nombre: "Hospital Ángeles Ciudad Juárez", foto: { base: "/unidades/farmacia-lymbika/hospital-angeles", alt: "Hospital Ángeles en Ciudad Juárez" } },
      { nombre: "UME Ciudad Juárez", foto: { base: "/unidades/farmacia-lymbika/hospital-ume", alt: "Fachada de UME, Unidad Médica Especializada, en Ciudad Juárez" } },
      { nombre: "Hospital EMA", foto: { base: "/unidades/farmacia-lymbika/hospital-ema", alt: "Entrada del Hospital EMA en Ciudad Juárez" } },
      {
        nombre: "Cirugía Especializada",
        direccion: "Quirófano ambulatorio junto al puente",
        foto: { base: "/unidades/farmacia-lymbika/hospital-cirugia-especializada", alt: "Fachada de Cirugía Especializada en Ciudad Juárez" },
      },
    ],
    estudiosEn: null,
    especialidades: {
      quirurgicas: [
        "Cirugía general",
        "Traumatología y ortopedia",
        "Neurocirugía",
        "Ginecología y obstetricia",
        "Otorrinolaringología",
        "Cirugía plástica",
      ],
      otras: ["Cardiología", "Nefrología", "Medicina interna", "Pediatría"],
    },
    enfermeriaDomicilio: null,
    // La página ya es de Juárez: sin la franja «¿Tu cirugía es en…?» (Star y UME van en hospitales).
    otrasCiudades: [],
    membresia: null,
    preciosMembresia: null,
    enlaceMembresia: null,
    mostrarMembresia: false,
    preciosCirugia: null,
    // Orden pedido: primero la Dra. Dalilah Lara (mañana y después de las 5), luego el Dr. Mireles
    // (después de las 5). Precio, días y horas exactas por confirmar con el Dr. Parra.
    agenda: [
      {
        slug: "dra-dalilah-lara",
        especialidad: "Medicina general",
        enfoque: null,
        precio: 199,
        dias: [1, 2, 3, 4, 5, 6],
        desde: "08:00",
        hasta: "20:00",
        pausa: { desde: "13:00", hasta: "17:00" },
        duracion: 20,
      },
      {
        slug: "dr-edgar-daniel-mireles-medina",
        especialidad: "Medicina general",
        enfoque: null,
        precio: 199,
        dias: [1, 2, 3, 4, 5, 6],
        desde: "17:00",
        hasta: "20:00",
        duracion: 20,
      },
    ],
    especialistas: [],
    especialistasMas: {
      titulo: "¿Buscas un especialista?",
      texto: "La red Lymbika tiene especialistas en Star Médica y UME, en Juárez, y por videollamada. Dinos qué necesitas y te conectamos.",
    },
    correo: "lymbikagroup@gmail.com",
    estudiosImagen: null,
    buscador: true,
    presupuesto: true,
    // Pedido del Dr. Parra (21-dic-2026): distancia a los puentes, sobre todo Libre y Zaragoza.
    // Ruta en auto calculada con OSRM (OpenStreetMap) desde el lado de Juárez de cada puente hasta
    // Paseo de la Victoria y Tapioca (donde Maps pone el 9350): Libre 16.7 km/16 min, Zaragoza
    // 8.8 km/8 min, Paso del Norte 13.7 km/15 min, sin tráfico; los minutos se redondean hacia arriba.
    puentes: [
      { nombre: "Puente Libre (Córdova–Américas)", origen: "Puente Internacional Córdova de las Américas, Ciudad Juárez", km: 17, minutos: 20 },
      { nombre: "Puente Zaragoza–Ysleta", origen: "Puente Internacional Zaragoza, Ciudad Juárez", km: 9, minutos: 10 },
      { nombre: "Puente Paso del Norte (Santa Fe)", origen: "Puente Internacional Paso del Norte, Ciudad Juárez", km: 14, minutos: 20 },
    ],
    // Indexada desde el 21-dic-2026 (visto bueno en el chat): en el sitemap y /schedules redirige aquí.
    indexar: true,
  },
};
