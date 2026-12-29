import { rutaCotizar, unidadDigital } from "@/lib/hospitales-red";
import { getProductosPorSlug, type ProductoDeFarmacia } from "@/lib/strapi/products";
import { getCirugiasDestacadas, getCirugiasPorSlug } from "@/lib/strapi/cirugias-destacadas";
import { getSiteConfig } from "@/lib/strapi/pages";
import { getAgendaDoctor, getDoctorBySlug, type BloqueHorario } from "@/lib/strapi/doctors";
import { getEspecialistasRed, type DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import { MAX_MESES, mensualidadMinima } from "@/lib/financiamiento";
import type { FeaturedSurgeryType } from "@/lib/featured-surgeries";
import { urlImagen } from "@/lib/media";
import { SITE_URL } from "@/lib/seo";
import { AVISO_COFEPRIS, esProduccion, html, jsonEnScript } from "./pagina";
import { FARMACIAS, type DoctorAgenda, type Especialista, type Farmacia } from "./farmacias";
import type { Estudio } from "./estudios-imagen";
import { especialidadDe, motivosDe, normal } from "@/lib/especialidades";

/**
 * Landing de un nodo de farmacia (R+C Farma, después Farmacia Lymbika Juárez). Mismo esquema
 * que los subsitios de Star y UME: documento propio fuera del layout de Next, servido por un
 * route handler, con su hoja `public/unidades/farmacia.css`. Todo se pinta aquí, en el servidor;
 * el único JavaScript es la guía (`public/unidades/farmacia-guia.js`): al tocar un botón con
 * `data-guia` hace 2 preguntas cortas y arma el mensaje antes de abrir WhatsApp. Sin
 * JavaScript, cada botón sigue siendo un enlace directo a WhatsApp.
 *
 * Reglas sanitarias que se hacen cumplir en código (no solo en la lista curada):
 * - Con precio solo se anuncian productos de venta libre o herbolarios, con "Consulte a su
 *   médico". Se descarta todo lo que en Strapi tenga receta (o no lo diga), un principio
 *   activo antibiótico, o sea de la categoría "especiales".
 * - Los de receta van por "Surte tu receta" (foto por WhatsApp), sin marca ni precio.
 * - La membresía solo muestra su precio anual si la farmacia lo configura (`preciosMembresia`).
 *   El precio de producto es `priceMember`, que en el nodo es el precio para todos (ver
 *   `precioNodo`).
 *
 * Contacto: todo abre WhatsApp con el mensaje escrito (tipo de solicitud y lo que el paciente
 * elige en la guía: para quién, cuándo, especialidad; nunca síntomas ni diagnósticos) o llama
 * al teléfono de la farmacia.
 */

const MAXIMO_PRODUCTOS = 12;
const MAXIMO_CIRUGIAS = 6;
const CATEGORIAS_FUERA = new Set(["especiales"]);

const pesos = (n: number) =>
  "$" + n.toLocaleString("es-MX", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });

const whatsapp = (f: Farmacia, mensaje: string) =>
  `https://wa.me/${f.whatsapp}?text=` + encodeURIComponent(`Hola, ${saludo(f)}. ${mensaje}`);

/** A quién saluda el mensaje: con `centro`, el origen de la solicitud (aunque se atienda en otra sede). */
const saludo = (f: Farmacia) => f.centro?.origen ?? f.nombre;

const comoLlegar = (f: Farmacia) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(f.mapa);
const rutaDesde = (origen: string, f: Farmacia) =>
  "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=" + encodeURIComponent(origen) + "&destination=" + encodeURIComponent(f.mapa);

// ── Lymbika Centro de Atención (centro) ────────────────────────────────────────
// MOTIVOS, ESPECIALIDAD_LEGIBLE y sus ayudas viven en lib/especialidades.ts (las usa también la home).

/** Especialidades quirúrgicas: van primero en el centro (Dr. Parra: «prioricemos cirugías»). */
const QUIRURGICA = /cirug|neuroc|traumat|ortop|urolog|otorrino|gineco|bariat/i;
/** Quirúrgicas primero, sin cambiar el orden dentro de cada grupo (curados antes que los extra). */
const cirugiaPrimero = (lista: DoctorUnidad[]) =>
  lista.map((d, i) => ({ d, i, q: QUIRURGICA.test(d.especialidad ?? "") ? 0 : 1 })).sort((a, b) => a.q - b.q || a.i - b.i).map((x) => x.d);

/** «Star Medica 913» → «Torre Médica Star Médica · cons. 913»; otra ubicación tal cual. */
function sedeDe(ubicacion: string | null | undefined, ciudad: string) {
  if (!ubicacion) return ciudad;
  const star = /star\s*m[eé]dica/i.test(ubicacion);
  // «Ciudad Juarez», «Cd. Juárez», «Ciudad Juarez, Chih.» → la ciudad bien escrita.
  if (!star) return /^(ciudad|cd\.?)\s*ju[aá]rez[\s,.]*(chih\.?|chihuahua)?\.?$/i.test(ubicacion.trim()) ? ciudad : ubicacion;
  const cons = ubicacion.match(/\b(\d{3,4})\b/);
  return `Torre Médica Star Médica${cons ? ` · cons. ${cons[1]}` : ""}`;
}

const sello = (tipo: "aqui" | "red") =>
  tipo === "aqui" ? `<span class="etiqueta etiqueta-aqui">Aquí en el centro</span>` : `<span class="etiqueta etiqueta-red">Red Lymbika</span>`;

/** «¿Qué necesitas hoy?» del inicio: cuatro acciones que abren su guía o llevan a su sección. */
function accionesCentro(f: Farmacia, doctores: DoctorResuelto[], red: DoctorUnidad[]) {
  const especialidades = new Set(red.map((d) => especialidadDe(d.especialidad)).filter(Boolean)).size;
  const items: Array<{ id: string; ico: string; titulo: string; detalle: string; guia?: string; href: string }> = [
    { id: "consulta", ico: "calendario", titulo: "Agendar consulta", detalle: f.precioConsulta ? `${pesos(f.precioConsulta)} · aquí, eliges día y hora` : "Aquí, eliges día y hora", guia: doctores.length > 1 ? "citas" : doctores.length ? "cita-0" : "consulta", href: whatsapp(f, "Quiero agendar una consulta médica.") },
    { id: "especialista", ico: "especialista", titulo: "Encontrar un especialista", detalle: red.length ? `${red.length} especialistas · ${especialidades} especialidades` : "De la red Lymbika", href: "#especialistas" },
    { id: "estudios", ico: "estudios", titulo: "Cotizar estudios", detalle: "Laboratorio, ultrasonido, tomografía…", guia: "estudios", href: whatsapp(f, "Quiero cotizar estudios.") },
    { id: "cirugia", ico: "cirugia", titulo: "Cotizar una cirugía", detalle: "Precio, hospital y financiamiento", guia: "cirugia", href: whatsapp(f, "Quiero cotizar una cirugía.") },
  ];
  return `<p class="necesitas">¿Qué necesitas hoy?</p><div class="ganchos ganchos-centro">${items
    .map((x) => `<a class="gancho g-${x.id}" href="${html(x.href)}"${x.guia ? `${conGuia(x.guia)} target="_blank" rel="noopener noreferrer"` : ""}>${icono(x.ico)}<strong>${x.titulo}</strong><small>${html(x.detalle)}</small></a>`)
    .join("")}</div>`;
}

/** Especialistas de la red con foto, para qué se consultan, sede, precio y «Solicitar cita». */
function seccionEspecialistas(f: Farmacia, red: DoctorUnidad[]) {
  if (!f.centro || !red.length) return "";
  const especialidades = [...new Set(red.map((d) => especialidadDe(d.especialidad)).filter((e): e is string => !!e))];
  const VISIBLES = 4;
  const tarjetas = red
    .map((d, i) => {
      const esp = especialidadDe(d.especialidad);
      const motivos = motivosDe(d.especialidad);
      const sede = sedeDe(d.ubicacion, f.ciudad);
      const cuando = [d.dias, d.horario].filter(Boolean).join(" · ");
      const buscar = normal([d.nombre, esp, d.especialidad, motivos].filter(Boolean).join(" "));
      return `<article class="esp-card${i >= VISIBLES ? " esp-mas" : ""}" data-esp="${html(esp ?? "")}" data-buscar="${html(buscar)}">
<img class="esp-foto" loading="lazy" src="${html(d.foto ?? "")}" alt="${html(d.nombre)}"${d.encuadre ? ` style="object-position:${html(d.encuadre)}"` : ""}>
<div class="esp-info"><p class="esp-esp">${html(esp ?? "Especialista")}</p><h3>${html(d.nombre)}</h3>${motivos ? `<p class="esp-motivos">${html(motivos)}</p>` : ""}
<ul class="doctor-datos"><li>${icono("ubicacion")}<span>${html(sede)}</span></li>${cuando ? `<li>${icono("reloj")}<span>${html(cuando)}</span></li>` : ""}</ul></div>
<div class="esp-pie">${d.precio ? `<p class="esp-precio"><small>Consulta</small>${pesos(d.precio)}</p>` : ""}<a class="boton" href="${html(whatsapp(f, `Quiero una cita con ${d.nombre} (${esp ?? "especialista"}).`))}"${conGuia(`red-${i}`)} target="_blank" rel="noopener noreferrer">Solicitar cita</a></div>
</article>`;
    })
    .join("");
  return `<section class="seccion red-esp" id="especialistas" aria-labelledby="esp-titulo"><div class="wrap">
<div class="encabezado"><div><p class="kicker">Especialistas ${sello("red")}</p><h2 id="esp-titulo">Tu especialista, <em>sin vueltas</em>.</h2></div><p class="leyenda">Pide tu cita aquí aunque te atienda en otro consultorio: te confirmamos día, hora y lugar.</p></div>
<div class="red-buscar" hidden><label class="sr" for="red-q">Busca por especialidad o necesidad</label>${icono("buscar")}<input id="red-q" type="search" placeholder="Busca: rodilla, embarazo, próstata, columna…" autocomplete="off" maxlength="40"></div>
<div class="red-filtros" role="group" aria-label="Especialidades"><button type="button" data-filtro="" aria-pressed="true">Todas</button>${especialidades.map((e) => `<button type="button" data-filtro="${html(e)}" aria-pressed="false">${html(e)}</button>`).join("")}</div>
<div class="esp-grid">${tarjetas}</div>${red.length > VISIBLES ? `<button type="button" class="esp-ver" hidden>Ver los ${red.length} especialistas</button>` : ""}
<p class="red-vacio" hidden>No encontramos esa búsqueda. <a href="${html(whatsapp(f, "Busco un especialista."))}"${conGuia("especialista")} target="_blank" rel="noopener noreferrer">Dinos qué necesitas y te buscamos especialista →</a></p>
<p class="nota">Consultas en los consultorios de cada especialista (la mayoría en Torre Médica Star Médica). Precio de consulta publicado en su perfil de Lymbika.</p>
</div></section>`;
}

