import { cookies } from "next/headers";
import { doctorAsignado, esSoloDoctor } from "@/app/data/services/case-admin-service";

/**
 * ¿Se pinta el entorno del médico (Lymbika OS)? (22-dic-2026, Dr. Parra: «¿por qué el Dr. Torres
 * tiene otra carátula?»). El doctor de la red siempre. Quien además dirige y tiene ficha de doctor
 * puede «Atender como médico» (cookie `lymbika-vista=medico`) y volver a dirección cuando quiera.
 * Solo cambia la pantalla: lo que cada quien ve lo sigue decidiendo Strapi.
 */
export const COOKIE_VISTA = "lymbika-vista";

export async function vistaMedico(): Promise<{ activa: boolean; puedeCambiar: boolean }> {
  const [solo, doctor, jar] = await Promise.all([esSoloDoctor(), doctorAsignado(), cookies()]);
  if (solo) return { activa: true, puedeCambiar: false };
  if (!doctor) return { activa: false, puedeCambiar: false };
  return { activa: jar.get(COOKIE_VISTA)?.value === "medico", puedeCambiar: true };
}
