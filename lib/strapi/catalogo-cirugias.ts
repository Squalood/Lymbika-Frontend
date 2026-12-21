import { strapiGet, strapiLista } from "./client";
import { sinAcentos } from "@/lib/utils";
import { imgUrl, urlImagen, urlPoster } from "@/lib/media";
import { getPackageItems } from "@/lib/package-items";
import type { PackageItemType } from "@/types/medical-service";
import respaldo from "@/lib/unidades/catalogo-respaldo.json";

/** Cirugía tal como la usa el selector de las unidades (`public/unidades/app.js`). */
export type CirugiaCatalogo = {
  clave: string;
  paciente: string;
  medico: string;
  sinonimos: string[];
  especialidad: { nombre: string; slug: string } | null;
  grupo: string | null;
  tecnica: string | null;
  destacado: boolean;
  orden: number;
  /** Slug del medical-service ligado en Strapi (`medical_service`); null en el respaldo o si no se ligó. */
  servicio: string | null;
  /**
   * Procedimiento que lymbika.com ofrece en la sede (tarifa de la sede o landing de neurocirugía)
   * pero que aún no tiene registro en `catalogo-cirugia`: se arma con el nombre del servicio.
   */
  agregada?: boolean;
};

type CirugiaStrapi = {
  clave: string;
  nombrePaciente: string;
  nombreMedico: string;
  sinonimos: string | null;
  grupo: string | null;
  tecnica: string | null;
  destacado: boolean | null;
  orden: number | null;
  especialidad: { serviceName: string; slug: string } | null;
  medical_service: { slug: string } | null;
};

// Solo lo que pinta el selector. `sedesPorConfirmar` y `notaValidacion` son privados en Strapi.
const CAMPOS = [
  "fields[0]=clave",
  "fields[1]=nombrePaciente",
  "fields[2]=nombreMedico",
  "fields[3]=sinonimos",
  "fields[4]=grupo",
  "fields[5]=tecnica",
  "fields[6]=destacado",
  "fields[7]=orden",
  "populate[especialidad][fields][0]=serviceName",
  "populate[especialidad][fields][1]=slug",
  "populate[medical_service][fields][0]=slug",
  "sort[0]=orden:asc",
  "pagination[pageSize]=500",
].join("&");

