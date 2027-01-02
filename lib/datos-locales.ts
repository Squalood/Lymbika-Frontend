/**
 * Lo que el dashboard guarda en el navegador por persona: la conversación
 * del asistente (sessionStorage, `asistente:<día>:u<id>`) y el estado de los
 * avisos (`avisos:*:u<id>`). Revisión de Adrián C11 y C12: la clave lleva el
 * id del usuario autenticado (nunca su nombre ni un respaldo "yo") y al
 * cerrar sesión se borra todo, para que quien entre después en el mismo
 * navegador no vea nada de la persona anterior.
 */

export const PREFIJOS_LOCALES = ["asistente:", "avisos:"] as const;

/**
 * Pases de cita del paciente (`lib/citas.ts`). Se aparta sin cuenta, así que no van en
 * `PREFIJOS_LOCALES`: `SondeoAvisos` limpia esos en cada visita sin sesión y el paciente perdería su
 * pase. Solo se borran al cerrar sesión (`limpiarAlSalir`).
 */
export const PREFIJO_CITAS = "lymbika-cita:";

/** Borrador de «Cuéntame la cirugía»: solo en esta pestaña, y se borra al enviar o al cerrar sesión. */
export const PREFIJO_CIRUGIA = "lymbika-cirugia:";

/**
 * Cuenta personal del médico general (`medico/cuenta`): lugar elegido, consulta en curso y conteos sin
 * mandar. Como los pases, solo se borra al cerrar sesión: un conteo hecho sin conexión no se pierde.
 */
export const PREFIJO_CUENTA = "cuenta-medico:";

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
export function limpiarDatosLocales(conservar: string | null = null, prefijos: readonly string[] = PREFIJOS_LOCALES) {
  for (const s of almacenes()) {
    try {
      for (let i = s.length - 1; i >= 0; i--) {
        const k = s.key(i);
        if (!k || !prefijos.some((p) => k.startsWith(p))) continue;
        if (conservar && k.endsWith(`:${conservar}`)) continue;
        s.removeItem(k);
      }
    } catch {
      /* sin almacenamiento */
    }
  }
}

/** Al presionar «Cerrar sesión»: todo lo de la persona, incluidos sus pases de cita. */
export const limpiarAlSalir = () => limpiarDatosLocales(null, [...PREFIJOS_LOCALES, PREFIJO_CITAS, PREFIJO_CIRUGIA, PREFIJO_CUENTA]);
