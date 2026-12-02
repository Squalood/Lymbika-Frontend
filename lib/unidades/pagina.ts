import { getCatalogoSede } from "@/lib/strapi/catalogo-cirugias";

/**
 * Subsitios de las unidades en hospital (Star Médica y UME).
 *
 * Son el diseño del doctor (HTML + JS sin framework, con su propia hoja de estilos y
 * fotografías; versión vigente: `Star-Medica-concierge.html`, dic-2026, que sustituyó a la de
 * `unidades-lymbika.zip`), así que no pasan por el layout de Next: se sirven tal cual
 * desde un route handler para no mezclar su CSS con Tailwind ni cambiar el diseño. Su JS y CSS
 * viven en `public/unidades/`; aquí solo se arma el documento y se inyecta el catálogo de
 * cirugías de la sede, leído de Strapi en el servidor (caché 1 h, como el resto del sitio).
 */
type Unidad = {
  /** slug del hospital en Strapi */
  sede: string;
  nombre: string;
  /** marca en la barra superior (HTML de confianza, no viene de Strapi) */
  marca: string;
  dataUnit: "star" | "ume";
  scripts: string[];
  assets: Record<string, string>;
};

const UNIDADES: Record<string, Unidad> = {
  "star-medica": {
    sede: "star-medica",
    nombre: "Star Médica",
    marca: "<strong>Star Médica</strong>",
    dataUnit: "star",
    scripts: ["config.js", "app.js"],
    assets: { hero: "/unidades/fachada.jpg", team: "/unidades/equipo.jpg" },
  },
  ume: {
    sede: "ume",
    nombre: "UME",
    marca: '<strong>UM<span class="ume-accent">E</span></strong>',
    dataUnit: "ume",
    scripts: ["config.js", "ume.js", "app.js"],
    assets: { team: "/unidades/equipo.jpg" },
  },
};

/** JSON seguro dentro de <script>: sin "</script>" ni separadores de línea de JS. */
const SEPARADORES = new RegExp("[\\u2028\\u2029]", "g");
const jsonEnScript = (valor: unknown) =>
  JSON.stringify(valor)
    .replace(/</g, "\\u003c")
    .replace(SEPARADORES, (c) => "\\u" + c.charCodeAt(0).toString(16));

export async function paginaUnidad(clave: keyof typeof UNIDADES): Promise<Response> {
  const u = UNIDADES[clave];
  const catalogo = await getCatalogoSede(u.sede);
  const scripts = u.scripts.map((s) => `<script src="/unidades/${s}"></script>`).join("");

  const html = `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="description" content="Cirugías en Ciudad Juárez con Lymbika en ${u.nombre}. Busca tu procedimiento, prepara un presupuesto o solicita la revisión de tu póliza.">
<title>Cirugías en Ciudad Juárez | Lymbika en ${u.nombre}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;display=swap">
<link rel="stylesheet" href="/unidades/style.css">
</head>
<body data-unit="${u.dataUnit}">
<div class="demo"><div class="wrap"><a href="tel:911">Emergencias 911</a></div></div>
<header class="top"><div class="wrap"><a class="brand" href="#inicio" aria-label="${u.nombre} Ciudad Juárez y Lymbika, inicio">${u.marca} <i aria-hidden="true">|</i> <strong class="partner">Lymbika</strong> <small>Ciudad Juárez</small></a><nav aria-label="Navegación principal"></nav></div></header>
<main tabindex="-1"></main><noscript><p class="wrap">Activa JavaScript en tu navegador para usar las citas y cotizaciones.</p></noscript>
<aside class="advisor" aria-labelledby="advisor-title"><div class="wrap advisor-inner"><div><span class="eyebrow">Centro de atención presencial</span><h2 id="advisor-title">Farmacia Lymbika</h2><p>¿Prefieres hablar con alguien? Trae tu indicación de cirugía o tu póliza. Un asesor te ayuda a organizar el siguiente paso.</p><p class="pharm-address">Av. Paseo de la Victoria 9350, Partido Senecú<br>Ciudad Juárez, Chihuahua · C. P. 32545</p><a class="pharm-map" href="https://www.google.com/maps/search/?api=1&amp;query=Av.%20Paseo%20de%20la%20Victoria%209350%2C%20Partido%20Senec%C3%BA%2C%20Ciudad%20Ju%C3%A1rez%2C%20Chihuahua" target="_blank" rel="noopener">Cómo llegar ↗</a></div><div class="advisor-call"><strong>Atención para pacientes de ${u.nombre}</strong><p>Pregunta por el precio preferencial de tus medicamentos.</p><a class="action" href="tel:+526561100446">Llamar al 656 110 0446</a></div></div></aside>
<footer class="footer"><div class="wrap"><span><strong>Lymbika</strong> · Unidad Digital de Especialidades</span><span>Demostración privada de producto · Atención y agenda simuladas</span></div></footer>
<nav class="mobile-nav" aria-label="Navegación móvil"></nav>
<script>window.LYMBIKA_CATALOGO=${jsonEnScript({ sede: u.sede, ...catalogo })};const assets=${jsonEnScript(u.assets)};</script>
${scripts}
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