/** Sinónimos capturados en el admin: separados por coma, punto y coma o renglón. */
const separar = (texto: string | null) =>
  (texto ?? "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);

/**
 * Cirugías publicadas que Lymbika coordina en una sede (slug del hospital).
 *
 * Mientras la colección `catalogo-cirugia` no exista o esté vacía en el Strapi del entorno
 * (antes de desplegar el backend y correr la importación), cae al respaldo generado del
 * catálogo maestro con solo los registros de sede confirmada. En cuanto Strapi devuelve
 * al menos un registro de la sede, manda Strapi y el equipo lo edita sin tocar código.
 */
export async function getCatalogoSede(
  sede: string
): Promise<{ origen: "strapi" | "respaldo"; items: CirugiaCatalogo[] }> {
  const lista = await strapiLista<CirugiaStrapi>(
    `catalogo-cirugias?filters[sedes][slug][$eq]=${encodeURIComponent(sede)}&${CAMPOS}`,
    "catalogo-cirugias"
  );
  if (lista.length) {
    return {
      origen: "strapi",
      items: lista.map((c) => ({
        clave: c.clave,
        paciente: c.nombrePaciente,
        medico: c.nombreMedico,
        sinonimos: separar(c.sinonimos),
        especialidad: c.especialidad
          ? { nombre: c.especialidad.serviceName.trim(), slug: c.especialidad.slug }
          : null,
        grupo: c.grupo || null,
        tecnica: c.tecnica || null,
        destacado: !!c.destacado,
        orden: c.orden ?? 1000,
        servicio: c.medical_service?.slug ?? null,
      })),
    };
  }
  return {
    origen: "respaldo",
    items: respaldo
      .filter((c) => c.sedes.includes(sede))
      .map((c) => ({
        clave: c.clave,
        paciente: c.paciente,
        medico: c.medico,
        sinonimos: c.sinonimos,
        especialidad: c.especialidad,
        grupo: c.grupo,
        tecnica: c.tecnica,
        destacado: c.destacado,
        orden: c.orden,
        servicio: null,
      })),
  };
}

// ── Precios de las unidades ──────────────────────────────────────────────────

/** Precio que muestra el subsitio: el mismo `service_rate` que pintan las landings de procedimiento. */
export type PrecioUnidad = {
  /** MXN. */
  precio: number;
  /** Hay más de un paquete: se muestra como "desde". */
  desde: boolean;
  /** Landing del procedimiento en lymbika.com (`#package` cuando el precio es un paquete que la landing muestra). */
  url: string | null;
  paquete: string | null;
  /**
   * La sede no tiene paquete propio en la landing: el precio es el que destaca la landing
   * (hero o paquete más barato) y el asesor confirma el de la sede.
   */
  referencia?: boolean;
};

export type PreciosUnidad = {
  /** Por `clave` de catalogo-cirugia. */
  cirugias: Record<string, PrecioUnidad>;
  /** Foto del procedimiento (la `image` del medical_service, la misma de lymbika.com), por `clave`. */
  fotos: Record<string, string>;
  /**
   * Video del hero de la landing (`landingHero.hero_video`, mp4 en CloudFront), por `clave`.
   * La ficha lo pinta con su póster `_poster.webp` y solo lo descarga al abrirse.
   */
  videos: Record<string, { src: string; poster: string }>;
  consultaRenal: PrecioUnidad | null;
  hemodialisis: PrecioUnidad | null;
  consultaNeuro: PrecioUnidad | null;
};

/** Médico de la red que atiende en la sede ("Quién te atiende"). */
export type DoctorUnidad = {
  nombre: string;
  slug: string;
  foto: string | null;
  especialidad: string | null;
  /** `object-position` de la foto en la tarjeta (4:5) cuando el retrato no está centrado arriba. */
  encuadre?: string;
  /** Lo que la ficha de Strapi publica (lo usa Lymbika Centro de Atención, 21-dic-2026). */
  precio?: number | null;
  ubicacion?: string | null;
  dias?: string | null;
  /** «11:00 a 18:00»; null si falta o está mal capturado (cierre antes de la apertura). */
  horario?: string | null;
};

type DoctorStrapi = {
  doctorName: string;
  slug: string;
  /** Precio de consulta del médico (MXN, con IVA). */
  priceCon?: number | null;
  image?: { url: string }[] | null;
  mainImage?: { url: string } | null;
  services?: { serviceName: string }[] | null;
  location?: string | null;
  dayAvailable?: string | null;
  startAvailability?: string | null;
  closedAvailability?: string | null;
};

/** «11:00:00» y «18:00:00» → «11:00 a 18:00»; null si falta alguno o el cierre no va después. */
function horarioDoctor(desde?: string | null, hasta?: string | null) {
  if (!desde || !hasta) return null;
  const a = desde.slice(0, 5);
  const b = hasta.slice(0, 5);
  return a < b ? `${a} a ${b}` : null;
}

type TarifaStrapi = {
  id: number;
  price: number | null;
  package_label: string | null;
  /** Conceptos del paquete: una tarifa con conceptos es un paquete de la landing (`sections/package.tsx`). */
  items?: PackageItemType[] | null;
  package_items?: string[] | null;
  medical_service: {
    name: string;
    slug: string;
    has_landing_page?: boolean | null;
    specialty?: { slug: string; serviceName?: string | null } | null;
    image?: { url: string } | null;
    /** `price_display` es el precio que destaca el hero de la landing (texto libre: "Desde $73,840 MXN"). */
    landingHero?: { price_display?: string | null; hero_video?: { url: string } | null } | null;
  } | null;
  doctor?: DoctorStrapi | null;
};

const CAMPOS_TARIFA = [
  "fields[0]=price",
  "fields[1]=package_label",
  "fields[2]=package_items",
  "populate[medical_service][fields][0]=name",
  "populate[medical_service][fields][1]=slug",
  "populate[medical_service][fields][2]=has_landing_page",
  "populate[medical_service][populate][specialty][fields][0]=slug",
  "populate[medical_service][populate][specialty][fields][1]=serviceName",
  "populate[medical_service][populate][image][fields][0]=url",
  "populate[medical_service][populate][landingHero][fields][0]=price_display",
  "populate[medical_service][populate][landingHero][populate][hero_video][fields][0]=url",
  "populate[items][fields][0]=text",
  "populate[doctor][fields][0]=doctorName",
  "populate[doctor][fields][1]=slug",
  "populate[doctor][fields][2]=priceCon",
  "populate[doctor][populate][image][fields][0]=url",
  "populate[doctor][populate][services][fields][0]=serviceName",
  "pagination[pageSize]=500",
].join("&");

/**
 * Todas las tarifas publicadas (las de servicios sin publicar llegan sin medical_service).
 * Incluye las de precio 0 ("sin precio publicado"): el servicio puede tener precio en el hero
 * de su landing. Cada cálculo descarta las de precio 0 donde toma el precio de la tarifa.
 */
async function tarifasPublicadas(): Promise<TarifaStrapi[]> {
  const todas: TarifaStrapi[] = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const res = await strapiGet<TarifaStrapi[]>(
      `service-rates?${CAMPOS_TARIFA}&pagination[page]=${pagina}`,
      "precios-unidades"
    );
    if (!Array.isArray(res?.data)) break;
    todas.push(...res.data);
    if (pagina >= (res.meta?.pagination?.pageCount ?? 1)) break;
  }
  return todas.filter((t) => t.medical_service?.slug);
}

