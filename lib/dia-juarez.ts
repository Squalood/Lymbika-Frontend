/**
 * Día de Ciudad Juárez (YYYY-MM-DD) de una fecha de Strapi. `surgeryDate` se guarda en UTC: una cirugía
 * a las 17:30 o a las 23:00 de Juárez ya es el día siguiente en UTC, así que nunca se corta el texto
 * (`slice(0, 10)`). Una fecha sola (YYYY-MM-DD) ya es el día.
 */
const FORMATO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Ciudad_Juarez" });
export function diaJuarez(f: string | null | undefined): string | null {
  if (!f) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(f)) return f;
  const d = new Date(f);
  return Number.isNaN(d.getTime()) ? null : FORMATO.format(d);
}
export const hoyJuarez = () => FORMATO.format(new Date());