/** Estudios y diagnóstico: se cotizan con la orden médica; se hacen con proveedores de la red. */
function seccionDiagnostico(f: Farmacia) {
  if (!f.centro?.estudios.length) return "";
  return `<section class="seccion diag" id="estudios" aria-labelledby="diag-titulo"><div class="wrap">
<p class="kicker">Estudios y diagnóstico ${sello("red")}</p>
<h2 id="diag-titulo">Cotiza tus estudios <em>en un mensaje</em>.</h2>
<div class="orden-card">${icono("receta")}<div><strong>¿Ya tienes una orden médica?</strong><span>Te ayudamos a cotizar tus estudios: mándanos la foto y te decimos el precio y dónde se realiza cada uno.</span></div><a class="boton" href="${html(whatsapp(f, "Tengo una orden médica de estudios; les mando la foto."))}"${conGuia("orden")} target="_blank" rel="noopener noreferrer">Mandar mi orden</a></div>
<ul class="diag-lista">${f.centro.estudios
    .map((t) => `<li><a href="${html(whatsapp(f, `Quiero cotizar: ${t}.`))}"${conGuia("estudios")} data-guia-mensaje="${html(`Quiero cotizar: ${t}.`)}" target="_blank" rel="noopener noreferrer">${icono("estudios")}<span>${html(t)}</span><b>Cotizar →</b></a></li>`)
    .join("")}</ul>
<p class="nota">Se realizan con laboratorios y gabinetes de la red Lymbika en ${html(f.ciudad)}. Antes de agendar te confirmamos el lugar y el precio de cada estudio.</p>
</div></section>`;
}

/** Salud empresarial (secundaria): propuesta para empresas y maquiladoras. */
function seccionEmpresas(f: Farmacia) {
  if (!f.centro?.empresas) return "";
  return `<section class="seccion empresas" aria-labelledby="emp-titulo"><div class="wrap"><div class="empresas-card">
<div><p class="kicker">Salud empresarial</p><h2 id="emp-titulo">¿Buscas atención médica para tus colaboradores?</h2><p>Para empresas, maquiladoras y corporativos de ${html(f.ciudad)}: consulta, especialistas, estudios y cirugías para tu equipo, con un solo contacto.</p></div>
<a class="boton" href="${html(whatsapp(f, "Busco una propuesta de salud para los colaboradores de mi empresa."))}"${conGuia("empresa")} target="_blank" rel="noopener noreferrer">Solicitar propuesta empresarial</a>
</div></div></section>`;
}

/** Cuatro caminos de la cirugía (centro): cotización, valoración, catálogo de procedimientos, asesor. */
function accionesCirugia(f: Farmacia, asesor: string) {
  const items = [
    { titulo: "Solicitar una cotización", detalle: "Precio cerrado antes de operarte", href: whatsapp(f, "Quiero cotizar una cirugía."), guia: "cirugia" },
    { titulo: "Agendar una valoración", detalle: "Se descuenta del precio de tu cirugía", href: whatsapp(f, "Quiero agendar una valoración con cirujano."), guia: "valoracion" },
    { titulo: "Explorar procedimientos", detalle: "Catálogo con precios en Star Médica", href: "/star-medica-juarez", guia: "" },
    { titulo: "Hablar con un asesor médico", detalle: "Por WhatsApp o llamada", href: asesor, guia: "" },
  ];
  return `<div class="cx-acciones">${items
    .map((x) => `<a href="${html(x.href)}"${x.guia ? conGuia(x.guia) : ""}${x.href.startsWith("/") ? "" : ` target="_blank" rel="noopener noreferrer"`}><strong>${x.titulo}</strong><small>${x.detalle}</small><b aria-hidden="true">→</b></a>`)
    .join("")}</div>`;
}

/** Tres pasos de la cirugía (enfoqueCirugia): valoración que se descuenta, precio cerrado, hospital. */
function pasosCirugia(f: Farmacia) {
  const ec = f.enfoqueCirugia;
  if (!ec) return "";
  // Con `centro` los cuatro caminos (accionesCirugia) ya dicen esto: queda solo la línea en inglés.
  if (f.centro) return ec.ingles ? `<p class="ingles" lang="en">${html(ec.ingles)}</p>` : "";
  const pasos: [string, string][] = [
    ["Valoración con cirujano", "Se descuenta del precio de tu cirugía."],
    ["Precio cerrado", "Sabes cuánto pagas antes de operarte."],
    ["Tu hospital", f.hospitales.length ? `En ${lista(f.hospitales.map((h) => html(h.nombre)))}.` : "En un hospital de la red Lymbika."],
  ];
  return `<ol class="pasos-cirugia">${pasos.map(([t, d], i) => `<li><b>${i + 1}</b><span><strong>${html(t)}</strong>${d}</span></li>`).join("")}</ol>${ec.ingles ? `<p class="ingles" lang="en">${html(ec.ingles)}</p>` : ""}`;
}

/** Puentes internacionales con su ruta en Maps (Farmacia Lymbika, 21-dic-2026). */
function puentes(f: Farmacia) {
  if (!f.puentes?.length) return "";
  const filas = f.puentes
    .map((p) => `<li><span><strong>${html(p.nombre)}</strong>${p.minutos ? `<small>${p.km ? `${p.km} km · ` : ""}≈ ${p.minutos} min en auto</small>` : ""}</span><a class="enlace" href="${html(rutaDesde(p.origen, f))}" target="_blank" rel="noopener noreferrer">Ruta desde el puente →</a></li>`)
    .join("");
  return `<div class="puentes"><p class="puentes-titulo">¿Vienes de El Paso? Desde los puentes</p>${f.enfoqueCirugia?.ingles ? `<p class="puentes-ingles" lang="en">${html(f.enfoqueCirugia.ingles)}</p>` : ""}<ul>${filas}</ul>${f.puentes.some((p) => p.minutos) ? `<p class="puentes-nota">Tiempo aproximado ya en Juárez, sin contar la fila del puente.</p>` : ""}</div>`;
}

/** Se puede anunciar con precio: venta libre (dicho explícitamente) y sin antibiótico. */
export function anunciable(p: ProductoDeFarmacia) {
  if (p.conReceta !== false) return false;
  if (p.category?.slug && CATEGORIAS_FUERA.has(p.category.slug)) return false;
  if (/antibi/i.test(p.tipo ?? "")) return false;
  return !(p.composicion ?? []).some((c) => c.principioActivo?.esAntibiotico);
}

/**
 * Precio del nodo: `priceMember` del producto (precio proveedor), que en la farmacia paga
 * cualquier cliente, sin membresía (decisión del Dr. Parra, 8-dic-2026). Por eso se muestra
 * como el precio de la farmacia, sin llamarlo "de miembro". Si falta, el de la tienda.
 */
export const precioNodo = (p: ProductoDeFarmacia) => (p.priceMember > 0 ? p.priceMember : p.price);

/** Los más sorprendentes primero: mayor diferencia entre el precio del nodo y el de la tienda. */
function seleccion(f: Farmacia, productos: ProductoDeFarmacia[]) {
  const orden = new Map(f.productos.map((s, i) => [s, i]));
  return productos
    .filter((p) => anunciable(p) && precioNodo(p) > 0 && p.images?.[0]?.url)
    .sort((a, b) => {
      const ahorro = (p: ProductoDeFarmacia) => 1 - precioNodo(p) / (p.price || precioNodo(p));
      return ahorro(b) - ahorro(a) || (orden.get(a.slug) ?? 0) - (orden.get(b.slug) ?? 0);
    })
    .slice(0, MAXIMO_PRODUCTOS);
}

// ── Guía antes de WhatsApp ──────────────────────────────────────────────────────
/**
 * `tipo`: en lugar de anotar una frase, sigue con la guía de ese tipo ("¿Qué necesitas?").
 * `direccion`: al elegirla, el último paso pide la dirección (enfermería a domicilio).
 */
/** `detalle`: segunda línea en chico (precio o para qué sirve); con ella la opción va como tarjeta. */
type Opcion = { etiqueta: string; frase: string; tipo?: string; direccion?: boolean; detalle?: string };
/**
 * Pregunta de la guía. Las de cita se calculan en el navegador con la fecha del paciente:
 * `dinamica: "dia"` (próximos días de `dias`) y `"hora"` (horarios entre `desde` y `hasta`).
 */
type Pregunta =
  | { texto: string; opciones: Opcion[] }
  | { texto: string; dinamica: "dia"; dias: number[]; hasta: string; duracion: number }
  | { texto: string; dinamica: "hora"; desde: string; hasta: string; duracion: number; pausa?: { desde: string; hasta: string } };

/** Doctor de la agenda con su ficha de Strapi ya resuelta. */
type DoctorResuelto = DoctorAgenda & { bloques: BloqueHorario[]; nombre: string; foto: string | null; cedula: string | null };
/**
 * `reserva`: la guía de cita con un doctor de la agenda aparta la hora en línea en vez de solo armar
 * el WhatsApp; las horas ya apartadas no se ofrecen (ver `farmacia-guia.js`).
 */
export type PasoGuia = { titulo: string; mensaje: string; preguntas: Pregunta[]; reserva?: { doctor: string; nombre: string; duracion: number } };

const op = (etiqueta: string, frase: string): Opcion => ({ etiqueta, frase });
const CUANDO = (texto: string, frase: string): Pregunta => ({
  texto,
  opciones: [op("Hoy", `${frase} hoy.`), op("Mañana", `${frase} mañana.`), op("Otro día", `${frase} otro día; ¿qué horarios tienen?`)],
});

/**
 * Lo que pregunta la guía por cada tipo de solicitud. Solo datos para atender rápido (para
 * quién, cuándo, si ya tiene orden o receta, especialidad); nada de síntomas: el mensaje viaja
 * en la URL de WhatsApp.
 */
/**
 * Menú de «¿En qué te ayudamos?» (19-dic-2026, Dr. Parra): corto, sin nombres de doctor y con lo
 * que el paciente busca de verdad. Una sola «Cita médica» (con doctor en agenda va directo a día y
 * hora; si hay más de uno, cada especialidad aparte), Farmacia, medicamentos de alta especialidad,
 * estudios de imagen y laboratorio por separado. Cada opción lleva en chico su precio o para qué es.
 */
