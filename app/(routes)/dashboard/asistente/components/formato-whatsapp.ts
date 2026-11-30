/**
 * Texto del asistente → texto para pegar en WhatsApp. El equipo se comunica
 * por WhatsApp: las respuestas se copian o se abren en WhatsApp ya con el
 * formato de allá (negritas con *, viñetas •, enlaces como texto + URL).
 *
 * El asistente escribe en Markdown sencillo (lo que pinta TextoSeguro):
 * títulos con #, **negritas**, listas con * o -, tablas con |, avisos con >.
 */
export function aWhatsapp(texto: string): string {
  const lineas = texto.replace(/\r\n/g, "\n").split("\n");
  const salida: string[] = [];
  for (const original of lineas) {
    let l = original.trimEnd();
    // Separador de tabla (|---|---|): fuera.
    if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l)) continue;
    // Fila de tabla: celdas separadas por " · ".
    if (/^\s*\|.*\|\s*$/.test(l)) {
      l = l
        .trim()
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean)
        .join(" · ");
    }
    // Títulos → negrita.
    const titulo = /^\s*#{1,6}\s+(.+)$/.exec(l);
    if (titulo) l = `*${titulo[1].replace(/\*\*/g, "")}*`;
    // Avisos (>) → texto normal.
    l = l.replace(/^\s*>\s?/, "");
    // Viñetas.
    l = l.replace(/^(\s*)[*-]\s+/, "$1• ");
    // Enlaces [texto](url) → "texto (url)"; si el texto ya es la URL, solo la URL.
    l = l.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t: string, u: string) => (t === u ? u : `${t} (${u})`));
    // **negrita** → *negrita*; __cursiva__ → _cursiva_.
    l = l.replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/__(.+?)__/g, "_$1_");
    salida.push(l);
  }
  return salida
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Enlace que abre WhatsApp con el texto listo; la persona elige el chat. */
export const enlaceWhatsapp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(aWhatsapp(texto))}`;
