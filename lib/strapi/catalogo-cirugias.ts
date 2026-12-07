import { strapiGet, strapiLista } from "./client";
import { sinAcentos } from "@/lib/utils";
import { imgUrl, urlImagen } from "@/lib/media";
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
  /** Landing del procedimiento en lymbika.com (con `?paquete=` cuando el precio es de la sede). */
  url: string | null;
  paquete: string | null;
};

export type PreciosUnidad = {
  /** Por `clave` de catalogo-cirugia. */
  cirugias: Record<string, PrecioUnidad>;
  /** Foto del procedimiento (la `image` del medical_service, la misma de lymbika.com), por `clave`. */
  fotos: Record<string, string>;
  consultaRenal: PrecioUnidad | null;
  hemodialisis: PrecioUnidad | null;
  consultaNeuro: PrecioUnidad | null;
};

/** Médico de la red que atiende en la sede ("Quién te atiende"). */
export type DoctorUnidad = { nombre: string; slug: string; foto: string | null; especialidad: string | null };

type DoctorStrapi = {
  doctorName: string;
  slug: string;
  /** Precio de consulta del médico (MXN, con IVA). */
  priceCon?: number | null;
  image?: { url: string }[] | null;
  services?: { serviceName: string }[] | null;
};

type TarifaStrapi = {
  id: number;
  price: number | null;
  package_label: string | null;
  items?: { text: string | null }[] | null;
  medical_service: {
    name: string;
    slug: string;
    specialty?: { slug: string } | null;
    image?: { url: string } | null;
  } | null;
  doctor?: DoctorStrapi | null;
};

const CAMPOS_TARIFA = [
  "fields[0]=price",
  "fields[1]=package_label",
  "populate[medical_service][fields][0]=name",
  "populate[medical_service][fields][1]=slug",
  "populate[medical_service][populate][specialty][fields][0]=slug",
  "populate[medical_service][populate][image][fields][0]=url",
  "populate[items][fields][0]=text",
  "populate[doctor][fields][0]=doctorName",
  "populate[doctor][fields][1]=slug",
  "populate[doctor][fields][2]=priceCon",
  "populate[doctor][populate][image][fields][0]=url",
  "populate[doctor][populate][services][fields][0]=serviceName",
  "pagination[pageSize]=500",
].join("&");

/** Todas las tarifas publicadas (las de servicios sin publicar llegan sin medical_service). */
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
  return todas.filter((t) => t.medical_service?.slug && (t.price ?? 0) > 0);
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
function precioEnSede(tarifas: TarifaStrapi[], sede: string): PrecioUnidad | null {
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
 * mismas tarifas (`service_rate`) que muestran las landings de procedimiento. Si Strapi falla
 * o un procedimiento no tiene tarifa, ese precio queda fuera y la página ofrece cotizar por
 * WhatsApp; nunca se inventa un precio.
 */
export async function getPreciosSede(
  sede: string,
  cirugias: CirugiaCatalogo[]
): Promise<PreciosUnidad & { doctores: DoctorUnidad[] }> {
  const tarifas = await tarifasPublicadas();
  const porServicio = new Map<string, TarifaStrapi[]>();
  for (const t of tarifas) {
    const slug = t.medical_service!.slug;
    porServicio.set(slug, [...(porServicio.get(slug) ?? []), t]);
  }
  const servicios = [...porServicio.values()].map((lista) => lista[0].medical_service);

  // Manda la relación catalogo-cirugia → medical_service que captura el equipo; el empate por
  // nombre solo cubre las cirugías sin servicio ligado. Si el servicio ligado no tiene tarifa de
  // la sede, se ofrece WhatsApp: nunca se toma el precio de otro procedimiento parecido.
  const precios: Record<string, PrecioUnidad> = {};
  const fotos: Record<string, string> = {};
  for (const c of cirugias) {
    const slug = c.servicio ?? servicioPorNombre(c, servicios);
    const foto = slug ? porServicio.get(slug)?.[0]?.medical_service?.image?.url : null;
    if (foto) fotos[c.clave] = urlImagen(imgUrl(foto), { width: 384 });
    const precio = slug ? precioEnSede(porServicio.get(slug) ?? [], sede) : null;
    if (precio && precio.precio >= MINIMO_CIRUGIA) precios[c.clave] = precio;
  }
  return {
    doctores: await doctoresDeSede(sede, tarifas),
    cirugias: precios,
    fotos,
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

/** Palabra con la que el campo `location` del doctor nombra la sede. */
const UBICACION: Record<string, string> = { "star-medica": "star", ume: "ume" };

const aDoctorUnidad = (d: DoctorStrapi): DoctorUnidad => {
  const foto = d.image?.[0]?.url;
  return {
    nombre: d.doctorName.trim(),
    slug: d.slug,
    // image[0] es el retrato (mainImage suele ser una portada); variante de 384 px.
    foto: foto ? urlImagen(imgUrl(foto), { width: 384 }) : null,
    especialidad: d.services?.[0]?.serviceName?.trim() || null,
  };
};

/**
 * Médicos que atienden en la sede: los que tienen tarifas publicadas de esa sede y los que
 * la mencionan en su ubicación. Solo se muestran los que tienen retrato.
 */
async function doctoresDeSede(sede: string, tarifas: TarifaStrapi[]): Promise<DoctorUnidad[]> {
  const mapa = new Map<string, DoctorUnidad>();
  const deSede = esDeSede[sede] ?? (() => false);
  for (const t of tarifas) if (t.doctor?.slug && deSede(t)) mapa.set(t.doctor.slug, aDoctorUnidad(t.doctor));
  const palabra = UBICACION[sede];
  if (palabra) {
    const porUbicacion = await strapiLista<DoctorStrapi>(
      `doctors?filters[location][$containsi]=${encodeURIComponent(palabra)}&fields[0]=doctorName&fields[1]=slug&populate[image][fields][0]=url&populate[services][fields][0]=serviceName&pagination[pageSize]=50`,
      "doctores-unidades"
    );
    for (const d of porUbicacion) if (d.slug && !mapa.has(d.slug)) mapa.set(d.slug, aDoctorUnidad(d));
  }
  // Neurocirugía es la especialidad principal de las sedes: sus médicos van primero.
  const neuro = (d: DoctorUnidad) => (/neuro|columna/i.test(d.especialidad ?? "") ? 0 : 1);
  return [...mapa.values()]
    .filter((d) => d.foto)
    .sort((a, b) => neuro(a) - neuro(b) || a.nombre.localeCompare(b.nombre, "es"))
    .slice(0, 12);
}
