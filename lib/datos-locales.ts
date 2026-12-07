/**
 * Lo que el dashboard guarda en el navegador por persona: la conversación
 * del asistente (sessionStorage, `asistente:<día>:u<id>`) y el estado de los
 * avisos (`avisos:*:u<id>`). Revisión de Adrián C11 y C12: la clave lleva el
 * id del usuario autenticado (nunca su nombre ni un respaldo "yo") y al
 * cerrar sesión se borra todo, para que quien entre después en el mismo
 * navegador no vea nada de la persona anterior.
 */

export const PREFIJOS_LOCALES = ["asistente:", "avisos:"] as const;

/** Sufijo de las claves de una persona; null si no hay id (entonces no se guarda nada). */
export function sufijoUsuario(id: number | string | null | undefined): string | null {
  if (typeof id === "number" && Number.isInteger(id) && id > 0) return `u${id}`;
  if (typeof id === "string" && /^[A-Za-z0-9]{1,64}$/.test(id)) return `u${id}`;
  return null;
}

function almacenes(): Storage[] {
  const r: Storage[] = [];
  try {
    r.push(window.sessionStorage);
  } catch {
    /* no disponible */
  }
  try {
    r.push(window.localStorage);
  } catch {
    /* no disponible */
  }
  return r;
}

/**
 * Borra las claves del asistente y de los avisos. Con `conservar`, deja solo
 * las que terminan en ese sufijo (las de la persona que está dentro).
 */
export function limpiarDatosLocales(conservar: string | null = null) {
  for (const s of almacenes()) {
    try {
      for (let i = s.length - 1; i >= 0; i--) {
        const k = s.key(i);
        if (!k || !PREFIJOS_LOCALES.some((p) => k.startsWith(p))) continue;
        if (conservar && k.endsWith(`:${conservar}`)) continue;
        s.removeItem(k);
      }
    } catch {
      /* sin almacenamiento */
    }
  }
}