/** Si ningún médico de la consulta de neurocirugía tiene `priceCon`, se muestra esto (Dr. Parra, 6-dic-2026). */
const CONSULTA_NEURO_RESPALDO = 1200;

/**
 * Precio de una consulta: el `priceCon` de los médicos ligados a sus tarifas, que es el precio
 * de consulta que el equipo captura en la ficha de cada médico. El `price` de esas tarifas
 * (service_rate) está capturado sin el IVA de 8 % ($1,111.11 en vez de $1,200), así que solo
 * se usa si ningún médico tiene `priceCon`. Si los médicos cobran distinto, sale "desde".
 */
function precioConsulta(tarifas: TarifaStrapi[], sede: string, respaldo?: number): PrecioUnidad | null {
  const deTarifa = precioEnSede(tarifas, sede);
  const porMedico = [...new Set(tarifas.map((t) => t.doctor?.priceCon ?? 0).filter((p) => p > 0))];
  if (porMedico.length) {
    return { precio: Math.min(...porMedico), desde: porMedico.length > 1, url: deTarifa?.url ?? null, paquete: null };
  }
  if (deTarifa) return deTarifa;
  return respaldo ? { precio: respaldo, desde: false, url: null, paquete: null } : null;
}

const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "y", "con", "en", "para", "un", "una", "por", "a", "o", "al"]);

/**
 * Palabras comparables de un nombre: sin acentos, sin lo que va entre paréntesis y truncadas
 * a 7 letras, para que "laparoscópica"/"laparoscópico" o "piernas"/"pierna" cuenten igual.
 */
function palabras(nombre: string): Set<string> {
  return new Set(
    sinAcentos(nombre)
      .replace(/\([^)]*\)/g, " ")
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((p) => p && !VACIAS.has(p))
      .map((p) => p.slice(0, 7))
  );
}

const contenido = (chico: Set<string>, grande: Set<string>) =>
  chico.size > 0 && [...chico].every((p) => grande.has(p));

/**
 * Respaldo para las cirugías sin `medical_service` ligado en Strapi: empate por nombre.
 * El nombre del servicio cabe completo en el nombre médico, el del paciente o un sinónimo,
 * o el nombre médico (de 2+ palabras) cabe completo en el del servicio. Gana el empate más
 * exacto; la misma especialidad desempata. Los sinónimos de una sola palabra no cuentan:
 * "parto" o "amígdalas" empataban exacto con el servicio genérico ("Parto", "Amigdalectomía")
 * y le ganaban a "Parto sin dolor" o a la adenoamigdalectomía.
 */
function servicioPorNombre(cirugia: CirugiaCatalogo, servicios: TarifaStrapi["medical_service"][]) {
  const medico = palabras(cirugia.medico);
  const nombres = [cirugia.medico, cirugia.paciente, ...cirugia.sinonimos]
    .map(palabras)
    .filter((n, i) => i < 2 || n.size > 1);
  let mejor: { slug: string; puntos: number } | null = null;
  for (const s of servicios) {
    if (!s) continue;
    const ps = palabras(s.name);
    let puntos = 0;
    for (const n of nombres) {
      if (contenido(ps, n)) puntos = Math.max(puntos, ps.size === n.size ? 3 : 2 - (n.size - ps.size) * 0.1);
    }
    if (!puntos && medico.size >= 2 && contenido(medico, ps)) puntos = 2 - (ps.size - medico.size) * 0.1;
    if (!puntos) continue;
    if (cirugia.especialidad?.slug && s.specialty?.slug === cirugia.especialidad.slug) puntos += 0.5;
    if (!mejor || puntos > mejor.puntos) mejor = { slug: s.slug, puntos };
  }
  return mejor?.slug ?? null;
}

