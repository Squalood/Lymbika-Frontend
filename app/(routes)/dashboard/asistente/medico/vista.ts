import { cookies } from "next/headers";
import { cache } from "react";
import { esSoloDoctor, vistaDeDireccion } from "@/app/data/services/case-admin-service";

/**
 * ¿Se pinta el entorno del médico (Lymbika OS)? El doctor de la red siempre. Quien además dirige y
 * tiene ficha de doctor (28-dic-2026, Dr. Parra: «soy director y también atiendo») cambia entre
 * dirección (ve todo) y «Atender como médico» (solo sus pacientes). La vista la guarda Strapi en su
 * usuario (`PUT /operacion/mi-vista`) y ahí mismo aplica el límite; esta pantalla solo la lee de
 * `meta.vista` de `/cases`, así que se recuerda en cualquier dispositivo.
 */
export const COOKIE_VISTA = "lymbika-vista";

export const vistaMedico = cache(async (): Promise<{ activa: boolean; puedeCambiar: boolean }> => {
  const [solo, vista] = await Promise.all([esSoloDoctor(), vistaDeDireccion()]);
  if (solo) return { activa: true, puedeCambiar: false };
  if (!vista) return { activa: false, puedeCambiar: false };
  return { activa: vista.actual === "medico", puedeCambiar: true };
});

/** La cookie de antes (solo pantalla) ya no decide nada: se borra al cambiar de vista. */
export async function olvidarCookieVieja() {
  const jar = await cookies();
  if (jar.get(COOKIE_VISTA)) jar.delete(COOKIE_VISTA);
}