function menuInicio(f: Farmacia, doctores: DoctorResuelto[], especialistas: Especialista[]): Opcion[] {
  // Lymbika Centro de Atención: «¿Qué necesitas resolver hoy?» con lo que el paciente dice.
  if (f.centro)
    return [
      { etiqueta: "Necesito consultar a un médico", detalle: f.precioConsulta ? `Consulta ${pesos(f.precioConsulta)} aquí` : "Aquí en el centro", frase: "", tipo: doctores.length > 1 ? "citas" : doctores.length ? "cita-0" : "consulta" },
      { etiqueta: "Busco un especialista", detalle: "Te decimos con quién y cuándo", frase: "", tipo: "especialista" },
      { etiqueta: "Tengo una orden de estudios", detalle: "Te la cotizamos", frase: "", tipo: "orden" },
      { etiqueta: "Me recomendaron una cirugía", detalle: "Precio, hospital y valoración", frase: "", tipo: "cirugia" },
      { etiqueta: "Necesito medicamentos", detalle: "Surte tu receta o pide precio", frase: "", tipo: "receta" },
      { etiqueta: "Quiero opciones de financiamiento", detalle: `Con tarjeta, hasta ${MAX_MESES} meses`, frase: "", tipo: "financiamiento" },
    ];
  const precioCita = (p: number | null) => (p ? `${pesos(p)} · eliges día y hora` : "Eliges día y hora");
  const citas: Opcion[] = doctores.length
    ? doctores.map((d, i) => ({ etiqueta: doctores.length === 1 ? "Cita médica" : doctores.filter((x) => x.especialidad === d.especialidad).length > 1 ? `Cita con ${d.nombre}` : `Cita de ${d.especialidad.toLowerCase()}`, detalle: precioCita(d.precio ?? f.precioConsulta), frase: "", tipo: `cita-${i}` }))
    : [{ etiqueta: "Consulta médica", detalle: f.precioConsulta ? `${pesos(f.precioConsulta)} · junto a la farmacia` : "Junto a la farmacia", frase: "", tipo: "consulta" }];
  const ei = f.estudiosImagen?.grupos.length ? precioEstudio(Math.min(...f.estudiosImagen.grupos.flatMap((g) => g.estudios.map((e) => e.precio)))) : null;
  return [
    ...citas,
    { etiqueta: "Farmacia", detalle: "Surte tu receta o pide precio", frase: "", tipo: "receta" },
    { etiqueta: "Estudios de imagen", detalle: ei ? `Desde ${pesos(ei)} · ultrasonido, rayos X` : "Ultrasonido, rayos X y más", frase: "", tipo: "estudios" },
    { etiqueta: "Laboratorio", detalle: "Sangre, orina y más", frase: "", tipo: "laboratorio" },
    { etiqueta: "Alta especialidad", detalle: "Medicamentos con receta de tu especialista", frase: "", tipo: "alta-especialidad" },
    { etiqueta: "Especialista", detalle: especialistas.length ? `${especialistas.length} especialidades aquí` : "De la red Lymbika", frase: "", tipo: "especialista" },
    { etiqueta: "Enfermería", detalle: f.enfermeriaDomicilio ? `A domicilio · ${pesos(f.enfermeriaDomicilio)}` : "En el consultorio", frase: "", tipo: "enfermeria" },
    { etiqueta: "Cirugía", detalle: "Precio y hospital", frase: "", tipo: "cirugia" },
  ];
}

export function guia(f: Farmacia, membresia: string, doctores: DoctorResuelto[] = [], especialistas: Especialista[] = [], red: DoctorUnidad[] = []): Record<string, PasoGuia> {
  const deRed = [...new Set(red.map((d) => especialidadDe(d.especialidad)).filter((e): e is string => !!e))];
  const especialidades = f.centro && deRed.length ? deRed : [...f.especialidades.quirurgicas, ...f.especialidades.otras];
  const g: Record<string, PasoGuia> = {
    inicio: {
      titulo: f.centro ? "¿Qué necesitas resolver hoy?" : "¿En qué te ayudamos?",
      mensaje: "",
      preguntas: [
        {
          texto: f.centro ? "Elige y un asistente de nuestro equipo te ayuda" : "¿Qué necesitas?",
          opciones: menuInicio(f, doctores, especialistas),
        },
      ],
    },
    consulta: {
      titulo: f.precioConsulta ? `Consulta médica · ${pesos(f.precioConsulta)}` : "Consulta médica",
      mensaje: "Quiero una consulta médica general.",
      preguntas: [
        { texto: "¿Para quién es la consulta?", opciones: [op("Para mí", "Es para mí."), op("Para un familiar", "Es para un familiar."), op("Para un niño o niña", "Es para un niño o niña.")] },
        CUANDO("¿Cuándo te gustaría venir?", "Me gustaría ir"),
      ],
    },
    receta: {
      titulo: "Farmacia",
      mensaje: "Quiero preguntar por mis medicamentos.",
      preguntas: [
        { texto: "¿Tienes receta?", opciones: [op("Sí, les mando la foto", "Tengo receta; les mando la foto."), op("Sí, la llevo en papel", "Tengo receta en papel; la llevo a la farmacia."), op("No, pregunto por uno", "No tengo receta; quiero preguntar por un medicamento.")] },
        { texto: "¿Para cuándo los necesitas?", opciones: [op("Hoy", "Los necesito hoy."), op("Esta semana", "Los necesito esta semana."), op("Solo quiero el precio", "Por ahora solo quiero el precio.")] },
      ],
    },
    estudios: {
      titulo: f.centro ? "Cotizar estudios" : "Estudios de imagen",
      mensaje: f.centro ? "Quiero cotizar estudios." : "Quiero hacerme un estudio de imagen.",
      preguntas: [
        { texto: "¿Ya tienes la orden de tu médico?", opciones: [op("Sí, ya la tengo", "Ya tengo la orden de mi médico."), op("Todavía no", "Todavía no tengo orden; quizá necesito consulta primero.")] },
        { texto: "¿Qué buscas?", opciones: [op("Agendar lo antes posible", "Quiero agendar lo antes posible."), op("Solo precios", "Por ahora solo quiero precios.")] },
      ],
    },
    laboratorio: {
      titulo: "Laboratorio",
      mensaje: "Quiero hacerme análisis de laboratorio.",
      preguntas: [
        { texto: "¿Ya tienes la orden de tu médico?", opciones: [op("Sí, les mando la foto", "Tengo la orden; les mando la foto."), op("Sí, la llevo en papel", "Tengo la orden en papel."), op("Todavía no", "Todavía no tengo orden; quizá necesito consulta primero.")] },
        { texto: "¿Qué buscas?", opciones: [op("Agendar la toma de muestra", "Quiero agendar la toma de muestra."), op("Solo precios", "Por ahora solo quiero precios.")] },
      ],
    },
    "alta-especialidad": {
      titulo: "Medicamentos de alta especialidad",
      mensaje: "Busco un medicamento de alta especialidad.",
      preguntas: [
        { texto: "¿Tienes la receta de tu especialista?", opciones: [op("Sí, les mando la foto", "Tengo la receta de mi especialista; les mando la foto."), op("Sí, en papel", "Tengo la receta en papel."), op("Todavía no", "Todavía no tengo la receta.")] },
        { texto: "¿Qué necesitas?", opciones: [op("Precio y disponibilidad", "Quiero precio y disponibilidad."), op("Surtirlo cada mes", "Lo necesito surtir cada mes."), op("Es urgente", "Lo necesito con urgencia.")] },
      ],
    },
    especialista: {
      titulo: "Especialista de la red Lymbika",
      mensaje: "Busco un especialista.",
      preguntas: [
        { texto: "¿Qué especialidad buscas?", opciones: [...especialidades.map((e) => op(e, `La especialidad: ${e}.`)), op("No sé cuál", "No sé qué especialidad necesito.")] },
        f.especialistasMas
          ? { texto: "¿Cómo prefieres la consulta?", opciones: [op(`En ${f.ciudad}`, `De preferencia en ${f.ciudad}.`), op("En Chihuahua", "Puedo ir a Chihuahua."), op("Por videollamada", "Prefiero videollamada.")] }
          : { texto: "¿Ya te valoró un médico?", opciones: [op("Sí", "Ya me valoró un médico."), op("Todavía no", "Todavía no me valora un médico.")] },
      ],
    },
    enfermeria: {
      titulo: f.centro?.enfermeria?.titulo ?? "Enfermería",
      mensaje: f.centro?.enfermeria ? `Quiero preguntar por ${f.centro.enfermeria.titulo.toLowerCase()} con el médico.` : "Quiero un servicio de enfermería.",
      preguntas: [
        ...(f.enfermeriaDomicilio
          ? [{ texto: "¿Dónde lo necesitas?", opciones: [op("En el consultorio", "En el consultorio."), { ...op(`A domicilio · ${pesos(f.enfermeriaDomicilio)}`, "A domicilio."), direccion: true }] }]
          : []),
        CUANDO("¿Para cuándo lo necesitas?", "Lo necesito"),
      ],
    },
    cirugia: {
      titulo: "Informes de una cirugía",
      mensaje: "Quiero informes de una cirugía.",
      preguntas: [
        { texto: "¿En qué punto estás?", opciones: [op("Ya me la indicó un médico", "Ya me la indicó un médico."), op("Me dijeron que tal vez", "Me dijeron que tal vez la necesito."), op("Quiero una segunda opinión", "Quiero una segunda opinión.")] },
        { texto: "¿Qué te gustaría saber primero?", opciones: [op("El precio", "Primero quiero saber el precio."), op("Especialista y hospital", "Primero quiero saber con qué especialista y en qué hospital."), op("Todo el proceso", "Quiero saber cómo es todo el proceso.")] },
      ],
    },
    membresia: {
      titulo: `Membresía ${membresia}`,
      mensaje: `Quiero darme de alta en la membresía ${membresia}.`,
      preguntas: f.preciosMembresia ? [{ texto: "¿Qué plan te interesa?", opciones: [op("Personal", "El plan personal."), op("Familiar", "El plan familiar.")] }] : [],
    },
  };
  doctores.forEach((d, i) => {
    g[`cita-${i}`] = {
      titulo: `Cita con ${d.nombre}`,
      mensaje: `Quiero agendar una cita con ${d.nombre} (${d.especialidad}).`,
      reserva: { doctor: d.slug, nombre: d.nombre, duracion: d.duracion },
      preguntas: [
        { texto: "¿Para quién es la cita?", opciones: [op("Para mí", "Es para mí."), op("Para un familiar", "Es para un familiar."), op("Para un niño o niña", "Es para un niño o niña.")] },
        { texto: "¿Qué día te acomoda?", dinamica: "dia", dias: d.dias, hasta: d.hasta, duracion: d.duracion },
        { texto: "¿A qué hora?", dinamica: "hora", desde: d.desde, hasta: d.hasta, duracion: d.duracion, ...(d.pausa ? { pausa: d.pausa } : {}) },
      ],
    };
  });
  especialistas.forEach((e, i) => {
    g[`esp-${i}`] = {
      titulo: `Cita de ${e.especialidad.toLowerCase()}`,
      mensaje: `Quiero una cita de ${e.especialidad.toLowerCase()} en ${f.ciudad}.`,
      preguntas: [
        { texto: "¿Para quién es la cita?", opciones: [op("Para mí", "Es para mí."), op("Para un familiar", "Es para un familiar."), op("Para un niño o niña", "Es para un niño o niña.")] },
        CUANDO("¿Cuándo te gustaría?", "Me gustaría"),
      ],
    };
  });
  if (f.presupuesto || f.estudiosImagen) {
    // El mensaje (la lista con precios) lo pone farmacia-buscador.js en data-guia-mensaje.
    g.presupuesto = {
      titulo: "Tu cotización",
      mensaje: "Quiero mi cotización.",
      preguntas: [
        { texto: "¿Para quién es?", opciones: [op("Para mí", "Es para mí."), op("Para un familiar", "Es para un familiar."), op("Para un niño o niña", "Es para un niño o niña.")] },
        { texto: "¿Qué quieres hacer?", opciones: [op("Agendar lo antes posible", "Quiero agendar lo antes posible."), op("Solo confirmar precios", "Por ahora solo quiero confirmar precios.")] },
      ],
    };
  }
  if (f.centro) {
    const quien: Pregunta = { texto: "¿Para quién es?", opciones: [op("Para mí", "Es para mí."), op("Para un familiar", "Es para un familiar."), op("Para un niño o niña", "Es para un niño o niña.")] };
    if (doctores.length > 1)
      g.citas = {
        titulo: "Consulta médica",
        mensaje: "",
        preguntas: [{ texto: "¿Con quién?", opciones: doctores.map((d, i) => ({ etiqueta: d.nombre, detalle: `${rangoDias(d.dias)} · ${horaLegible(d.desde)} a ${horaLegible(d.pausa?.desde ?? d.hasta)}${d.pausa ? ` y ${horaLegible(d.pausa.hasta)} a ${horaLegible(d.hasta)}` : ""}`, frase: "", tipo: `cita-${i}` })) }],
      };
    g.orden = {
      titulo: "Cotizar mi orden de estudios",
      mensaje: "Tengo una orden médica de estudios; les mando la foto.",
      preguntas: [quien, { texto: "¿Qué quieres hacer?", opciones: [op("Agendar lo antes posible", "Quiero agendar lo antes posible."), op("Solo precios", "Por ahora solo quiero precios.")] }],
    };
    g.valoracion = {
      titulo: "Valoración con cirujano",
      mensaje: "Quiero agendar una valoración con cirujano (entiendo que se descuenta del precio de la cirugía).",
      preguntas: [quien, CUANDO("¿Cuándo te gustaría?", "Me gustaría")],
    };
    g.financiamiento = {
      titulo: "Financiamiento",
      mensaje: "Quiero conocer opciones de financiamiento.",
      preguntas: [{ texto: "¿Para qué es?", opciones: [op("Una cirugía", "Es para una cirugía."), op("Estudios", "Es para estudios."), op("Otro servicio", "Es para otro servicio.")] }],
    };
    g.empresa = {
      titulo: "Propuesta empresarial",
      mensaje: "Busco una propuesta de salud para los colaboradores de mi empresa.",
      preguntas: [
        { texto: "¿Cuántos colaboradores son?", opciones: [op("Menos de 50", "Somos menos de 50 colaboradores."), op("50 a 300", "Somos de 50 a 300 colaboradores."), op("300 a 1,000", "Somos de 300 a 1,000 colaboradores."), op("Más de 1,000", "Somos más de 1,000 colaboradores.")] },
        { texto: "¿Qué te interesa?", opciones: [op("Consultas", "Nos interesan consultas para los colaboradores."), op("Especialistas y cirugías", "Nos interesan especialistas y cirugías."), op("Estudios y chequeos", "Nos interesan estudios y chequeos."), op("Todo", "Nos interesa todo el paquete.")] },
      ],
    };
    red.forEach((d, i) => {
      g[`red-${i}`] = {
        titulo: `Cita con ${d.nombre}`,
        mensaje: `Quiero una cita con ${d.nombre} (${especialidadDe(d.especialidad) ?? "especialista"}), en ${sedeDe(d.ubicacion, f.ciudad)}.`,
        preguntas: [quien, CUANDO("¿Cuándo te gustaría?", "Me gustaría")],
      };
    });
  }
  if (!f.mostrarMembresia) delete g.membresia;
  return g;
}

