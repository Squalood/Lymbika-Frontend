/**
 * Lo que el médico dictó y no se pudo acomodar en su consulta porque ya estaba en otro paciente
 * (1-ene-2027). Espera en esta pestaña y vuelve a la caja al abrir esa consulta; nunca se aplica solo.
 * Con `PREFIJO_CUENTA`: se borra al cerrar sesión.
 */
import { PREFIJO_CUENTA } from "@/lib/datos-locales";

const clave = (id: string) => `${PREFIJO_CUENTA}dictado:${id}`;

export function guardarDictado(id: string, texto: string) {
  try {
    const previo = window.sessionStorage.getItem(clave(id));
    window.sessionStorage.setItem(clave(id), previo && previo !== texto ? `${previo}\n${texto}` : texto);
  } catch {}
}

export function tomarDictado(id: string): string | null {
  try {
    const t = window.sessionStorage.getItem(clave(id));
    window.sessionStorage.removeItem(clave(id));
    return t;
  } catch {
    return null;
  }
}
