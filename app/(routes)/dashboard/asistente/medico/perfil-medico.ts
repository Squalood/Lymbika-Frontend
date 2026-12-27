import { esQuirurgica, perfilDe } from "../consulta/especialidades";

/**
 * Perfil del médico para su entorno (27-dic-2026): general, especialista o cirujano.
 * Primero lo que dice Strapi (`GET /paquetes-cirugia/mi-perfil`: sale de su especialidad y
 * dirección puede corregirlo); si esa ruta no responde (paquetes pausados), se deduce de la
 * especialidad escrita en sus datos de receta con las mismas reglas del consultorio.
 */
export type PerfilMedico = "general" | "especialista" | "cirujano";

export function perfilMedico(desdeStrapi: PerfilMedico | null | undefined, especialidad: string | null | undefined): PerfilMedico {
  if (desdeStrapi === "general" || desdeStrapi === "especialista" || desdeStrapi === "cirujano") return desdeStrapi;
  if (esQuirurgica(especialidad)) return "cirujano";
  return perfilDe(especialidad) ? "especialista" : "general";
}

export const NOMBRE_PERFIL: Record<PerfilMedico, string> = {
  general: "Medicina general",
  especialista: "Especialista",
  cirujano: "Cirujano",
};
