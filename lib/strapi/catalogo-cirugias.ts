import { strapiLista } from "./client";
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
      })),
  };
}
