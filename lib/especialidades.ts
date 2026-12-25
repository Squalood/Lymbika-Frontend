/**
 * Especialidades y para qué se consultan, compartido por las páginas de unidades
 * (`lib/unidades/pagina-farmacia.ts`, Centro de Atención Juárez) y la orientación por necesidad de
 * la home (`components/features/home-v3/orientacion.tsx`). Movido aquí el 23-dic-2026 sin cambiar
 * su contenido.
 */

/**
 * Para qué se consulta cada especialidad: se muestra en la tarjeta del especialista y sirve para
 * buscar por necesidad. Es el alcance general de la especialidad, no un diagnóstico ni lo que
 * dice cada médico. Clave = especialidad en minúsculas y sin acentos, como la trae Strapi.
 */
export const MOTIVOS: Record<string, string> = {
  neurocirugia: "Hernia de disco, dolor de columna, ciática",
  "traumatologia y ortopedia": "Rodilla, hombro, cadera, fracturas y lesiones",
  "cirugia pediatrica": "Hernias, apéndice y cirugía en niños",
  cardiologia: "Presión alta, dolor de pecho, chequeo del corazón",
  "cardiologia · cateterismo": "Presión alta, dolor de pecho, chequeo del corazón",
  urologia: "Próstata, cálculos renales, vías urinarias",
  "cirugia general": "Vesícula, hernias, apéndice",
  "medicina interna": "Diabetes, presión alta, chequeo integral",
  "cirugia oncologica": "Tumores y cáncer: valoración y cirugía",
  nefrologia: "Riñón, diálisis y enfermedad renal",
  "gineco - obstetricia": "Embarazo, control ginecológico, Papanicolaou",
  otorrinolaringologia: "Oído, nariz, garganta, sinusitis, amígdalas",
  "cirugia plastica": "Cirugía estética y reconstructiva",
  "cirugia bariatrica": "Obesidad: manga y bypass gástrico",
  "medicina del trabajo": "Salud laboral y exámenes médicos para empresas",
};
/** Nombre con acentos de las especialidades que Strapi trae sin ellos. */
export const ESPECIALIDAD_LEGIBLE: Record<string, string> = {
  "cirugia pediatrica": "Cirugía pediátrica",
  "cirugia oncologica": "Cirugía oncológica",
  "cirugia plastica": "Cirugía plástica",
  "cirugia general": "Cirugía general",
  "cirugia bariatrica": "Cirugía bariátrica",
  "medicina del trabajo": "Medicina del trabajo",
  "gineco - obstetricia": "Ginecología y obstetricia",
};
export const especialidadDe = (esp: string | null | undefined) => (esp ? ESPECIALIDAD_LEGIBLE[normal(esp)] ?? esp.trim() : null);
export const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
export const motivosDe = (esp: string | null) => (esp ? MOTIVOS[normal(esp)] ?? null : null);

// ── Orientación por necesidad (home, 23-dic-2026) ───────────────────────────
/**
 * Palabras con las que el paciente suele decirlo y que no aparecen tal cual en MOTIVOS. Solo
 * acercan la búsqueda a una especialidad para navegar: no es un diagnóstico.
 */
const SINONIMOS: [RegExp, string][] = [
  [/\b(espalda|lumbar|cintura|lumbago)\b/, "columna"],
  [/\b(piedras?|calculos?)\b/, "calculos"],
  [/\b(rinones?|rinon)\b/, "rinon"],
  [/\b(prostata)\b/, "prostata"],
  [/\b(oidos?|sordera)\b/, "oido"],
  [/\b(sobrepeso|bajar de peso|manga gastrica|bypass)\b/, "obesidad"],
  [/\b(embarazada|ginecolog\w*|papanicolau)\b/, "embarazo"],
  [/\b(corazon|presion|infarto)\b/, "corazon"],
  [/\b(nino|nina|hijo|hija|bebe)\b/, "ninos"],
  [/\b(tumor|bolita|cancer)\b/, "tumores"],
];
const VACIAS = new Set(["me", "mi", "mis", "de", "del", "la", "las", "el", "los", "en", "y", "o", "con", "por", "para", "que", "un", "una", "duele", "dolor", "tengo", "necesito", "revisar", "quiero", "busco", "algo", "muy", "mucho"]);
/** Raíz corta para que «rodillas» encuentre «rodilla» y «hernias» encuentre «hernia». */
const raiz = (p: string) => p.slice(0, Math.min(p.length, 5));

export type Orientacion =
  | { tipo: "especialidades"; opciones: { clave: string; nombre: string; motivos: string }[] }
  | { tipo: "segunda_opinion" }
  | { tipo: "sin_coincidencia" };

/**
 * Lleva lo que escribe el paciente («me duele la espalda», «revisar mis rodillas») a las
 * especialidades cuyo alcance (MOTIVOS) lo menciona. Solo navegación: el resultado son
 * especialidades para elegir, nunca un diagnóstico ni una indicación.
 */
export function orientarPorNecesidad(texto: string): Orientacion {
  const t = normal(texto);
  if (!t) return { tipo: "sin_coincidencia" };
  if (/segunda opinion|otra opinion/.test(t)) return { tipo: "segunda_opinion" };
  const extra = SINONIMOS.filter(([re]) => re.test(t)).map(([, s]) => s);
  const palabras = [...t.split(/[^a-z0-9ñ]+/), ...extra].filter((p) => p.length >= 4 && !VACIAS.has(p)).map(raiz);
  if (!palabras.length) return { tipo: "sin_coincidencia" };
  const puntuadas = Object.entries(MOTIVOS)
    .filter(([clave]) => !clave.includes("·")) // «cardiologia · cateterismo» repite a cardiología
    .map(([clave, motivos]) => {
      const texto = normal(`${clave} ${motivos}`).split(/[^a-z0-9ñ]+/).map(raiz);
      return { clave, motivos, puntos: palabras.filter((p) => texto.includes(p)).length };
    })
    .filter((x) => x.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 3);
  if (!puntuadas.length) return { tipo: "sin_coincidencia" };
  return {
    tipo: "especialidades",
    opciones: puntuadas.map(({ clave, motivos }) => ({ clave, nombre: especialidadDe(clave) ?? clave, motivos })),
  };
}
