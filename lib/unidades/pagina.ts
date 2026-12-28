import { getCatalogoSede, getPreciosSede, type CirugiaCatalogo, type DoctorUnidad, type PreciosUnidad } from "@/lib/strapi/catalogo-cirugias";
import { SITE_URL } from "@/lib/seo";

/**
 * Subsitios de las unidades en hospital (Star Médica y UME).
 *
 * Son el diseño del doctor (HTML + JS sin framework, con su propia hoja de estilos y
 * fotografías), así que no pasan por el layout de Next: se sirven tal cual desde un route
 * handler para no mezclar su CSS con Tailwind. Su JS y CSS viven en `public/unidades/`; aquí
 * se arma el documento, se inyecta el catálogo de cirugías de la sede (Strapi, caché 1 h) y
 * se pinta un HTML inicial completo (H1, foto, contacto y cirugías de la sede) para buscadores
 * y para quien abre la página sin JavaScript. `app.js` lo vuelve a pintar al cargar.
 *
 * Indexación: solo en lymbika.com. Previews de Amplify y localhost siguen con noindex.
 * Contacto: WhatsApp y llamada al 656 110 0446; el mensaje lleva solo la sede y el tipo de
 * solicitud (nada clínico) y lo envía la persona.
 */
type Unidad = {
  /** slug del hospital en Strapi */
  sede: string;
  ruta: string;
  nombre: string;
  /** marca en la barra superior (HTML de confianza, no viene de Strapi) */
  marca: string;
  dataUnit: "star" | "ume";
  scripts: string[];
  assets: Record<string, string>;
  /** foto principal del HTML inicial y de Open Graph */
  foto: string;
  fotoAlt: string;
  fotoIlustrativa: boolean;
  /**
   * Punto de atención de Lymbika DENTRO de este hospital. El consultorio 631 es de Star Médica (Dr.
   * Parra, 27-dic-2026: «para pacientes UME, es UME»). Sin dirección confirmada no se inventa: UME
   * dice que la atención es en UME y la llegada se acuerda por teléfono.
   */
  consultorio: { nombre: string; direccion: string; mapa: string } | null;
};

const UNIDADES: Record<string, Unidad> = {
  "star-medica": {
    sede: "star-medica",
    ruta: "/star-medica-juarez",
    nombre: "Star Médica",
    marca: "<strong>Star Médica</strong>",
    dataUnit: "star",
    scripts: ["config.js", "app.js"],
    assets: { hero: "/unidades/fachada.jpg", team: "/unidades/equipo.jpg" },
    foto: "/unidades/equipo.jpg",
    fotoAlt: "Equipo quirúrgico durante una intervención",
    fotoIlustrativa: false,
    consultorio: {
      nombre: "Consultorio 631, Torre Médica",
      direccion: "Torre Médica de Star Médica · Av. Paseo de la Victoria 4370, Partido Iglesias<br>Ciudad Juárez, Chihuahua · C. P. 32618",
      mapa: "https://www.google.com/maps/search/?api=1&amp;query=Star%20M%C3%A9dica%20Ciudad%20Ju%C3%A1rez%20Av.%20Paseo%20de%20la%20Victoria%204370",
    },
  },
  ume: {
    sede: "ume",
    ruta: "/ume-juarez",
    nombre: "UME",
    marca: '<strong>UM<span class="ume-accent">E</span></strong>',
    dataUnit: "ume",
    scripts: ["config.js", "ume.js", "app.js"],
    assets: { team: "/unidades/equipo.jpg" },
    foto: "/unidades/equipo.jpg",
    fotoAlt: "Equipo quirúrgico durante una intervención",
    fotoIlustrativa: true,
    consultorio: null,
  },
};

export const TELEFONO = "526561100446";
const TEL_VISIBLE = "656 110 0446";

/**
 * Acciones del concierge. El mismo texto usa `app.js` (ACCIONES). Antes de una cirugía todo
 * empieza por consulta, estudios o laboratorios; por eso van primero.
 */
export const ACCIONES: Array<[id: string, etiqueta: string, objetivo: string]> = [
  ["valoracion", "Agendar consulta", "agendar una consulta con el especialista"],
  ["estudios", "Estudios de imagen", "hacerme estudios de imagen antes de mi cirugía"],
  ["laboratorios", "Laboratorios", "hacerme laboratorios antes de mi cirugía"],
  ["costo", "Precio de mi cirugía", "conocer el precio de una cirugía"],
  ["seguro", "Usar mi seguro médico", "usar mi seguro médico para una cirugía"],
  ["asesor", "Hablar con un asistente de salud", "hablar con un asistente de salud"],
];