const textoTarifa = (t: TarifaStrapi) => (t.items ?? []).map((i) => sinAcentos(i.text ?? "")).join(" | ");
const esDeHospital = (t: TarifaStrapi) => (t.items ?? []).some((i) => /^\s*paciente\s/.test(sinAcentos(i.text ?? "")));
const esDeSede: Record<string, (t: TarifaStrapi) => boolean> = {
  "star-medica": (t) => textoTarifa(t).includes("star medica"),
  ume: (t) => /\bume\b/.test(textoTarifa(t)),
};

/** Debajo de esto una tarifa quirúrgica es un error de captura (p. ej. 33.26 en vez de 33,260). */
const MINIMO_CIRUGIA = 1000;

/**
 * Precio de un servicio en la sede. Las tarifas quirúrgicas llevan el hospital como concepto
 * ("Paciente Star Médica"): si hay de esta sede, se usa la más barata de ellas; si solo hay de
 * otros hospitales, no se muestra precio (sería de otro lugar). Las que no son de ningún
 * hospital (consulta, hemodiálisis) valen para cualquier sede.
 */
function precioEnSede(todas: TarifaStrapi[], sede: string): PrecioUnidad | null {
  const tarifas = todas.filter((t) => (t.price ?? 0) > 0);
  if (!tarifas.length) return null;
  const deSede = tarifas.filter(esDeSede[sede] ?? (() => false));
  const usables = deSede.length ? deSede : tarifas.some(esDeHospital) ? [] : tarifas;
  if (!usables.length) return null;
  const barata = usables.reduce((a, b) => ((b.price ?? 0) < (a.price ?? 0) ? b : a));
  const ms = barata.medical_service!;
  const base = ms.specialty?.slug ? `/specialty/${ms.specialty.slug}/${ms.slug}` : null;
  return {
    precio: barata.price ?? 0,
    desde: usables.length > 1,
    url: base && deSede.length ? `${base}?paquete=${barata.id}` : base,
    paquete: barata.package_label?.trim() || null,
  };
}

/** Primer número de un texto de precio ("Desde $73,840 MXN", "$32,000.00", "Desde 49,999"). */
function leerPrecio(texto?: string | null): { precio: number; desde: boolean } | null {
  const numero = texto?.match(/\d[\d,]*(?:\.\d+)?/)?.[0];
  const precio = numero ? Math.round(Number(numero.replace(/,/g, ""))) : 0;
  return precio > 0 ? { precio, desde: /desde/i.test(texto!) } : null;
}

/**
 * Precio de un procedimiento con landing, el mismo que ve el paciente en
 * /specialty/[esp]/[servicio]:
 * 1. Paquete de la sede: tarifa con conceptos (las que pinta `sections/package.tsx`) cuyo
 *    concepto nombra la sede. El enlace lleva a `#package`.
 * 2. Si no hay, el precio que destaca la landing: `landingHero.price_display` y, si el hero
 *    no trae precio, su paquete más barato. Se marca como `referencia` (es de otro hospital).
 * Una tarifa de paquete debajo de MINIMO_CIRUGIA es un error de captura y no cuenta.
 */
function precioDeLanding(tarifas: TarifaStrapi[], sede: string): PrecioUnidad | null {
  if (!tarifas.length) return null;
  const ms = tarifas[0].medical_service!;
  const base = ms.specialty?.slug ? `/specialty/${ms.specialty.slug}/${ms.slug}` : null;
  const paquetes = tarifas.filter((t) => getPackageItems(t).length > 0 && (t.price ?? 0) >= MINIMO_CIRUGIA);
  const barata = (lista: TarifaStrapi[]) => lista.reduce((a, b) => ((b.price ?? 0) < (a.price ?? 0) ? b : a));
  const deSede = paquetes.filter(esDeSede[sede] ?? (() => false));
  if (deSede.length) {
    const t = barata(deSede);
    return { precio: t.price ?? 0, desde: deSede.length > 1, url: base && `${base}#package`, paquete: t.package_label?.trim() || null };
  }
  const hero = leerPrecio(ms.landingHero?.price_display);
  if (hero && hero.precio >= MINIMO_CIRUGIA) return { ...hero, url: base, paquete: null, referencia: true };
  if (paquetes.length) {
    const t = barata(paquetes);
    return { precio: t.price ?? 0, desde: paquetes.length > 1, url: base && `${base}#package`, paquete: null, referencia: true };
  }
  return null;
}