/** Atributo para que la guía tome el botón; sin JS el enlace sigue funcionando. */
const conGuia = (tipo: string) => ` data-guia="${tipo}"`;

// ── Íconos (trazo de 24 px, sin librerías) ─────────────────────────────────────
const ICONOS: Record<string, string> = {
  receta: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  consulta: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v3a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="12" r="2"/>',
  enfermeria: '<path d="m18 3 3 3M15 6l3 3M8 13l-4 4v3h3l4-4"/><path d="m9 12 7-7 3 3-7 7z"/>',
  enfermera: '<path d="M6 9.5V6.6C6 5.2 8.7 3 12 3s6 2.2 6 3.6v2.9c-1.8-.9-3.9-1.3-6-1.3s-4.2.4-6 1.3z"/><path d="M12 4.6v2.6M10.7 5.9h2.6"/><path d="M7.6 11a4.4 4.4 0 0 0 8.8 0"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/><path d="M9.5 17.5 12 20l2.5-2.5"/>',
  estudios: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
  especialista: '<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="M12 14v4M10 16h4"/>',
  cirugia: '<path d="M3 21 14 10M14 10l3-7 4 4-7 3"/><path d="M8 16l-2-2"/>',
  membresia: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h4"/>',
  asesor: '<path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z"/><path d="M8 11h8M8 14h5"/>',
  ubicacion: '<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/>',
  hospital: '<path d="M4 21V7l8-4 8 4v14"/><path d="M9 21v-5h6v5"/><path d="M12 7v5M9.5 9.5h5"/>',
  telefono: '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
};
const icono = (id: string) =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONOS[id] ?? ""}</svg>`;

/** Sección de la membresía de la farmacia (solo con `mostrarMembresia`). */
function seccionMembresia(f: Farmacia, membresia: string, altaMembresia: string) {
  return `<section class="seccion" aria-labelledby="membresia"><div class="wrap membresia">
<div><p class="kicker">Membresía digital ${html(membresia)}</p><h2 id="membresia">Tu primer año, <em>sin costo</em>.</h2><p>Te damos de alta con tu número de WhatsApp. Pregúntanos en mostrador o escríbenos.</p></div>
${
  f.preciosMembresia
    ? `<div class="planes">${(
        [
          ["Personal", f.preciosMembresia.personal],
          ["Familiar", f.preciosMembresia.familiar],
        ] as const
      )
        .map(
          ([plan, precio]) =>
            `<a class="plan" href="${html(f.enlaceMembresia ?? whatsapp(f, `Quiero darme de alta en la membresía ${membresia} ${plan.toLowerCase()}.`))}" target="_blank" rel="noopener noreferrer"><span class="plan-nombre">${plan}</span><span class="plan-zona"><span class="plan-precio" aria-hidden="true">${pesos(precio)}</span>${SELLO_GRATIS}</span><span class="plan-desde">Desde el 2.º año: ${pesos(precio)} MXN al año</span><span class="plan-boton">La quiero</span></a>`
        )
        .join("")}</div>`
    : `<a class="boton" href="${html(altaMembresia)}"${f.enlaceMembresia ? "" : conGuia("membresia")} target="_blank" rel="noopener noreferrer">${icono("membresia")}Quiero mi membresía</a>`
}
</div></section>`;
}

/**
 * Franja del agradecimiento: "Nace R+C Farma gracias a la gestión del Dip. … y de Lymbika."
 * (`agradecimiento`; el primer nombre va resaltado). Va justo debajo de la barra del logo, para
 * que la marca sea lo primero (usuaria, 10-dic-2026), y reemplaza al aviso del 911, que queda en
 * la guía y en el pie. Sin agradecimiento, devuelve el aviso del 911, que va arriba del logo.
 */
function barraSuperior(f: Farmacia) {
  const a = f.agradecimiento;
  if (!a?.gracias.length)
    return `<div class="aviso-911"><div class="wrap"><span>¿Es una emergencia?</span> <a href="tel:911">Llama al 911</a></div></div>\n`;
  const nombres = a.gracias.map((g, i) => `${html(g.de)} <strong${i === 0 ? ' class="fg-destacado"' : ""}>${html(g.nombre)}</strong>`);
  const lista = nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}` : nombres[0];
  return `<div class="franja-gracias"><div class="wrap"><span class="fg-sello">Nuevo en ${html(f.ciudad)}</span><p><span class="fg-titulo">${html(a.titulo)}</span> <span class="fg-texto">gracias a la gestión ${lista}.</span></p></div></div>
`;
}

/** Sello "1.er año GRATIS" con la cruz del isotipo, encima del precio anual (que va borroso). */
const SELLO_GRATIS =
  '<span class="sello" role="img" aria-label="Primer año gratis"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg><b>1.<sup>er</sup> año</b><strong>GRATIS</strong></span>';

/** "a, b y c" (o "a, b o c") */
const lista = (xs: string[], conjuncion = "y") =>
  xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${conjuncion} ${xs[xs.length - 1]}`;

/** El gancho del inicio: consulta barata, estudios, precios y especialistas, a un toque de WhatsApp. */
function ganchos(f: Farmacia, desde: number | null) {
  const items: Array<[id: string, titulo: string, detalle: string, mensaje: string]> = [];
  const ec = f.enfoqueCirugia;
  if (f.precioConsulta) items.push(["consulta", `Consulta ${f.consultaDesde ? "desde " : ""}${pesos(f.precioConsulta)}`, ec?.detalleConsulta ?? "Médico general junto a la farmacia", "Quiero una consulta médica general."]);
  const todas = [...f.especialidades.quirurgicas, ...f.especialidades.otras];
  if (ec) items.push(["cirugia", "Cirugía", "Valoración que se descuenta de tu cirugía", "Me indicaron una cirugía y quiero informes."]);
  else items.push(["estudios", "Estudios", f.estudiosEn ? `Laboratorio e imagen en ${f.estudiosEn}` : "Laboratorio e imagen", "Quiero hacerme estudios o laboratorios."]);
  items.push(["receta", "Ahorra", desde ? `En tus medicamentos, desde ${pesos(desde)}` : "Pregunta el precio de tu receta", "Quiero saber el precio de mis medicamentos."]);
  items.push(["especialista", "Especialistas", todas.length ? `${todas.slice(0, 2).join(", ")} y más` : "De la red Lymbika", "Busco un especialista."]);
  return items
    .map(
      ([id, titulo, detalle, mensaje]) =>
        `<a class="gancho g-${id}" href="${html(whatsapp(f, mensaje))}"${conGuia(id)} target="_blank" rel="noopener noreferrer">${icono(id)}<strong>${titulo}</strong><small>${html(detalle)}</small></a>`
    )
    .join("");
}

/** "¿Buscas una cirugía en Chihuahua o Ciudad Juárez?": conecta con la red en otras ciudades. */
function otrasCiudades(f: Farmacia) {
  if (!f.otrasCiudades.length) return "";
  const nombres = lista(f.otrasCiudades.map((c) => html(c.ciudad)), "o");
  const sedes = f.otrasCiudades.flatMap((c) => c.sedes.map((s) => `<a href="${s.ruta}">${html(s.nombre)}</a>`));
  const mensaje = `Busco una cirugía en ${lista(f.otrasCiudades.map((c) => c.ciudad), "o")} y quiero que me conecten.`;
  return `<div class="otras-ciudades"><p><strong>¿Tu cirugía es en ${nombres}?</strong> También te conectamos con la red Lymbika allá${sedes.length ? ` (${sedes.join(" · ")})` : ""}.</p><a class="enlace-claro" href="${html(whatsapp(f, mensaje))}" target="_blank" rel="noopener noreferrer">Conectarme →</a></div>`;
}

/** Precio de la farmacia: el de lymbika.com por el factor, redondeado a ...,999. */
export function precioFarmacia(precio: number, factor: number) {
  return Math.max(999, Math.round((precio * factor) / 1000) * 1000 - 1);
}

/**
 * Tarjeta de cirugía. Sin precios propios enlaza a la landing de lymbika.com (mismo precio).
 * Con `preciosCirugia` muestra el precio de la farmacia y abre la guía de WhatsApp con el
 * nombre de la cirugía: la landing mostraría otro precio.
 */
/** «≈ US$2,670» con el tipo de cambio de site-config, redondeado a decenas; vacío sin tipo de cambio. */
function enDolares(mxn: number, tipoCambio: number) {
  if (!(tipoCambio > 0)) return "";
  const usd = Math.round(mxn / tipoCambio / 10) * 10;
  return ` <small class="usd">≈ US$${usd.toLocaleString("en-US")}</small>`;
}

/** «o 18 meses de $3,950 con tarjeta» (financiamiento de lib/financiamiento.ts, con intereses). */
function enMeses(mxn: number) {
  const plan = mensualidadMinima(mxn);
  return plan ? ` <small class="meses">o ${plan.meses} meses de ${pesos(plan.monthly)} con tarjeta</small>` : "";
}

function tarjetaCirugia(f: Farmacia, c: FeaturedSurgeryType, tipoCambio = 0) {
  const s = c.service;
  const foto = s.image?.url ? `<img loading="lazy" src="${html(urlImagen(s.image.url, { width: 640 }))}" alt="">` : "";
  const propio = f.preciosCirugia;
  if (!propio) {
    const href = `/specialty/${encodeURIComponent(s.specialty!.slug)}/${encodeURIComponent(s.slug)}`;
    return `<a class="cirugia" href="${href}"><span class="cirugia-foto">${foto}</span><strong>${html(s.name)}</strong><span>desde <b>${pesos(c.minPrice)} MXN</b>${f.enfoqueCirugia ? enDolares(c.minPrice, tipoCambio) : ""}${f.centro ? enMeses(c.minPrice) : ""}</span></a>`;
  }
  const precio = precioFarmacia(c.minPrice, propio.factor);
  const mensaje = `Quiero informes de ${s.name}; la vi desde ${pesos(precio)} MXN.`;
  return `<a class="cirugia" href="${html(whatsapp(f, mensaje))}"${conGuia("cirugia")} data-guia-mensaje="${html(mensaje)}" target="_blank" rel="noopener noreferrer"><span class="cirugia-foto">${foto}</span><strong>${html(s.name)}</strong><span>desde <b>${pesos(precio)} MXN</b></span></a>`;
}

// ── Tu cotización (barra) ───────────────────────────────────────────────────────
/**
 * Barra fija «Tu cotización» (19-dic-2026; antes había además una sección «Arma tu presupuesto»
 * que el Dr. Parra pidió quitar: «más sencillo, una barra interactiva que se mueva»). Se llena con
 * el + de los estudios y de los medicamentos del buscador; al tocarla se abre la lista para quitar
 * cosas, y «Mandar» abre la guía con la lista y el total. Sin JavaScript no aparece.
 */
function barraPresupuesto(f: Farmacia) {
  if (!f.presupuesto && !f.estudiosImagen) return "";
  return `<div class="pp-barra" hidden aria-live="polite">
