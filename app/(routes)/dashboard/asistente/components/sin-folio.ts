/**
 * Los folios (`LYM-2026-000141`, `LYM-TEST-F04`) son internos: sirven para
 * buscar y enlazar, pero en pantalla el caso se reconoce por paciente y acción
 * («María Rodríguez López · Confirmar fecha de resonancia»). Los títulos de tareas y avisos
 * que vienen del backend a veces traen el folio incrustado ("Llamar a
 * LYM-TEST-G04 por sangrado", "Cirugía en riesgo: LYM-…"); esto lo quita al
 * pintarlos.
 */

/** Un folio, con paréntesis opcionales y sin guion final ("LYM-2026-000141 - …" no se come el guion). */
export const FOLIO = /\bLYM-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/;

/**
 * Folio con lo que lo acompaña: la preposición previa ("de", "del", "a", "al",
 * "para", "en", "con") o el signo (":" "·" "—" "-" ","), y los ":" de después.
 */
const FOLIO_Y_ENLACE = new RegExp(
  String.raw`(?:\s*[:·,—–-]\s*|\s+(?:de|del|a|al|para|en|con)\s+|\s*)\(?` + FOLIO.source + String.raw`\)?\s*:?`,
  "gi"
);

const conMayuscula = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/**
 * El texto sin folios ni la preposición que los acompañaba:
 * "Llamar a LYM-TEST-G04 por sangrado" → "Llamar por sangrado";
 * "Cirugía en riesgo: LYM-2026-000141" → "Cirugía en riesgo".
 */
export function sinFolio(texto: string): string {
  if (!FOLIO.test(texto)) return texto;
  const limpio = texto
    .replace(FOLIO_Y_ENLACE, " ")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,.;:)])/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/^[\s:·,—–-]+/, "")
    .replace(/[\s:·,—–-]+$/, "")
    .replace(/\s+(de|del|a|al|para|en|con|y|e|o)$/i, "")
    .trim();
  return conMayuscula(limpio);
}

/**
 * Folio → nombre completo del paciente (tal como viene en los datos, sin abreviar), solo en memoria de la pestaña (no se
 * guarda en ningún lado). Lo llenan las vistas que ya traen los dos datos
 * (panel del día, bandeja) para que los folios que escribe el modelo en el chat
 * se vean como el nombre del paciente.
 */
const pacientes = new Map<string, string>();

export function recordarPaciente(folio?: string | null, paciente?: string | null) {
  if (folio && paciente) pacientes.set(folio, paciente);
}

export function pacienteDeFolio(folio: string): string | null {
  return pacientes.get(folio) ?? null;
}

/** «María Rodríguez López · Confirmar fecha» / «Confirmar fecha» (sin nombre, nunca el folio). */
export function etiquetaCaso(paciente: string | null | undefined, accion: string | null | undefined): string {
  const a = accion ? sinFolio(accion) : "";
  if (paciente && a) return `${paciente} · ${a}`;
  return paciente || a || "Caso";
}