/** Precio de una cirugía: el de su landing si la tiene; si no, el de la tarifa de la sede. */
function precioCirugia(tarifas: TarifaStrapi[], sede: string): PrecioUnidad | null {
  if (tarifas[0]?.medical_service?.has_landing_page) return precioDeLanding(tarifas, sede);
  const precio = precioEnSede(tarifas, sede);
  return precio && precio.precio >= MINIMO_CIRUGIA ? precio : null;
}

/**
 * Procedimientos que lymbika.com ofrece en la sede y que `catalogo-cirugia` todavía no tiene:
 * los que tienen una tarifa de la sede ("Paciente Star Médica") y, como neurocirugía es la
 * especialidad principal de ambas sedes, todos los de neurocirugía con landing. Quedan fuera
 * consultas y nefrología (van en sus propias tarjetas). Se muestran con el nombre del servicio
 * hasta que el equipo les dé su registro con nombre para paciente y sinónimos.
 */
function agregadasDeSede(sede: string, porServicio: Map<string, TarifaStrapi[]>, ligados: Set<string>): CirugiaCatalogo[] {
  const deSede = esDeSede[sede] ?? (() => false);
  const agregadas: CirugiaCatalogo[] = [];
  for (const [slug, tarifas] of porServicio) {
    const ms = tarifas[0].medical_service!;
    const esp = ms.specialty;
    if (ligados.has(slug) || esp?.slug === "nefrologia" || /consulta/.test(slug)) continue;
    const conTarifaDeSede = tarifas.some((t) => deSede(t) && (t.price ?? 0) >= MINIMO_CIRUGIA);
    const neuro = esp?.slug === "neurocirugia" && !!ms.has_landing_page;
    if (!conTarifaDeSede && !neuro) continue;
    agregadas.push({
      clave: `ms-${slug}`,
      paciente: ms.name.trim(),
      medico: ms.name.trim(),
      sinonimos: [],
      especialidad: esp ? { nombre: (esp.serviceName ?? esp.slug).trim(), slug: esp.slug } : null,
      grupo: null,
      tecnica: null,
      destacado: false,
      orden: 2000,
      servicio: slug,
      agregada: true,
    });
  }
  return agregadas.sort((a, b) => a.paciente.localeCompare(b.paciente, "es"));
}

/**
 * Servicios ligados en catalogo-cirugia que no tienen ninguna tarifa: su landing puede traer
 * precio en el hero. Se piden aparte (pocos, por slug) y entran como una "tarifa" sin precio
 * para que `precioDeLanding` lea el hero.
 */
async function serviciosSinTarifa(slugs: string[]): Promise<TarifaStrapi[]> {
  if (!slugs.length) return [];
  const filtro = slugs.map((s, i) => `filters[slug][$in][${i}]=${encodeURIComponent(s)}`).join("&");
  const lista = await strapiLista<NonNullable<TarifaStrapi["medical_service"]>>(
    `medical-services?${filtro}&fields[0]=name&fields[1]=slug&fields[2]=has_landing_page` +
      `&populate[specialty][fields][0]=slug&populate[specialty][fields][1]=serviceName` +
      `&populate[image][fields][0]=url&populate[landingHero][fields][0]=price_display` +
      `&populate[landingHero][populate][hero_video][fields][0]=url` +
      `&pagination[pageSize]=${slugs.length}`,
    "servicios-unidades"
  );
  return lista.map((ms) => ({ id: 0, price: 0, package_label: null, medical_service: ms }));
}

/** Primer servicio que existe de una lista de slugs, o el primero cuyo nombre trae todas las palabras. */
function servicioPorSlugONombre(porServicio: Map<string, TarifaStrapi[]>, slugs: string[], palabrasClave: string[]) {
  const slug = slugs.find((s) => porServicio.has(s));
  if (slug) return porServicio.get(slug)!;
  for (const tarifas of porServicio.values()) {
    const nombre = sinAcentos(tarifas[0].medical_service!.name);
    if (palabrasClave.every((p) => nombre.includes(p))) return tarifas;
  }
  return [];
}