<div class="pp-barra-panel" id="pp-barra-panel" hidden><ul class="pp-barra-items"></ul><p class="pp-barra-ahorro" hidden></p><button type="button" class="pp-barra-vaciar">Vaciar</button></div>
<div class="pp-barra-fila"><button type="button" class="pp-barra-abrir" aria-expanded="false" aria-controls="pp-barra-panel"><span class="pp-barra-cuenta"></span><span class="pp-barra-texto"><strong>Tu cotización</strong><span class="pp-barra-lista"></span></span><span class="pp-barra-total"></span><span class="pp-barra-flecha" aria-hidden="true">⌃</span></button><a class="boton boton-acento pp-barra-enviar" href="${html(whatsapp(f, "Quiero mi cotización."))}"${conGuia("presupuesto")} target="_blank" rel="noopener noreferrer">Mandar</a></div>
</div>`;
}

// ── Agenda con doctores ─────────────────────────────────────────────────────────
const NOMBRES_DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** [1..6] → "Lunes a sábado"; [1,3,5] → "Lunes, miércoles y viernes". */
export function rangoDias(dias: number[]) {
  const d = [...new Set(dias)].sort((a, b) => a - b);
  if (!d.length) return "";
  if (d.length === 7) return "Todos los días";
  const corrido = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  const texto = corrido ? `${NOMBRES_DIAS[d[0]]} a ${NOMBRES_DIAS[d.at(-1)!]}` : lista(d.map((x) => NOMBRES_DIAS[x]));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "19:00" → "7:00 p. m." */
export function horaLegible(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h > 12 ? h - 12 : h}:${String(m || 0).padStart(2, "0")} ${h >= 12 ? "p. m." : "a. m."}`;
}

const menor = (xs: string[]) => [...xs].sort()[0];
const mayor = (xs: string[]) => [...xs].sort().at(-1)!;

/** Horario de `farmacias.ts` como bloques; solo se usa si el doctor no tiene "Agenda de citas" en Strapi. */
const bloquesDeConfig = (d: DoctorAgenda): BloqueHorario[] =>
  d.dias.flatMap((dia) => (d.pausa ? [{ dia, inicio: d.desde, fin: d.pausa.desde }, { dia, inicio: d.pausa.hasta, fin: d.hasta }] : [{ dia, inicio: d.desde, fin: d.hasta }]));

/** Días con las mismas horas, juntos: "Lunes a sábado" · "8:00 a. m. a 1:00 p. m. y 5:00 p. m. a 8:00 p. m." */
export function horarioLegible(bloques: BloqueHorario[]): { dias: string; horas: string }[] {
  const porHoras = new Map<string, number[]>();
  for (const dia of [1, 2, 3, 4, 5, 6, 0]) {
    const horas = bloques
      .filter((b) => b.dia === dia)
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .map((b) => `${horaLegible(b.inicio)} a ${horaLegible(b.fin)}`)
      .join(" y ");
    if (horas) porHoras.set(horas, [...(porHoras.get(horas) ?? []), dia]);
  }
  return [...porHoras].map(([horas, dias]) => ({ dias: rangoDias(dias), horas }));
}

/**
 * Ficha y horario de Strapi de cada doctor de la agenda; si un doctor no se encuentra, no sale. Con
 * "Agenda de citas" manda ese horario (editable en el admin); sin ella, el de `farmacias.ts`.
 */
async function resolverDoctores(f: Farmacia): Promise<DoctorResuelto[]> {
  const [fichas, agendas] = await Promise.all([
    Promise.all(f.agenda.map((d) => getDoctorBySlug(d.slug))),
    Promise.all(f.agenda.map((d) => getAgendaDoctor(d.slug))),
  ]);
  return f.agenda.flatMap((d, i) => {
    const ficha = fichas[i];
    if (!ficha) return [];
    const img = ficha.image?.[0]?.url;
    const cedula = ficha.credentials?.match(/\d{6,9}/)?.[0] ?? null;
    const agenda = agendas[i]?.horario.length ? agendas[i] : null;
    const bloques = agenda?.horario ?? bloquesDeConfig(d);
    // Respaldo de la guía si el navegador no alcanza el backend: el rango del horario, sin huecos.
    const rango = agenda && { duracion: agenda.duracion, dias: [...new Set(bloques.map((b) => b.dia))], desde: menor(bloques.map((b) => b.inicio)), hasta: mayor(bloques.map((b) => b.fin)), pausa: undefined };
    return [{ ...d, ...rango, bloques, nombre: ficha.doctorName.trim().replace(/^Dr\.?\s+/i, "Dr. "), foto: img ? urlImagen(img, { width: 640 }) : null, cedula }];
  });
}

/**
 * Especialidades presenciales, sin nombres, como botones compactos dentro de "Lo que hay detrás"
 * (junto a hospitales y cirugías). Cada una abre la guía de su cita (`esp-<i>`). Antes era un
 * bloque azul aparte en la agenda, con una tarjeta alta por especialidad: en celular medía ~950 px
 * (Dr. Parra, 19-dic-2026). "¿Otra especialidad?" la cubre el botón "Buscar especialista".
 */
function chipsEspecialistas(f: Farmacia, especialistas: Especialista[]) {
  if (!especialistas.length) return "";
  const chips = especialistas
    .map((e, i) => {
      const mensaje = `Quiero una cita de ${e.especialidad.toLowerCase()} en ${f.ciudad}.`;
      return `<li><a class="esp-chip" href="${html(whatsapp(f, mensaje))}"${conGuia(`esp-${i}`)} target="_blank" rel="noopener noreferrer"><span class="esp-chip-texto"><strong>${html(e.especialidad)}</strong>${e.nota ? `<small>${html(e.nota)}</small>` : ""}</span><span class="esp-chip-flecha" aria-hidden="true">→</span></a></li>`;
    })
    .join("");
  return `<p class="chips-titulo">Especialistas en ${html(f.ciudad)}</p>
<p class="esp-chips-nota">Consulta presencial. Toca la especialidad y te agendamos, o llama al <a href="tel:+${f.whatsapp}">${f.telefonoVisible}</a>.</p>
<ul class="esp-chips">${chips}</ul>`;
}

function tarjetaDoctor(f: Farmacia, d: DoctorResuelto, i: number) {
  const mensaje = `Quiero agendar una cita con ${d.nombre} (${d.especialidad}).`;
  const foto = d.foto
    ? `<img class="doctor-foto" src="${html(d.foto)}" alt="${html(d.nombre)}" width="640" height="640">`
    : `<span class="doctor-foto doctor-sinfoto" aria-hidden="true">${icono("especialista")}</span>`;
  // `data-practica`: farmacia-practica.js pide al cargar si el doctor abrió su práctica (modo
  // práctica del consultorio) y cambia el sello por "Atendiendo ahora" o "Llega a las…".
  return `<article class="doctor" data-practica="${html(d.slug)}">
<div class="doctor-retrato">${foto}<span class="doctor-sello">${icono("calendario")}Agenda abierta</span></div>
<div class="doctor-info">
<p class="doctor-esp">${html(d.especialidad)}</p>
<h3>${html(d.nombre)}</h3>
${d.enfoque ? `<p class="doctor-enfoque">${html(d.enfoque)}</p>` : ""}
<ul class="doctor-datos">${horarioLegible(d.bloques).map((h) => `<li>${icono("reloj")}<span><b>${html(h.dias)}</b> · ${html(h.horas)}</span></li>`).join("")}<li>${icono("ubicacion")}<span>En ${html(f.nombre)}, ${html(f.ciudad)}</span></li>${d.cedula ? `<li class="doctor-cedula">Cédula profesional ${html(d.cedula)}</li>` : ""}</ul>
<div class="doctor-pie">${d.precio ? `<p class="doctor-precio"><small>Consulta</small>${pesos(d.precio)} <small>MXN</small></p>` : ""}<a class="boton" href="${html(whatsapp(f, mensaje))}"${conGuia(`cita-${i}`)} target="_blank" rel="noopener noreferrer">${icono("calendario")}Agendar cita</a></div>
</div>
</article>`;
}

/** Enfermería en una franja bajo la agenda (con agenda ya no va la sección "Consultorio de al lado"). */
function franjaEnfermeria(f: Farmacia) {
  const propia = f.centro?.enfermeria;
  if (propia)
    return `<a class="franja-enf" href="${html(whatsapp(f, `Quiero preguntar por ${propia.titulo.toLowerCase()}.`))}"${conGuia("enfermeria")} target="_blank" rel="noopener noreferrer"><span class="franja-enf-ico">${icono("enfermera")}</span><span><strong>${html(propia.titulo)}</strong>${html(propia.texto)}</span><b class="franja-flecha">Pedir →</b></a>`;
  const texto = f.enfermeriaDomicilio
    ? `En el consultorio o en tu casa, <b>a domicilio ${pesos(f.enfermeriaDomicilio)} MXN</b>.`
    : "Pregunta por el servicio que necesitas.";
  const mensaje = f.enfermeriaDomicilio ? "Quiero enfermería a domicilio." : "Quiero preguntar por un servicio de enfermería.";
  return `<a class="franja-enf" href="${html(whatsapp(f, mensaje))}"${conGuia("enfermeria")} target="_blank" rel="noopener noreferrer"><span class="franja-enf-ico">${icono("enfermera")}</span><span><strong>Enfermería</strong>${texto}</span><b class="franja-flecha">Pedir →</b></a>`;
}