/** Aviso de publicidad de Lymbika ante COFEPRIS; el aviso de privacidad es el de lymbika.com. */
export const AVISO_COFEPRIS = "Aviso de publicidad COFEPRIS 2408022002A00006";

const pesos = (n: number) => "$" + n.toLocaleString("es-MX", { maximumFractionDigits: 0 }) + " MXN";

export const enlaceWhatsapp = (objetivo: string, nombre: string) =>
  `https://wa.me/${TELEFONO}?text=` +
  encodeURIComponent(`Hola, quiero ${objetivo} en ${nombre}, Ciudad Juárez.`);

/** JSON seguro dentro de <script>: sin "</script>" ni separadores de línea de JS. */
const SEPARADORES = new RegExp("[\\u2028\\u2029]", "g");
export const jsonEnScript = (valor: unknown) =>
  JSON.stringify(valor)
    .replace(/</g, "\\u003c")
    .replace(SEPARADORES, (c) => "\\u" + c.charCodeAt(0).toString(16));

export const html = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Producción = lymbika.com (con o sin www). Todo lo demás es preview o local. */
export function esProduccion(request?: Request) {
  if (process.env.LYMBIKA_UNIDADES_INDEXAR === "1") return true;
  if (!request) return false;
  const host = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
  return host === "lymbika.com" || host === "www.lymbika.com";
}

/** Cirugías de la sede agrupadas por especialidad, un renglón por procedimiento. */
function porEspecialidad(items: CirugiaCatalogo[], precios: PreciosUnidad) {
  const grupos = new Map<string, Map<string, { nombre: string; precio: number | null }>>();
  for (const c of items) {
    const esp = c.especialidad?.nombre?.trim() || "Otras cirugías";
    if (!grupos.has(esp)) grupos.set(esp, new Map());
    const id = c.grupo || c.clave;
    const precio = precios.cirugias[c.clave]?.precio ?? null;
    const previo = grupos.get(esp)!.get(id);
    if (!previo) grupos.get(esp)!.set(id, { nombre: c.paciente, precio });
    else if (precio !== null && (previo.precio === null || precio < previo.precio)) previo.precio = precio;
  }
  return [...grupos.entries()]
    .map(([esp, m]) => [esp, [...m.values()]] as const)
    // Neurocirugía es la especialidad principal: va primero.
    .sort((a, b) => esNeuro(b[0]) - esNeuro(a[0]) || a[0].localeCompare(b[0], "es"));
}

const esNeuro = (nombre: string) => (/neuro|columna/i.test(nombre) ? 1 : 0);

/** "Quién te atiende": médicos de la red en la sede, con enlace a su perfil en lymbika.com. */
function doctoresEstatico(u: Unidad, doctores: DoctorUnidad[]) {
  if (!doctores.length) return "";
  return `<section class="wrap doctors" aria-labelledby="doctores-titulo"><h2 id="doctores-titulo">Quién te atiende en ${u.nombre}</h2><div class="doctor-grid">${doctores
    .map(
      (d) =>
        `<a class="doctor-card" href="/doctor/${encodeURIComponent(d.slug)}"><img loading="lazy" src="${html(d.foto ?? "")}" alt="${html(d.nombre)}"><strong>${html(d.nombre)}</strong>${d.especialidad ? `<small>${html(d.especialidad)}</small>` : ""}</a>`
    )
    .join("")}</div></section>`;
}

