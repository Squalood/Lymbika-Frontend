import { getDoctorBySlug } from "@/lib/strapi/doctors";
import { imgUrl, urlImagen } from "@/lib/media";
import { strapiLista } from "@/lib/strapi/client";
import { getEspecialistasRed, type DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import { datosConsultorio, miPractica } from "../consulta/acciones";
import { perfilDe } from "../consulta/especialidades";
import type { DatosConsultorio } from "../consulta/tipos";

/**
 * Lo que las pantallas del médico necesitan saber de él, en un solo lugar: su membrete,
 * su práctica (citas, valoraciones) y su perfil. Dos perfiles (Dr. Parra, 21-dic-2026):
 * «al momento» (en la agenda de una página: Activemos práctica) y «por cita» (especialista o
 * cirujano: valoraciones y camino a la cirugía).
 */
type Leido<T> = { ok: true; data: T } | { ok: false; error: string };
/** `pre`: lo que ya trajo la lectura única de Inicio (membrete y práctica), para no pedirlo otra vez. */
export async function datosDelMedico(pre?: { datos: Leido<DatosConsultorio>; practica: Leido<Awaited<ReturnType<typeof miPractica>> extends { ok: true; data: infer D } ? D : never> }) {
  const [datos, practica] = pre ? [pre.datos, pre.practica] : await Promise.all([datosConsultorio(), miPractica()]);
  const p = practica.ok ? practica.data : null;
  const slug = p?.doctor?.slug ?? null;
  const ficha = slug ? await getDoctorBySlug(slug) : null;
  const img = ficha?.image?.[0]?.url;
  const m = datos.ok ? datos.data.membrete : {};
  const enPagina = !!slug && Object.values(FARMACIAS).some((f) => f.agenda?.some((a) => a.slug === slug));
  const porCita = !enPagina && !!perfilDe(m.especialidad) && !!p?.porCita;
  return {
    datos: datos.ok ? datos.data : null,
    errorDatos: datos.ok ? null : datos.error,
    practica: p,
    practicaOk: practica.ok,
    slug,
    foto: img ? urlImagen(img, { width: 256 }) : null,
    nombre: m.nombre || p?.doctor?.nombre?.trim() || "Doctor",
    especialidad: m.especialidad || null,
    enPagina,
    porCita,
  };
}

/** «Buenos días» con la hora de Ciudad Juárez. */
export function saludo(): string {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Ciudad_Juarez" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

// ── Tu red Lymbika (22-dic-2026) ─────────────────────────────────────────────
// Lo que el médico consulta sin salir de Inicio: especialistas de la red (la misma lista curada
// de las sedes) y hospitales del catálogo público. Solo lectura, con caché de Strapi.

export type HospitalRed = { nombre: string; foto: string | null; nivel: string | null; descripcion: string | null };

export async function redLymbika(): Promise<{ especialistas: DoctorUnidad[]; hospitales: HospitalRed[] }> {
  const [especialistas, hospitales] = await Promise.all([
    getEspecialistasRed().catch(() => [] as DoctorUnidad[]),
    strapiLista<{ hospitalName: string; precio?: string | null; descripcion?: string | null; imagen?: { url: string } | null }>(
      "hospitals?fields[0]=hospitalName&fields[1]=precio&fields[2]=descripcion&populate[imagen][fields][0]=url&sort=hospitalName:asc&pagination[pageSize]=60",
      "red-hospitales",
    ),
  ]);
  const NIVEL: Record<string, string> = { economico: "Económico", estandar: "Estándar", premium: "Premium" };
  return {
    especialistas,
    hospitales: hospitales
      .filter((h) => h.hospitalName?.trim())
      .map((h) => ({
        nombre: h.hospitalName.trim(),
        foto: h.imagen?.url ? urlImagen(imgUrl(h.imagen.url), { width: 384 }) : null,
        nivel: h.precio ? (NIVEL[h.precio] ?? null) : null,
        descripcion: h.descripcion?.trim() || null,
      })),
  };
}