function seccionAgenda(f: Farmacia, doctores: DoctorResuelto[], especialistas: Especialista[]) {
  if (!doctores.length) return "";
  const pronto =
    !f.centro && doctores.length < 3 && !especialistas.length
      ? `<aside class="doctor doctor-pronto"><span class="dp-ico">${icono("especialista")}</span><h3>¿Buscas otro médico o especialista?</h3><p>Tenemos más médicos y especialistas en la red Lymbika. Dinos qué necesitas y te agendamos.</p><a class="enlace" href="${html(whatsapp(f, "Busco un especialista."))}"${conGuia("especialista")} target="_blank" rel="noopener noreferrer">Buscar especialista →</a></aside>`
      : "";
  return `<section class="seccion agenda" id="agenda" aria-labelledby="agenda-titulo"><div class="wrap">
<div class="encabezado"><div>${
    f.centro
      ? `<p class="kicker">Consulta médica general ${sello("aqui")}</p><h2 id="agenda-titulo">Consulta${f.precioConsulta ? ` ${pesos(f.precioConsulta)}` : ""}, <em>aparta en un minuto</em>.</h2>`
      : `<p class="kicker">Agenda en línea</p><h2 id="agenda-titulo">Agenda tu cita <em>en un minuto</em>.</h2>`
  }</div><p class="leyenda">${html(f.enfoqueCirugia?.notaAgenda ?? "Eliges día y hora; te confirmamos por WhatsApp.")}</p></div>
<div class="doctores${doctores.length === 1 ? ` doctores-uno${pronto ? "" : " doctores-solo"}` : ""}">${doctores.map((d, i) => tarjetaDoctor(f, d, i)).join("")}${pronto}</div>
${franjaEnfermeria(f)}
</div></section>`;
}

// ── Buscador de medicamentos ────────────────────────────────────────────────────
const SUGERENCIAS = ["Paracetamol", "Ibuprofeno", "Omeprazol", "Losartán", "Metformina"];

function seccionBuscador(f: Farmacia, receta: string) {
  if (!f.buscador) return "";
  return `<section class="buscador-seccion" id="buscador" aria-labelledby="buscador-titulo"><div class="wrap"><div class="buscador">
<div class="buscador-copy">${
    f.centro
      ? `<p class="kicker">Farmacia ${sello("aqui")}</p><h2 id="buscador-titulo">Surte tu receta <em>aquí mismo.</em></h2><p>Busca tu medicamento o mándanos la foto de tu receta: te decimos el precio y si lo tenemos.</p>`
      : `<p class="kicker">Farmacia</p><h2 id="buscador-titulo">Tu tratamiento mensual: <em>cotiza y ahorra.</em></h2><p>Escribe los medicamentos que tomas cada mes y ve cuánto pagas aquí. Patente y genérico; toca <b>+</b> para sumarlos.</p>`
  }</div>
<form id="buscador-form" class="buscador-form" role="search" action="https://wa.me/${f.whatsapp}" method="get" target="_blank"><label class="sr" for="buscador-q">Nombre del medicamento</label>${icono("buscar")}<input id="buscador-q" name="text" type="search" placeholder="Ej. paracetamol, losartán, Tempra…" autocomplete="off" enterkeyhint="search" maxlength="40"><button class="boton" type="submit">Buscar</button></form>
<p class="buscador-sugerencias"><span>Lo más buscado:</span>${SUGERENCIAS.map((x) => `<button type="button" data-buscar="${html(x)}">${html(x)}</button>`).join("")}</p>
<div class="buscador-receta">${icono("receta")}<span><b>¿Traes receta o la caja?</b> Tómale foto y te cotizamos los medicamentos al momento.</span><label class="br-foto" hidden><input type="file" accept="image/*" class="sr" id="receta-foto">${icono("camara")}Subir foto</label><a href="${html(receta)}"${conGuia("receta")} target="_blank" rel="noopener noreferrer">Mandar por WhatsApp →</a><small class="br-privado" hidden>Tu foto no se guarda: solo leemos los nombres de los medicamentos.</small></div>
<div id="buscador-resultados" class="buscador-resultados" aria-live="polite" hidden></div>
</div></div></section>`;
}

// ── Estudios de imagen ──────────────────────────────────────────────────────────
/**
 * Precio publicado de un estudio: el de la tabla menos un peso cuando es redondo ($950 → $949),
 * pedido del Dr. Parra (18-dic-2026). La tabla (`estudios-imagen.ts`) se queda como el PDF.
 */
export const precioEstudio = (p: number) => (p % 10 === 0 ? p - 1 : p);

function seccionEstudiosImagen(f: Farmacia) {
  const ei = f.estudiosImagen;
  if (!ei?.grupos.length) return "";
  const minimo = precioEstudio(Math.min(...ei.grupos.flatMap((g) => g.estudios.map((e) => e.precio))));
  const fila = (e: Estudio, grupo: string) => {
    const precio = precioEstudio(e.precio);
    const mensaje = `Quiero agendar un estudio: ${e.nombre} (${pesos(precio)} MXN).`;
    return `<li data-nombre="${html(e.nombre + " " + grupo)}" data-estudio="${html(e.nombre)}" data-precio="${precio}"><span class="ei-nombre">${html(e.nombre)}</span><span class="ei-precio">${pesos(precio)}</span><a class="ei-agendar" href="${html(whatsapp(f, mensaje))}"${conGuia("estudios")} data-guia-mensaje="${html(mensaje)}" target="_blank" rel="noopener noreferrer" aria-label="Agendar ${html(e.nombre)}">Agendar</a></li>`;
  };
  const todos = ei.grupos.flatMap((g) => g.estudios.map((e) => ({ e, g })));
  const destacados = ei.destacados.flatMap((n) => todos.filter((t) => t.e.nombre === n).slice(0, 1));
  return `<section class="seccion seccion-suave estudios-imagen" id="estudios-imagen" aria-labelledby="ei-titulo"><div class="wrap">
<div class="encabezado"><div><p class="kicker">Estudios de imagen${ei.lugar ? ` en ${html(ei.lugar)}` : ""}</p><h2 id="ei-titulo">Ultrasonido, rayos X y tomografía, <em>con su precio</em>.</h2></div><p class="leyenda">Desde ${pesos(minimo)} MXN</p></div>
<p class="ei-ayuda">Toca <b>+</b> en los estudios que te pidieron: se suman a tu presupuesto y los agendas juntos.</p>
<label class="ei-filtro">${icono("buscar")}<span class="sr">Busca tu estudio</span><input type="search" placeholder="¿Qué estudio te pidieron? Ej. rodilla, tórax, abdomen…" autocomplete="off" maxlength="40"></label>
${destacados.length ? `<div class="ei-destacados"><p class="chips-titulo">Los más pedidos</p><ul class="ei-lista">${destacados.map((t) => fila(t.e, t.g.titulo)).join("")}</ul></div>` : ""}
<p class="chips-titulo ei-todos-titulo">Todos los estudios</p>
<div class="ei-grupos">${ei.grupos.map((g) => `<details class="ei-grupo"><summary><strong>${html(g.titulo)}</strong><small>${g.estudios.length} estudios · desde ${pesos(precioEstudio(Math.min(...g.estudios.map((e) => e.precio))))}</small></summary><ul class="ei-lista">${g.estudios.map((e) => fila(e, g.titulo)).join("")}</ul></details>`).join("")}</div>
<p class="ei-vacio" hidden>No encontramos ese estudio en la lista. <a href="${html(whatsapp(f, "Quiero preguntar por un estudio de imagen."))}" target="_blank" rel="noopener noreferrer">Pregúntanos por WhatsApp →</a></p>
<p class="nota">Precios en pesos mexicanos (MXN), sujetos a cambio. Trae la orden de tu médico; si no la tienes, consulta primero en el consultorio. Te confirmamos fecha, hora y preparación por WhatsApp.</p>
</div></section>`;
}

/**
 * «Explorar hospital» y «Cotizar aquí» en cada tarjeta. Solo donde rigen los precios de
 * lymbika.com: R+C (`preciosCirugia`) tiene los suyos y cotiza con su guía.
 */
function accionesHospital(f: Farmacia, nombre: string) {
  if (f.preciosCirugia) return "";
  const unidad = unidadDigital({ nombre });
  const corto = nombre.replace(/^Hospital (?=Star Médica|Ángeles)|\s+Ciudad Juárez$/g, "");
  const hospital = corto === "Ángeles" ? "Hospital Ángeles" : corto;
  return `<div class="hosp-acciones">${unidad ? `<a class="hosp-explorar" href="${unidad}" aria-label="Explorar ${html(hospital)}">Explorar hospital</a>` : ""}<a href="${html(rutaCotizar({ hospital }))}" aria-label="Cotizar en ${html(hospital)}">Cotizar aquí</a></div>`;
}

/** Tarjetas de los hospitales de la red en la ciudad, con su foto si la hay. */
function hospitalesRed(f: Farmacia) {
  if (!f.hospitales.length) return "";
  const tarjetas = f.hospitales
    .map((h) => {
      const foto = h.foto
        ? `<img loading="lazy" src="${h.foto.base}-640.webp" srcset="${h.foto.base}-640.webp 640w, ${h.foto.base}-1080.webp 1080w" sizes="(min-width: 760px) 50vw, 100vw" width="1080" height="720" alt="${html(h.foto.alt)}">`
        : `<span class="hosp-sinfoto" aria-hidden="true">${icono("hospital")}</span>`;
      return `<article class="hosp"><div class="hosp-foto">${foto}</div><div class="hosp-texto"><h3>${html(h.nombre)}</h3>${h.direccion ? `<p>${icono("ubicacion")}${html(h.direccion)}, ${html(f.ciudad)}</p>` : ""}${accionesHospital(f, h.nombre)}</div></article>`;
    })
    .join("");
  return `<p class="chips-titulo">Hospitales de la red en ${html(f.ciudad)}</p><div class="hospitales carrusel${f.hospitales.length === 1 ? " hospitales-uno" : ""}">${tarjetas}</div>`;
}

function datosEstructurados(f: Farmacia) {
  const url = SITE_URL + f.ruta;
  return {
    "@context": "https://schema.org",
    "@type": "Pharmacy",
    "@id": url + "#farmacia",
    name: f.nombre,
    slogan: f.lema,
    url,
    logo: SITE_URL + f.logo,
    telephone: "+" + f.whatsapp,
    openingHours: f.horarioSchema,
    address: { "@type": "PostalAddress", streetAddress: f.direccion, addressLocality: f.ciudad, postalCode: f.codigoPostal, addressRegion: "Chihuahua", addressCountry: "MX" },
    parentOrganization: { "@type": "Organization", name: "Lymbika", url: SITE_URL },
  };
}