function inicioEstatico(u: Unidad, items: CirugiaCatalogo[], precios: PreciosUnidad & { doctores: DoctorUnidad[] }) {
  const grupos = porEspecialidad(items, precios);
  const acciones = ACCIONES.map(
    ([id, etiqueta, objetivo], i) =>
      `<a class="concierge-action${i === 0 ? " primary" : ""}" data-goal="${id}" href="${html(enlaceWhatsapp(objetivo, u.nombre))}" target="_blank" rel="noopener noreferrer"><strong>${etiqueta}</strong></a>`
  ).join("");
  const lista = grupos.length
    ? `<section class="wrap seo-catalog" aria-labelledby="catalogo-titulo"><h2 id="catalogo-titulo">Cirugías que coordinamos en ${u.nombre}</h2><div class="seo-catalog-grid">${grupos
        .map(
          ([esp, nombres]) =>
            `<div><h3>${html(esp)}</h3><ul>${nombres.map((n) => `<li>${html(n.nombre)}${n.precio ? ` <small>desde ${pesos(n.precio)}</small>` : ""}</li>`).join("")}</ul></div>`
        )
        .join("")}</div><p class="small muted">¿Tu cirugía no aparece? Escríbenos o llama al ${TEL_VISIBLE} y revisamos si se puede realizar en ${u.nombre}.</p></section>`
    : "";
  return `<section class="editorial"><div class="wrap editorial-grid"><div class="editorial-copy"><h1><span class="kicker">Cirugías en ${u.nombre} · Ciudad Juárez</span>¿Qué cirugía <em>te indicaron?</em></h1><p>Precios en pesos, consulta con el especialista, estudios y laboratorios en ${u.nombre}. Un asistente de salud te acompaña.</p><div class="concierge-actions">${acciones}</div><p class="hero-call">Prefieres hablar: <a href="tel:+${TELEFONO}">llama al ${TEL_VISIBLE}</a></p></div><figure class="operating"><img src="${u.foto}" fetchpriority="high" alt="${u.fotoAlt}">${u.fotoIlustrativa ? "<figcaption>Imagen ilustrativa</figcaption>" : ""}</figure></div></section>${doctoresEstatico(u, precios.doctores)}${lista}`;
}

function datosEstructurados(u: Unidad, items: CirugiaCatalogo[]) {
  const url = SITE_URL + u.ruta;
  const nombres = [...new Set(items.map((c) => c.paciente))];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "MedicalBusiness",
        "@id": url + "#lymbika",
        name: `Lymbika en ${u.nombre} Ciudad Juárez`,
        description: `Coordinación de cirugías en ${u.nombre}, Ciudad Juárez: precio en pesos, consulta, estudios, laboratorios y seguro médico.`,
        url,
        telephone: "+" + TELEFONO,
        image: SITE_URL + u.foto,
        areaServed: { "@type": "City", name: "Ciudad Juárez" },
        parentOrganization: { "@type": "Organization", name: "Lymbika", url: SITE_URL },
        availableService: nombres.map((name) => ({ "@type": "MedicalProcedure", name })),
      },
      {
        "@type": "WebPage",
        "@id": url,
        url,
        name: `Cirugías en ${u.nombre} Ciudad Juárez | Lymbika`,
        inLanguage: "es-MX",
        about: { "@id": url + "#lymbika" },
      },
    ],
  };
}

function atencionPresencial(u: Unidad) {
  const c = u.consultorio;
  const sede = c
    ? `<span class="eyebrow">Atención presencial de Lymbika</span><h2 id="advisor-title">${c.nombre}</h2><p>¿Prefieres hablar con alguien en persona? Trae tu indicación de cirugía, tus estudios o tu póliza. Un asistente de salud te ayuda a organizar el siguiente paso.</p><p class="pharm-address">${c.direccion}</p><a class="pharm-map" href="${c.mapa}" target="_blank" rel="noopener">Cómo llegar ↗</a>`
    : `<span class="eyebrow">Tu atención</span><h2 id="advisor-title">Te atendemos en ${u.nombre}</h2><p>Tu atención se coordina en ${u.nombre}, Ciudad Juárez. Llámanos con tu indicación de cirugía, tus estudios o tu póliza a la mano y te decimos a dónde llegar y con quién.</p>`;
  return `<aside class="advisor" aria-labelledby="advisor-title"><div class="wrap advisor-inner"><div>${sede}</div><div class="advisor-call"><strong>Antes de ir, llámanos</strong><p>Así te recibe un asistente de salud y no esperas.</p><a class="action" href="tel:+${TELEFONO}">Llamar al ${TEL_VISIBLE}</a></div></div></aside>`;
}

/** Regreso a Lymbika, siempre visible arriba: la unidad vive fuera del layout y no tenía salida. */
const REGRESO = `<nav class="volver-lymbika" aria-label="Lymbika"><div class="wrap"><a href="/">← Volver a Lymbika</a><a href="/hospitals">Ver otros hospitales</a></div></nav>`;

