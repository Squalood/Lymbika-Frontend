/** Necesidades del asistente de salud de la portada. Se abren desde ahí, el menú o el cotizador. */
export type Necesidad = "orden" | "cirugia" | "especialista" | "seguro" | "estudios" | "opinion" | "cotizacion" | "receta";

const TODAS: Necesidad[] = ["orden", "cirugia", "especialista", "seguro", "estudios", "opinion", "cotizacion", "receta"];
export const EVENTO_ASISTENTE = "lymbika:asistente-salud";
const PREFIJO = "#asistente-";

/** `/#asistente-seguro`: funciona desde cualquier página y al compartir el enlace. */
export const rutaAsistente = (n: Necesidad) => `/${PREFIJO}${n}`;

export function necesidadDeHash(hash: string): Necesidad | null {
  const n = hash.startsWith(PREFIJO) ? hash.slice(PREFIJO.length) : "";
  return TODAS.find((x) => x === n) ?? null;
}

/** En la misma página el enlace no vuelve a montar nada: se avisa. null = la lista de necesidades. */
export const abrirAsistenteSalud = (n: Necesidad | null) => window.dispatchEvent(new CustomEvent<Necesidad | null>(EVENTO_ASISTENTE, { detail: n }));