/**
 * Precios en MXN de las cirugías de la sede y de los servicios de nefrología, tomados de las
 * mismas tarifas (`service_rate`) que muestran las landings de procedimiento (ver
 * `precioDeLanding`). Agrega los procedimientos de la sede que faltan en catalogo-cirugia
 * (`agregadas`). Si Strapi falla o un procedimiento no tiene precio, ese precio queda fuera y
 * la página ofrece hablar con un asesor; nunca se inventa un precio.
 */
export async function getPreciosSede(
  sede: string,
  cirugias: CirugiaCatalogo[]
): Promise<
  PreciosUnidad & {
    doctores: DoctorUnidad[];
    /** Procedimientos de lymbika.com en la sede sin registro en catalogo-cirugia (ver `agregadasDeSede`). */
    agregadas: CirugiaCatalogo[];
  }
> {
  const tarifas = await tarifasPublicadas();
  const porServicio = new Map<string, TarifaStrapi[]>();
  for (const t of tarifas) {
    const slug = t.medical_service!.slug;
    porServicio.set(slug, [...(porServicio.get(slug) ?? []), t]);
  }
  const servicios = [...porServicio.values()].map((lista) => lista[0].medical_service);

  // Manda la relación catalogo-cirugia → medical_service que captura el equipo; el empate por
  // nombre solo cubre las cirugías sin servicio ligado. Si el servicio ligado no tiene precio,
  // se ofrece hablar con un asesor: nunca se toma el precio de otro procedimiento parecido.
  const ligados = new Set<string>();
  const slugDe = new Map<string, string | null>();
  for (const c of cirugias) {
    const slug = c.servicio ?? servicioPorNombre(c, servicios);
    slugDe.set(c.clave, slug);
    if (slug) ligados.add(slug);
  }
  const agregadas = agregadasDeSede(sede, porServicio, ligados);
  for (const t of await serviciosSinTarifa([...ligados].filter((s) => !porServicio.has(s)))) {
    porServicio.set(t.medical_service!.slug, [t]);
  }
  for (const c of agregadas) slugDe.set(c.clave, c.servicio);

  const precios: Record<string, PrecioUnidad> = {};
  const fotos: Record<string, string> = {};
  const videos: Record<string, { src: string; poster: string }> = {};
  for (const [clave, slug] of slugDe) {
    const lista = slug ? porServicio.get(slug) ?? [] : [];
    const foto = lista[0]?.medical_service?.image?.url;
    if (foto) fotos[clave] = urlImagen(imgUrl(foto), { width: 384 });
    const video = lista[0]?.medical_service?.landingHero?.hero_video?.url;
    if (video) videos[clave] = { src: imgUrl(video), poster: urlPoster(imgUrl(video)) || fotos[clave] || "" };
    const precio = lista.length ? precioCirugia(lista, sede) : null;
    if (precio) precios[clave] = precio;
  }
  return {
    doctores: await doctoresDeSede(),
    cirugias: precios,
    fotos,
    videos,
    agregadas,
    consultaRenal: precioConsulta(
      servicioPorSlugONombre(porServicio, ["consulta-nefrologica", "consulta-de-nefrologia", "consulta-nefrologia"], ["consulta", "nefrolog"]),
      sede
    ),
    consultaNeuro: precioConsulta(
      servicioPorSlugONombre(porServicio, ["consulta-de-neurocirugia", "consulta-neurocirugia", "consulta-neuroquirurgica"], ["consulta", "neurocir"]),
      sede,
      CONSULTA_NEURO_RESPALDO
    ),
    hemodialisis: precioEnSede(
      servicioPorSlugONombre(porServicio, ["sesion-de-hemodialisis", "hemodialisis"], ["sesion", "hemodialisis"]),
      sede
    ),
  };
}

/**
 * "Quién te atiende": lista curada por el Dr. Parra (7-dic-2026), la misma en ambas sedes.
 * Antes salía de las tarifas y del campo libre `location`, pero traía especialistas que no
 * corresponden. `doctor` no tiene en Strapi un campo para marcarlo; si se agrega, esta lista
 * se sustituye por ese campo. Solo se muestran los publicados y con retrato; neurocirugía
 * va primero y luego el orden de la lista.
 * Pendientes, a decidir por el Dr. Parra: proctología y angiología.
 */