export async function paginaFarmacia(clave: keyof typeof FARMACIAS, request?: Request): Promise<Response> {
  const f = FARMACIAS[clave];
  const especialistas = f.especialistas;
  const [productos, cirugias, config, doctores, red] = await Promise.all([
    getProductosPorSlug(f.productos),
    getCirugiasDestacadas(),
    getSiteConfig(),
    resolverDoctores(f),
    f.centro ? getEspecialistasRed(f.centro.redExtra).then(cirugiaPrimero) : Promise.resolve([] as DoctorUnidad[]),
  ]);
  // Las de `preciosCirugia.primero` (aunque no sean destacadas) van antes, sin repetir.
  const primero = f.preciosCirugia?.primero.length ? await getCirugiasPorSlug(f.preciosCirugia.primero) : [];
  const orden = new Map(f.preciosCirugia?.primero.map((s, i) => [s, i]));
  primero.sort((a, b) => (orden.get(a.service.slug) ?? 0) - (orden.get(b.service.slug) ?? 0));
  const todas = [...primero, ...cirugias.filter((c) => !orden.has(c.service.slug))];
  const visibles = seleccion(f, productos);
  const destacadas = todas.filter((c) => c.service.specialty?.slug && c.minPrice > 0).slice(0, MAXIMO_CIRUGIAS);
  const membresia = f.membresia ?? config.membershipName;
  const indexar = f.indexar && esProduccion(request);
  const url = SITE_URL + f.ruta;
  const titulo = f.centro
    ? `${f.nombre} ${f.ciudad}: consulta${f.precioConsulta ? ` ${pesos(f.precioConsulta)}` : ""}, especialistas, estudios y cirugías`
    : f.enfoqueCirugia && f.precioConsulta
    ? `${f.nombre}: consulta médica ${pesos(f.precioConsulta)} y cirugía con precio cerrado en ${f.ciudad}`
    : f.precioConsulta
    ? `${f.nombre}: consulta médica ${f.consultaDesde ? "desde" : "a"} ${pesos(f.precioConsulta)}, farmacia y estudios en ${f.ciudad}`
    : `${f.nombre}, farmacia y consultorio en ${f.ciudad} | ${f.lema}`;
  // "Chih." o "p. m." ya traen punto: sin esto la descripción de Google salía con "..".
  const sinPuntoFinal = (t: string) => t.replace(/\.\s*$/, "");
  const descripcion = f.centro
    ? `${f.nombre} en ${f.ciudadCompleta}: ${f.centro.subtitulo ? f.centro.subtitulo.replace(/ en Ciudad Juárez\.$/, "") : `${f.precioConsulta ? `consulta $${f.precioConsulta}` : "consulta"}, especialistas, estudios, farmacia y cirugía`}. ${sinPuntoFinal(f.direccion)}. ${sinPuntoFinal(f.horario)}.`
    : `${f.nombre} en ${f.ciudadCompleta}: farmacia y consultorio. Consulta médica, estudios y laboratorios, medicamentos a buen precio, enfermería y especialistas de la red Lymbika. ${sinPuntoFinal(f.horario)}.`;
  const asesor = whatsapp(f, "Hola, quiero platicar con un asistente.");
  const pedirConsulta = whatsapp(f, "Quiero pedir una consulta médica.");
  const desde = visibles.length ? Math.min(...visibles.map(precioNodo)) : null;
  const receta = whatsapp(f, "Quiero surtir una receta, les mando la foto.");
  const altaMembresia = f.enlaceMembresia ?? whatsapp(f, `Quiero darme de alta en la membresía ${membresia}.`);
  const hospitales = f.hospitales.length
    ? `Las cirugías de ${f.ciudad} se coordinan en ${lista(f.hospitales.map((h) => html(h.nombre)))}.`
    : "Un asistente de nuestro equipo te dice en qué hospital y con qué especialista, y te acompaña en cada paso.";

  // «Lo que hay detrás» (o «¿Te indicaron cirugía?» con enfoqueCirugia, que la sube tras la agenda).
  const seccionRed = `<section class="seccion red" aria-labelledby="red-lymbika"><div class="wrap">
<p class="kicker">${f.centro ? `Cirugías y procedimientos ${sello("red")}` : f.enfoqueCirugia ? "Cirugía" : "Lo que hay detrás"}</p>
<h2 id="red-lymbika">${f.centro ? "¿Necesitas una cirugía?" : f.enfoqueCirugia ? "¿Te indicaron cirugía?" : "Especialistas, hospitales y cirugías"}</h2>
<p class="red-intro">${f.centro ? "Conoce tus opciones de especialistas, hospitales, presupuestos y financiamiento." : f.enfoqueCirugia ? "Te acompañamos de la consulta a tu cirugía: un asistente de nuestro equipo te guía en cada paso." : especialistas.length ? `Especialistas aquí en ${html(f.ciudad)} y, si hace falta, el hospital o tu cirugía con la red Lymbika.` : "Si hace falta, desde el consultorio te conectamos con el especialista, el hospital o tu cirugía."}</p>
${f.centro ? accionesCirugia(f, asesor) : ""}
${f.enfoqueCirugia ? pasosCirugia(f) : ""}
${chipsEspecialistas(f, especialistas)}
${hospitalesRed(f)}
${
  destacadas.length
    ? `<p class="chips-titulo">Cirugías con precio</p><div class="cirugias carrusel">${destacadas.map((c) => tarjetaCirugia(f, c, config.exchangeRateUsd)).join("")}</div>
<p class="nota nota-clara">${f.preciosCirugia ? `${html(f.preciosCirugia.leyenda)}, en pesos mexicanos.` : `Precios publicados en lymbika.com, en pesos mexicanos${f.enfoqueCirugia ? "; en dólares, aproximado al tipo de cambio del día" : ""}.`} ${f.hospitales.length ? "" : `${hospitales} `}El precio final te lo confirma un asistente de nuestro equipo después de la valoración médica.</p>`
    : `<p class="nota nota-clara">${hospitales}</p>`
}
${otrasCiudades(f)}
${f.centro ? `<p class="nota nota-clara">Financiamiento con tarjeta de crédito de 3 a ${MAX_MESES} meses, con intereses. <a href="${html(whatsapp(f, "Quiero conocer opciones de financiamiento."))}"${conGuia("financiamiento")} target="_blank" rel="noopener noreferrer">Conoce tus opciones →</a></p>` : ""}
${
  f.centro
    ? ""
    : f.enfoqueCirugia
    ? `<div class="red-acciones"><a class="boton boton-acento" href="${html(whatsapp(f, "Me indicaron una cirugía y quiero informes."))}"${conGuia("cirugia")} target="_blank" rel="noopener noreferrer">Me indicaron una cirugía</a><a class="boton-sec boton-sec-claro" href="${html(whatsapp(f, "Busco un especialista."))}"${conGuia("especialista")} target="_blank" rel="noopener noreferrer">Buscar especialista</a></div>`
    : `<div class="red-acciones"><a class="boton boton-acento" href="${html(whatsapp(f, "Busco un especialista."))}"${conGuia("especialista")} target="_blank" rel="noopener noreferrer">Buscar especialista</a><a class="boton-sec boton-sec-claro" href="${html(whatsapp(f, "Me indicaron una cirugía y quiero informes."))}"${conGuia("cirugia")} target="_blank" rel="noopener noreferrer">Me indicaron una cirugía</a></div>`
}
</div></section>`;

  const documento = `<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="${indexar ? "index,follow,max-image-preview:large" : "noindex,nofollow"}">
<title>${html(titulo)}</title>
<meta name="description" content="${html(descripcion)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_MX">
<meta property="og:site_name" content="${html(f.nombre)}">
<meta property="og:title" content="${html(titulo)}">
<meta property="og:description" content="${html(descripcion)}">
<meta property="og:url" content="${url}">${f.retrato ? `\n<meta property="og:image" content="${SITE_URL}${f.retrato.base}-1200.webp">` : f.foto ? `\n<meta property="og:image" content="${SITE_URL}${f.foto.base}-1080.webp">` : ""}
<meta name="theme-color" content="${f.colores.marca}">
<link rel="icon" href="${f.favicon}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&amp;display=swap">
<link rel="stylesheet" href="/unidades/farmacia.css">
<style>:root{--marca:${f.colores.marca};--acento:${f.colores.acento}${f.colores.brillo ? `;--brillo:${f.colores.brillo};--brillo-texto:${f.colores.brilloTexto ?? "#fff"}` : ""}}</style>
<script type="application/ld+json">${jsonEnScript(datosEstructurados(f))}</script>
</head>
<body>
${f.agradecimiento ? "" : barraSuperior(f)}<header class="barra"><div class="wrap"><a class="logo" href="#inicio"><img src="${f.logo}" alt="${html(f.nombre)}. ${html(f.lema)}." width="190" height="52">${f.logoTexto ? `<span class="logo-texto">${html(f.logoTexto)}${f.logoSubtexto ? `<small>${html(f.logoSubtexto)}</small>` : ""}</span>` : ""}</a>${f.powered === false ? "" : `<span class="powered">Powered by <b>Lymbika</b></span>`}<a class="barra-tel" href="tel:+${f.whatsapp}">${icono("telefono")}<span>${f.telefonoVisible}</span></a></div></header>
<main id="inicio">
${f.agradecimiento ? barraSuperior(f) : ""}<section class="hero${f.retrato?.recorte ? " hero-fluido" : ""}"><div class="wrap hero-grid">
<div class="hero-copy">
<p class="kicker">${f.centro ? `${html(f.nombre)} · ${html(f.ciudad)}` : `Farmacia y consultorio en ${html(f.ciudad)}`}</p>
${
  f.centro
    ? `<h1>${html(f.centro.titulo)}</h1>${f.centro.subtitulo ? `<p class="hero-sub">${html(f.centro.subtitulo)}</p>` : ""}`
    : f.enfoqueCirugia
    ? `<h1>${html(f.enfoqueCirugia.titulo)} <em>${html(f.enfoqueCirugia.resaltado)}</em></h1>${f.precioConsulta ? `<p class="hero-sub"><b>Consulta ${pesos(f.precioConsulta)}&nbsp;MXN</b> · ${html(f.enfoqueCirugia.valoracion)}</p>` : ""}`
    : f.precioConsulta
    ? `<h1>Consulta médica ${f.consultaDesde ? "desde" : "a solo"} <em>${pesos(f.precioConsulta)}&nbsp;MXN</em>.</h1>`
    : `<h1>${html(f.lema)}.</h1>`
}
${f.centro ? accionesCentro(f, doctores, red) : `<div class="ganchos">${ganchos(f, desde)}</div>`}
<ul class="hero-datos"><li>${icono("reloj")}${html(f.horario)}</li><li>${icono("ubicacion")}${html(f.direccion)}</li></ul>
${f.centro ? "" : `<div class="hero-acciones"><a class="boton" href="${html(pedirConsulta)}"${conGuia(doctores.length ? "cita-0" : "consulta")} target="_blank" rel="noopener noreferrer">${icono("calendario")}Agendar mi consulta</a>${
  f.enfoqueCirugia
    ? `<a class="boton-sec" href="${html(whatsapp(f, "Me indicaron una cirugía y quiero informes."))}"${conGuia("cirugia")} target="_blank" rel="noopener noreferrer">${icono("cirugia")}Me indicaron una cirugía</a>`
    : `<a class="boton-sec" href="${comoLlegar(f)}" target="_blank" rel="noopener noreferrer">${icono("ubicacion")}Cómo llegar</a>`
}</div>`}
</div>
${
  f.retrato?.recorte
    ? `<figure class="hero-foto hero-banner"><p class="hb-titulo" aria-hidden="true"><span>Somos tu</span><em>familia médica</em></p>${f.retrato.isotipo ? `<span class="hb-isotipo" aria-hidden="true" style="background-image:url('${f.retrato.isotipo}')"></span>` : ""}<img src="${f.retrato.recorte.src}" width="${f.retrato.recorte.ancho}" height="${f.retrato.recorte.alto}" alt="${html(f.retrato.alt)}" fetchpriority="high"><svg class="hb-olas" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 18 C120 -4 250 40 400 6 V90 H0Z" fill="var(--brillo,var(--acento))"/><path d="M0 30 C130 10 260 50 400 20 V90 H0Z" fill="#fff"/><path d="M0 85 C140 77 270 92 400 81 V90 H0Z" fill="var(--marca)"/></svg><figcaption>${
        f.retrato.ayuda
          ? `<a class="hb-ayuda" href="${html(asesor)}"${conGuia("inicio")} target="_blank" rel="noopener noreferrer"><strong>${html(f.retrato.ayuda)}</strong><b class="hb-flecha" aria-hidden="true">→</b></a><span class="hb-nombre">${html(f.retrato.nombre)}${f.cedulaResponsable ? ` · Céd. ${html(f.cedulaResponsable)}` : ""}</span>`
          : `<strong>${html(f.retrato.nombre)}</strong><span>${html(f.retrato.cargo)}</span>`
      }</figcaption>${f.retrato.ayuda ? `<p class="hb-nombre-cel" aria-hidden="true">${html(f.retrato.nombre)}${f.cedulaResponsable ? ` · Céd. ${html(f.cedulaResponsable)}` : ""}</p>` : ""}</figure>`
    : f.retrato
    ? `<figure class="hero-foto hero-retrato"><img src="${f.retrato.base}-640.webp" srcset="${f.retrato.base}-640.webp 640w, ${f.retrato.base}-1200.webp 1200w" sizes="(min-width: 760px) 45vw, 100vw" width="1200" height="900" alt="${html(f.retrato.alt)}" fetchpriority="high"><figcaption><strong>${html(f.retrato.nombre)}</strong><span>${html(f.retrato.cargo)}${f.cedulaResponsable ? ` · Céd. ${html(f.cedulaResponsable)}` : ""}</span></figcaption></figure>`
    : f.foto
    ? `<figure class="hero-foto"><img src="${f.foto.base}-640.webp" srcset="${f.foto.base}-640.webp 640w, ${f.foto.base}-1080.webp 1080w" sizes="(min-width: 760px) 45vw, 100vw" width="${f.foto.ancho}" height="${f.foto.alto}" alt="${html(f.foto.alt)}" fetchpriority="high"><figcaption>${icono("ubicacion")}Así nos encuentras</figcaption></figure>`
    : ""
}
</div>${f.retrato?.recorte ? `<svg class="hero-olas" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46 C360 4 900 104 1440 34 V120 H0Z" fill="var(--brillo,var(--acento))"/><path d="M0 70 C380 30 920 118 1440 60 V120 H0Z" fill="#fff"/></svg>` : ""}</section>