export async function paginaUnidad(clave: keyof typeof UNIDADES, request?: Request): Promise<Response> {
  const u = UNIDADES[clave];
  const sede = await getCatalogoSede(u.sede);
  // Nefrología se ofrece aparte (consulta renal, hemodiálisis u otro), no en la lista de cirugías.
  const propias = sede.items.filter((c) => c.especialidad?.slug !== "nefrologia");
  const { agregadas, ...precios } = await getPreciosSede(u.sede, propias);
  // Lo que lymbika.com ofrece en la sede y aún no está en catalogo-cirugia va al final del catálogo.
  const catalogo = { ...sede, items: [...propias, ...agregadas] };
  const scripts = u.scripts.map((s) => `<script src="/unidades/${s}"></script>`).join("");
  const indexar = esProduccion(request);
  const url = SITE_URL + u.ruta;
  const titulo = `Cirugías en ${u.nombre} Ciudad Juárez: costo, seguro y valoración | Lymbika`;
  const descripcion = `¿Qué cirugía te indicaron? Precio en pesos de tu cirugía en ${u.nombre}, Ciudad Juárez, consulta con el especialista, estudios, laboratorios y seguro médico. WhatsApp o llamada al ${TEL_VISIBLE}.`;

  const documento = `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="${indexar ? "index,follow,max-image-preview:large" : "noindex,nofollow"}">
<title>${titulo}</title>
<meta name="description" content="${html(descripcion)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_MX">
<meta property="og:site_name" content="Lymbika">
<meta property="og:title" content="${html(titulo)}">
<meta property="og:description" content="${html(descripcion)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}${u.foto}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;display=swap">
<link rel="preload" as="image" href="${u.foto}">
<link rel="stylesheet" href="/unidades/style.css">
<script type="application/ld+json">${jsonEnScript(datosEstructurados(u, catalogo.items))}</script>
</head>
<body data-unit="${u.dataUnit}">
${REGRESO}
<div class="alert-bar"><div class="wrap"><span>¿Es una emergencia?</span><a href="tel:911">Llama al 911</a></div></div>
<header class="top"><div class="wrap"><a class="brand" href="#inicio" aria-label="${u.nombre} Ciudad Juárez y Lymbika, inicio">${u.marca} <i aria-hidden="true">|</i> <strong class="partner">Lymbika</strong> <small>Ciudad Juárez</small></a><nav aria-label="Navegación principal"></nav><a class="top-call" href="tel:+${TELEFONO}">${TEL_VISIBLE}</a></div></header>
<main tabindex="-1">${inicioEstatico(u, catalogo.items, precios)}</main>
${atencionPresencial(u)}
<p class="pharmacy-note"><span class="wrap"><strong>Farmacia Lymbika</strong> · Precio preferencial en tus medicamentos para pacientes de ${u.nombre} · Av. Paseo de la Victoria 9350, Partido Senecú · <a href="https://www.google.com/maps/search/?api=1&amp;query=Farmacia%20Lymbika%20Av.%20Paseo%20de%20la%20Victoria%209350%20Ciudad%20Ju%C3%A1rez" target="_blank" rel="noopener">Cómo llegar</a></span></p>
<footer class="footer"><div class="wrap"><span><strong>Lymbika</strong> · Coordinación quirúrgica en ${u.nombre}, Ciudad Juárez</span><span>Precios en pesos mexicanos (MXN), sujetos a valoración médica y a confirmación del hospital.</span><span class="legal">${AVISO_COFEPRIS} · <a href="/privacidad">Aviso de privacidad</a></span></div></footer>
<nav class="mobile-cta" aria-label="Contacto rápido"><a class="mobile-cta-wa" href="${html(enlaceWhatsapp("agendar una consulta con el especialista", u.nombre))}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a class="mobile-cta-call" href="tel:+${TELEFONO}">Llamar</a></nav>
<script>window.LYMBIKA_CATALOGO=${jsonEnScript({ sede: u.sede, ...catalogo, precios })};const assets=${jsonEnScript(u.assets)};</script>
${scripts}
</body>
</html>`;

  const headers: Record<string, string> = { "Content-Type": "text/html; charset=utf-8" };
  if (!indexar) headers["X-Robots-Tag"] = "noindex, nofollow";
  return new Response(documento, { headers });
}