export const DOCTORES_UNIDADES = [
  "dr-jose-orlando-guinto-nava",
  "dra-cecilia-torres-veloz",
  "dr-fernando-santana-pena",
  "dra-ana-karen-ramirez-iracheta",
  "dr-francisco-marcelo-anchondo-nores",
  "dr-johan-alvarado-alvarado",
  "dr-miguel-angel-zatarain-ontiveros",
  "dr-christian-h-ordonez-t",
  "dr-jorge-arturo-blanco",
  "dr-jose-gerardo-rodriguez-diaz-1",
  "dr-alejandro-ortiz-arroyo-1",
  "dr-jonathan-adalid-ledezma-vazquez",
  "dra-dalila-lopez-flores",
];

/** Especialidad que se muestra en lugar de la de Strapi (lo que el paciente busca en la sede). */
const ESPECIALIDAD_EN_UNIDADES: Record<string, string> = {
  "dr-alejandro-ortiz-arroyo-1": "Cardiología · Cateterismo",
  // Capturada en el admin (7-dic-2026) pero aún sin publicar: la versión publicada no la trae.
  "dr-jorge-arturo-blanco": "Medicina interna",
};

/**
 * Médicos cuya foto en la sede sale de `mainImage` en vez de `image[0]`, con su encuadre.
 * Dra. Iracheta (8-dic-2026, pedido del Dr. Parra): su `image[0]` es un avatar de 160 px que
 * se ve pixelado; la portada (820×756) la muestra escribiendo y ella queda a la derecha.
 */
const FOTO_EN_UNIDADES: Record<string, { encuadre: string }> = {
  "dra-ana-karen-ramirez-iracheta": { encuadre: "78% 30%" },
};

/**
 * Especialistas de la red en Juárez para Lymbika Centro de Atención: la lista curada de Star
 * Médica y UME y después `extra` (slugs de la configuración del centro).
 */
export async function getEspecialistasRed(extra: string[] = []): Promise<DoctorUnidad[]> {
  const nuevos = extra.filter((s) => !DOCTORES_UNIDADES.includes(s));
  const [base, mas] = await Promise.all([doctoresDeSede(), nuevos.length ? doctoresDeSede(nuevos, "doctores-red-extra") : Promise.resolve([])]);
  return [...base, ...mas];
}

async function doctoresDeSede(slugs: string[] = DOCTORES_UNIDADES, etiqueta = "doctores-unidades"): Promise<DoctorUnidad[]> {
  const filtro = slugs.map((s, i) => `filters[slug][$in][${i}]=${encodeURIComponent(s)}`).join("&");
  const lista = await strapiLista<DoctorStrapi>(
    `doctors?${filtro}&fields[0]=doctorName&fields[1]=slug&fields[2]=priceCon&fields[3]=location&fields[4]=dayAvailable` +
      `&fields[5]=startAvailability&fields[6]=closedAvailability&populate[image][fields][0]=url` +
      `&populate[mainImage][fields][0]=url&populate[services][fields][0]=serviceName&pagination[pageSize]=${slugs.length}`,
    etiqueta
  );
  const neuro = (d: DoctorUnidad) => (/neuro/i.test(d.especialidad ?? "") ? 0 : 1);
  return lista
    .map((d): DoctorUnidad => {
      const especial = FOTO_EN_UNIDADES[d.slug];
      const foto = (especial && d.mainImage?.url) || d.image?.[0]?.url;
      return {
        nombre: d.doctorName.trim(),
        slug: d.slug,
        // image[0] es el retrato (mainImage suele ser una portada); variante de 384 px.
        foto: foto ? urlImagen(imgUrl(foto), { width: 384 }) : null,
        especialidad: ESPECIALIDAD_EN_UNIDADES[d.slug] ?? (d.services?.[0]?.serviceName?.trim() || null),
        ...(especial && d.mainImage?.url ? { encuadre: especial.encuadre } : {}),
        precio: d.priceCon && d.priceCon > 0 ? d.priceCon : null,
        ubicacion: d.location?.trim() || null,
        dias: d.dayAvailable?.trim().replace(/[.\s]+$/, "") || null,
        horario: horarioDoctor(d.startAvailability, d.closedAvailability),
      };
    })
    .filter((d) => d.foto)
    .sort((a, b) => neuro(a) - neuro(b) || slugs.indexOf(a.slug) - slugs.indexOf(b.slug));
}
