import { getDoctorBySlug } from "@/lib/strapi/doctors";
import { urlImagen } from "@/lib/media";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import { datosConsultorio, miPractica } from "../consulta/acciones";
import { perfilDe } from "../consulta/especialidades";

/**
 * Lo que las pantallas del médico necesitan saber de él, en un solo lugar: su membrete,
 * su práctica (citas, valoraciones) y su perfil. Dos perfiles (Dr. Parra, 21-dic-2026):
 * «al momento» (en la agenda de una página: Activemos práctica) y «por cita» (especialista o
 * cirujano: valoraciones y camino a la cirugía).
 */
export async function datosDelMedico() {
  const [datos, practica] = await Promise.all([datosConsultorio(), miPractica()]);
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