${seccionAgenda(f, doctores, especialistas)}

${seccionEspecialistas(f, red)}

${seccionDiagnostico(f)}

${f.enfoqueCirugia ? seccionRed : ""}

${seccionBuscador(f, receta)}

${f.buscador ? "" : `<section class="receta-seccion"><div class="wrap">
<div class="receta" id="receta">
<span class="receta-ico">${icono("receta")}</span>
<h2>Surte tu receta</h2>
<p>Mándanos una foto de tu receta por WhatsApp y te decimos el precio y si lo tenemos. Patente, genérico o pedido especial, y medicamentos de alta especialidad sobre pedido.</p>
<a class="boton boton-blanco" href="${html(receta)}"${conGuia("receta")} target="_blank" rel="noopener noreferrer">Mandar foto de mi receta</a>
${visibles.length >= 3 ? `<div class="receta-fotos" aria-hidden="true">${visibles.slice(0, 3).map((p) => `<img src="${html(urlImagen(p.images[0].url, { width: 128 }))}" alt="">`).join("")}</div>` : ""}
</div>
</div></section>`}

${doctores.length ? "" : `<section class="seccion" aria-labelledby="consultorio"><div class="wrap">
<p class="kicker">Junto a la farmacia</p>
<h2 id="consultorio">Consultorio de al lado</h2>
<div class="consultorio">
<article class="tarjeta tarjeta-marca">${icono("consulta")}<h3>Consulta médica general</h3>${f.precioConsulta ? `<p class="precio-grande">${pesos(f.precioConsulta)} <small>MXN</small></p>` : ""}<p>Te atiende un médico general a un lado de la farmacia.</p><a class="boton boton-acento" href="${html(whatsapp(f, "Quiero una consulta médica general."))}"${conGuia("consulta")} target="_blank" rel="noopener noreferrer">Agendar consulta</a></article>
<article class="tarjeta">${icono("enfermeria")}<h3>Enfermería</h3>${f.enfermeriaDomicilio ? `<p class="precio-medio">A domicilio ${pesos(f.enfermeriaDomicilio)} <small>MXN</small></p><p>En el consultorio o en tu casa. Pregunta por el servicio que necesitas.</p><a class="enlace" href="${html(whatsapp(f, "Quiero enfermería a domicilio."))}"${conGuia("enfermeria")} target="_blank" rel="noopener noreferrer">Pedir enfermería a domicilio →</a>` : `<p>Pregunta por el servicio que necesitas y te decimos si se hace en el consultorio.</p><a class="enlace" href="${html(whatsapp(f, "Quiero preguntar por un servicio de enfermería."))}"${conGuia("enfermeria")} target="_blank" rel="noopener noreferrer">Preguntar por WhatsApp →</a>`}</article>
<article class="tarjeta">${icono("estudios")}<h3>Estudios y laboratorios</h3><p>${f.estudiosEn ? `Tus estudios y laboratorios en ${html(f.estudiosEn)}. ` : ""}Si tu médico te los pidió, te ayudamos a agendarlos.</p>${f.estudiosImagen ? `<a class="enlace" href="#estudios-imagen">Ver precios de estudios de imagen →</a>` : `<a class="enlace" href="${html(whatsapp(f, "Quiero hacerme estudios o laboratorios."))}"${conGuia("estudios")} target="_blank" rel="noopener noreferrer">Agendar estudios →</a>`}</article>
</div>
</div></section>`}

${seccionEstudiosImagen(f)}

${f.enfoqueCirugia ? "" : seccionRed}

${seccionEmpresas(f)}

${f.mostrarMembresia ? seccionMembresia(f, membresia, altaMembresia) : ""}

<section class="seccion seccion-suave" aria-labelledby="ubicacion"><div class="wrap ubicacion">
<div><h2 id="ubicacion">Visítanos</h2>
<ul class="datos"><li>${icono("ubicacion")}<span>${html(f.direccion)}</span></li><li>${icono("reloj")}<span>${html(f.horario)}</span></li><li>${icono("telefono")}<span><a href="tel:+${f.whatsapp}">${f.telefonoVisible}</a> · WhatsApp y llamadas</span></li></ul>
<div class="hero-acciones"><a class="boton" href="${comoLlegar(f)}" target="_blank" rel="noopener noreferrer">Cómo llegar</a><a class="boton-sec" href="${html(asesor)}" target="_blank" rel="noopener noreferrer">Platica con un asistente</a></div>
${puentes(f)}
${f.retrato && f.foto ? `<figure class="fachada"><img loading="lazy" src="${f.foto.base}-640.webp" srcset="${f.foto.base}-640.webp 640w, ${f.foto.base}-1080.webp 1080w" sizes="(min-width: 760px) 40vw, 100vw" width="${f.foto.ancho}" height="${f.foto.alto}" alt="${html(f.foto.alt)}"><figcaption>${icono("ubicacion")}Así nos encuentras</figcaption></figure>` : ""}</div>
${
  // Sin dirección confirmada el mapa caía en otra parte de la ciudad, sin marcador: no se muestra.
  f.direccionConfirmada
    ? `<iframe class="mapa" title="Mapa: ${html(f.mapa)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(f.mapa)}&amp;hl=es&amp;output=embed"></iframe>`
    : ""
}
</div></section>
</main>
<footer class="pie"><div class="wrap">
<img src="${f.logo}" alt="${html(f.nombre)}" width="150" height="41" loading="lazy">
<p><strong>Responsable sanitario:</strong> ${html(f.responsableSanitario)}${f.cedulaResponsable ? ` · Cédula profesional ${html(f.cedulaResponsable)}` : ""}</p>
<p>Consulte a su médico. Los medicamentos de venta libre se anuncian con precio en pesos mexicanos (MXN); los que requieren receta se surten presentándola.</p>
<p class="pie-911">¿Es una emergencia? <a href="tel:911">Llama al 911</a></p>
<p class="legal">${AVISO_COFEPRIS} · <a href="/privacidad">Aviso de privacidad</a>${f.powered === false ? "" : ` · Powered by <a href="/">Lymbika</a>`}</p>
</div></footer>
<dialog class="guia" id="guia" aria-labelledby="guia-titulo"></dialog>
<script>window.FARMACIA_GUIA=${jsonEnScript({ nombre: saludo(f), whatsapp: f.whatsapp, telefono: f.telefonoVisible, correo: f.correo, api: process.env.NEXT_PUBLIC_BACKEND_URL ?? null, zona: f.zona, pasos: guia(f, membresia, doctores, f.especialistas, red) })}</script>
<script src="/unidades/farmacia-guia.js" defer></script>${red.length ? `\n<script src="/unidades/farmacia-red.js" defer></script>` : ""}
${barraPresupuesto(f)}
${f.buscador || f.estudiosImagen || f.presupuesto ? `<script src="/unidades/farmacia-buscador.js" defer></script>` : ""}
${process.env.NEXT_PUBLIC_BACKEND_URL ? `<script src="/unidades/farmacia-conteo.js" data-backend="${html(process.env.NEXT_PUBLIC_BACKEND_URL)}"${process.env.LYMBIKA_CONTEO_FORZAR === "1" ? " data-forzar" : ""} defer></script>` : ""}
${doctores.length && process.env.NEXT_PUBLIC_BACKEND_URL ? `<script src="/unidades/farmacia-practica.js" data-backend="${html(process.env.NEXT_PUBLIC_BACKEND_URL)}" defer></script>` : ""}
<nav class="cta-movil" aria-label="Contacto rápido">${doctores.length ? `<a class="cta-agenda" href="${html(whatsapp(f, "Quiero agendar una consulta."))}"${conGuia("cita-0")} target="_blank" rel="noopener noreferrer">${icono("calendario")}Agendar</a>` : ""}<a class="cta-llamar" href="tel:+${f.whatsapp}">${icono("telefono")}Llamar</a></nav>
</body>
</html>`;

  const headers: Record<string, string> = { "Content-Type": "text/html; charset=utf-8" };
  if (!indexar) headers["X-Robots-Tag"] = "noindex, nofollow";
  return new Response(documento, { headers });
}
