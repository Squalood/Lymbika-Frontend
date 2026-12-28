import type { CiudadRed } from "@/lib/hospitales-red";

/**
 * Lo que el paciente ya eligió (cirugía, ciudad, sede) mientras navega: así «Cotizar aquí» en otro
 * hospital no lo regresa al inicio. Solo esta pestaña (sessionStorage), sin nombre, teléfono, folio
 * ni enlace del caso, y nunca sale del navegador.
 */
export type Seleccion = { servicio: string; nombre: string; ciudad: CiudadRed; hospital: string | null };

const CLAVE = "lymbika:seleccion";
const EVENTO = "lymbika:seleccion";

export function guardarSeleccion(s: Seleccion) {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(s));
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    /* Modo privado: se sigue sin recordar. */
  }
}

/** Texto crudo para `useSyncExternalStore` (estable mientras no cambie). */
export function leerCrudo(): string | null {
  try {
    return sessionStorage.getItem(CLAVE);
  } catch {
    return null;
  }
}

export function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  return () => window.removeEventListener(EVENTO, avisar);
}

export function interpretar(crudo: string | null): Seleccion | null {
  try {
    const s = crudo ? JSON.parse(crudo) : null;
    return s && typeof s.servicio === "string" && typeof s.nombre === "string" ? s : null;
  } catch {
    return null;
  }
}
