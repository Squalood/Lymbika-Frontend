/**
 * Opciones de un toque para la consulta (dic-2026, Dr. Parra: «me da hueva
 * escribir 120/80, que me dé las opciones mientras voy»). Solo texto que el
 * doctor elige y puede corregir: no se llena nada solo y nada sugiere
 * tratamiento. Las de exploración y diagnóstico cambian con lo que va en el
 * motivo.
 */

import { sinAcentos } from "@/lib/utils";
import { perfilDe } from "./especialidades";
import type { Signos } from "./tipos";

/** Valores frecuentes por signo, en el orden en que se toman. */
export const VALORES_SIGNO: Partial<Record<keyof Signos, string[]>> = {
  ta: ["90/60", "100/60", "100/70", "110/70", "110/80", "120/70", "120/80", "130/80", "130/90", "140/90", "150/90", "150/100", "160/100", "180/110"],
  fc: ["60", "64", "68", "72", "76", "80", "84", "88", "92", "96", "100", "110", "120"],
  fr: ["12", "14", "16", "18", "20", "22", "24", "28"],
  temp: ["35.8", "36.0", "36.2", "36.4", "36.5", "36.6", "36.8", "37.0", "37.3", "37.5", "37.8", "38.0", "38.5", "39.0", "39.5"],
  spo2: ["99", "98", "97", "96", "95", "94", "93", "92", "90", "88"],
  glucosa: ["70", "80", "90", "100", "110", "120", "140", "160", "180", "200", "250", "300"],
};

/** Al elegir un valor, el siguiente signo que se ofrece. */
export const SIGUIENTE_SIGNO: Partial<Record<keyof Signos, keyof Signos>> = { ta: "fc", fc: "fr", fr: "temp", temp: "spo2", spo2: "peso", glucosa: "peso" };

export type CampoNota = "motivo" | "antecedentes" | "exploracion" | "diagnostico" | "plan";

/** Cómo se juntan las frases en cada campo. */
export const SEPARADOR: Record<CampoNota, string> = { motivo: ", ", antecedentes: ", ", exploracion: ". ", diagnostico: ", ", plan: ". " };

type Contexto = "respiratorio" | "digestivo" | "urinario" | "cronico" | "musculo" | "neuro" | "piel";

const PALABRAS: Record<Contexto, RegExp> = {
  respiratorio: /garganta|faring|am[ií]gdal|tos|gripa|gripe|resfr|catarro|congesti|moco|fiebre|o[ií]do|otalg|sinus|flema/i,
  digestivo: /diarr|v[oó]mit|n[aá]use|est[oó]mago|abdom|gastri|agrura|reflujo|colitis|estre[ñn]im|evacua/i,
  urinario: /orin|disuri|ardor al|urinari|ri[ñn][oó]n|polaquiur/i,
  cronico: /presi[oó]n|hipertens|glucosa|diabet|az[uú]car|control|tiroid|colesterol|triglic/i,
  musculo: /lumb|espalda|rodilla|hombro|cuello|muscul|esguince|golpe|ca[ií]da|tobillo|mu[ñn]eca|articul|torcedura/i,
  neuro: /cabeza|cefale|migra[ñn]|mareo|v[eé]rtigo|insomni|ansiedad/i,
  piel: /piel|ronch|comez[oó]n|prurit|granos|acn[eé]|herida|mancha|urticar|quemadura/i,
};

const MOTIVO = [
  "Dolor de garganta", "Fiebre", "Tos", "Congestión nasal", "Dolor de oído", "Dolor de cabeza", "Dolor abdominal", "Diarrea", "Vómito",
  "Ardor al orinar", "Dolor lumbar", "Control de presión", "Control de glucosa", "Ronchas y comezón", "Mareo", "Revisión general",
];
const EVOLUCION = ["de 1 día de evolución", "de 2 días de evolución", "de 3 días de evolución", "de 1 semana de evolución", "de 2 semanas de evolución", "de 1 mes de evolución"];

const ANTECEDENTES = [
  "Niega enfermedades crónicas", "Diabetes tipo 2", "Hipertensión arterial", "Asma", "Hipotiroidismo", "Dislipidemia",
  "Niega cirugías", "Cirugías previas", "Tabaquismo", "Niega tabaquismo", "Alcoholismo ocasional", "Embarazo", "Sin medicamentos actuales",
];

const EXPLORACION: Record<Contexto | "general", string[]> = {
  general: ["Consciente, orientado, hidratado", "Buena coloración de tegumentos", "Cardiopulmonar sin compromiso", "Abdomen blando, depresible, no doloroso", "Extremidades íntegras, sin edema", "Resto de la exploración sin alteraciones"],
  respiratorio: ["Faringe hiperémica", "Amígdalas hipertróficas con exudado", "Amígdalas sin exudado", "Rinorrea hialina", "Membranas timpánicas íntegras", "Membrana timpánica abombada", "Adenopatías cervicales", "Campos pulmonares bien ventilados", "Estertores", "Sibilancias"],
  digestivo: ["Mucosas orales secas", "Mucosas orales hidratadas", "Peristalsis aumentada", "Dolor a la palpación en epigastrio", "Dolor en fosa ilíaca derecha", "Murphy negativo", "McBurney negativo", "Sin datos de irritación peritoneal"],
  urinario: ["Giordano negativo", "Giordano positivo", "Dolor suprapúbico a la palpación", "Puntos ureterales negativos", "Sin fiebre"],
  cronico: ["Sin edema", "Pulsos periféricos presentes", "Ruidos cardiacos rítmicos, sin soplos", "Fondo de ojo no valorado", "Pies sin lesiones", "Sensibilidad conservada en pies"],
  musculo: ["Contractura paravertebral", "Dolor a la palpación", "Arcos de movilidad limitados por dolor", "Lasègue negativo", "Fuerza y sensibilidad conservadas", "Sin deformidad", "Aumento de volumen"],
  neuro: ["Pupilas isocóricas, normorreflécticas", "Sin datos de focalización", "Romberg negativo", "Marcha normal", "Sin rigidez de nuca"],
  piel: ["Ronchas eritematosas", "Lesiones por rascado", "Pápulas y pústulas", "Herida limpia", "Sin datos de infección", "Placas eritematoescamosas"],
};

const DIAGNOSTICO: Record<Contexto | "general", string[]> = {
  general: ["Paciente sano", "Infección de vías respiratorias altas", "Gastroenteritis aguda", "Hipertensión arterial en control", "Diabetes tipo 2 en control", "Lumbalgia mecánica"],
  respiratorio: ["Faringoamigdalitis aguda", "Rinofaringitis aguda", "Infección de vías respiratorias altas", "Sinusitis aguda", "Otitis media aguda", "Bronquitis aguda", "Influenza"],
  digestivo: ["Gastroenteritis aguda", "Gastritis", "Enfermedad por reflujo gastroesofágico", "Colitis", "Estreñimiento", "Deshidratación leve"],
  urinario: ["Infección de vías urinarias", "Cistitis aguda", "Pielonefritis"],
  cronico: ["Hipertensión arterial en control", "Hipertensión arterial descontrolada", "Diabetes tipo 2 en control", "Diabetes tipo 2 descontrolada", "Dislipidemia", "Hipotiroidismo", "Obesidad"],
  musculo: ["Lumbalgia mecánica", "Cervicalgia", "Esguince de tobillo", "Contusión", "Tendinitis", "Gonalgia"],
  neuro: ["Cefalea tensional", "Migraña", "Vértigo", "Insomnio", "Ansiedad"],
  piel: ["Urticaria", "Dermatitis de contacto", "Acné", "Herida", "Dermatitis atópica"],
};

const PLAN = [
  "Datos de alarma explicados", "Hidratación oral", "Reposo relativo", "Dieta blanda", "Solicitar laboratorio", "Solicitar estudio de imagen",
  "Referir a especialista", "Cita de control en 1 semana", "Cita de control en 1 mes", "Acudir a urgencias si empeora",
];

/** Contextos que aparecen en lo escrito, en el orden de PALABRAS. */
export function contextos(texto: string): Contexto[] {
  return (Object.keys(PALABRAS) as Contexto[]).filter((c) => PALABRAS[c].test(texto));
}

const unicos = (xs: string[]) => [...new Set(xs)];

/**
 * Las opciones de un campo según lo que ya va en la consulta y la especialidad
 * del doctor: el especialista ve las de su especialidad (especialidades.ts) y,
 * al final, unas pocas generales; sin especialidad reconocida, las de medicina general.
 */
export function opcionesCampo(campo: CampoNota, c: { motivo?: string | null; diagnostico?: string | null }, especialidad?: string | null): string[] {
  const perfil = perfilDe(especialidad);
  if (perfil) {
    const sinTiempo = c.motivo && !/evoluci[oó]n|desde|hace \d/i.test(c.motivo);
    if (campo === "motivo") return sinTiempo ? [...EVOLUCION, ...perfil.motivo] : perfil.motivo;
    if (campo === "antecedentes") return unicos([...perfil.antecedentes, "Niega enfermedades crónicas", "Sin medicamentos actuales"]);
    if (campo === "exploracion") return unicos([...perfil.exploracion, "Resto de la exploración sin alteraciones"]);
    if (campo === "diagnostico") return perfil.diagnostico;
    return unicos([...perfil.plan, "Datos de alarma explicados", "Cita de control en 1 mes"]);
  }
  const ctx = contextos(`${c.motivo ?? ""} ${c.diagnostico ?? ""}`);
  // Con un síntoma ya escrito y sin tiempo, primero «de N días de evolución».
  if (campo === "motivo") return c.motivo && !/evoluci[oó]n|desde|hace \d/i.test(c.motivo) ? [...EVOLUCION, ...MOTIVO] : MOTIVO;
  if (campo === "antecedentes") return ANTECEDENTES;
  if (campo === "exploracion") return unicos([...ctx.flatMap((x) => EXPLORACION[x]), ...EXPLORACION.general]).slice(0, 16);
  if (campo === "diagnostico") return unicos([...ctx.flatMap((x) => DIAGNOSTICO[x]), ...(ctx.length ? [] : DIAGNOSTICO.general)]).slice(0, 12);
  return PLAN;
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Dónde está la frase como opción completa (entre separadores), sin importar mayúsculas ni acentos; -1 si no. */
function posicion(texto: string, frase: string): number {
  const m = new RegExp(`(^|[,.;]\\s*)(${escapar(sinAcentos(frase))})(?=\\s*[,.;]|\\s*$)`).exec(sinAcentos(texto));
  return m ? m.index + m[1].length : -1;
}

/** ¿La frase ya está en el texto? «Tabaquismo» no cuenta dentro de «Niega tabaquismo». */
export function contiene(texto: string | null | undefined, frase: string): boolean {
  return posicion(texto ?? "", frase) >= 0;
}

const minuscula = (s: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** Pone la frase o, si ya estaba, la quita. Devuelve el texto nuevo del campo. */
export function alternar(campo: CampoNota, texto: string | null | undefined, frase: string): string {
  const actual = (texto ?? "").trim();
  const sep = SEPARADOR[campo];
  const i = posicion(actual, frase);
  if (i >= 0) {
    const antes = actual.slice(0, i).replace(/[\s,.;]+$/, "");
    const despues = actual.slice(i + frase.length).replace(/^[\s,.;]+/, "");
    const junto = antes && despues ? `${antes}${sep}${despues}` : antes || despues;
    return junto ? junto[0].toUpperCase() + junto.slice(1) : "";
  }
  if (!actual) return frase;
  const base = actual.replace(/[\s,;]+$/, "");
  // Tras coma va en minúscula; tras punto, como viene.
  return sep === ", " ? `${base.replace(/\.$/, "")}, ${minuscula(frase)}` : `${base.replace(/\.$/, "")}. ${frase}`;
}

/**
 * Medicamentos de primera línea por diagnóstico, solo como nombre de búsqueda:
 * al tocarlo se busca en la farmacia y el doctor elige presentación, dosis y
 * pauta. Se ofrecen cuando el doctor aún no tiene recetas propias para ese
 * diagnóstico (Dr. Parra, 21-dic-2026: «sí quiero que sugiera»).
 */
const HABITUALES: Array<[RegExp, string[]]> = [
  [/faring|amigdal/, ["Paracetamol", "Ibuprofeno", "Amoxicilina", "Penicilina benzatínica", "Azitromicina"]],
  [/rinofaring|vias respiratorias|resfriado|catarro/, ["Paracetamol", "Ibuprofeno", "Loratadina", "Solución salina nasal"]],
  [/sinusitis/, ["Amoxicilina", "Paracetamol", "Fluticasona nasal", "Solución salina nasal"]],
  [/otitis/, ["Amoxicilina", "Paracetamol", "Ibuprofeno"]],
  [/bronquitis/, ["Paracetamol", "Ambroxol", "Salbutamol"]],
  [/influenza/, ["Oseltamivir", "Paracetamol"]],
  [/gastroenteritis|deshidrata/, ["Sales de rehidratación oral", "Butilhioscina", "Paracetamol", "Ondansetrón"]],
  [/gastritis|reflujo/, ["Omeprazol", "Pantoprazol", "Hidróxido de aluminio y magnesio"]],
  [/colitis/, ["Butilhioscina", "Trimebutina", "Pinaverio"]],
  [/estrenim/, ["Psyllium", "Polietilenglicol", "Lactulosa"]],
  [/vias urinarias|cistitis|\bivu\b/, ["Nitrofurantoína", "Fosfomicina", "Fenazopiridina"]],
  [/pielonefritis/, ["Ciprofloxacino", "Ceftriaxona", "Paracetamol"]],
  [/hipertension|\bhas\b|\bhta\b/, ["Losartán", "Enalapril", "Amlodipino", "Hidroclorotiazida"]],
  [/diabetes|\bdm ?2?\b/, ["Metformina", "Glibenclamida", "Dapagliflozina", "Insulina glargina"]],
  [/dislipidemia|colesterol|triglic/, ["Atorvastatina", "Rosuvastatina", "Bezafibrato"]],
  [/hipotiroid/, ["Levotiroxina"]],
  [/lumbalgia|cervicalgia|gonalgia|tendinitis|contusion|esguince/, ["Naproxeno", "Ibuprofeno", "Diclofenaco", "Metocarbamol", "Paracetamol"]],
  [/cefalea/, ["Paracetamol", "Ibuprofeno", "Naproxeno"]],
  [/migrana/, ["Naproxeno", "Sumatriptán", "Metoclopramida"]],
  [/vertigo/, ["Betahistina", "Dimenhidrinato"]],
  [/urticaria/, ["Loratadina", "Cetirizina", "Hidroxicina"]],
  [/dermatitis/, ["Hidrocortisona crema", "Loratadina"]],
  [/acne/, ["Peróxido de benzoilo", "Adapaleno"]],
  [/herida/, ["Mupirocina", "Paracetamol"]],
];

export function habitualesPara(diagnostico: string | null | undefined, especialidad?: string | null): string[] {
  const dx = sinAcentos(diagnostico);
  if (!dx.trim()) return [];
  // Primero los de su especialidad; luego los generales que apliquen.
  const propios = (perfilDe(especialidad)?.habituales ?? []).filter(([r]) => r.test(dx)).flatMap(([, xs]) => xs);
  return unicos([...propios, ...HABITUALES.filter(([r]) => r.test(dx)).flatMap(([, xs]) => xs)]).slice(0, 8);
}

/** Los diagnósticos escritos en la consulta, por separado («IVU, fiebre» → dos). */
const partes = (t: string | null | undefined) =>
  sinAcentos(t)
    .split(/[,;.\n]+| y /)
    .map((x) => x.replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim())
    .filter((x) => x.length >= 3);

/**
 * Lo que el doctor ya recetó para este diagnóstico (porDiagnostico del backend):
 * coincide si alguna parte del diagnóstico de hoy es igual a alguna parte del de
 * entonces, o la contiene («faringoamigdalitis» ↔ «faringoamigdalitis aguda»).
 */
export function propiasPara<T extends { clave: string }>(diagnostico: string | null | undefined, porDiagnostico: T[]): T[] {
  const hoy = partes(diagnostico);
  if (!hoy.length) return [];
  // Misma primera palabra larga también cuenta: «hipertensión arterial descontrolada» ↔ «… en control».
  const primera = (x: string) => x.split(" ")[0];
  const igual = (h: string, p: string) => h === p || (h.length >= 6 && p.includes(h)) || (p.length >= 6 && h.includes(p)) || (primera(h).length >= 6 && primera(h) === primera(p));
  return porDiagnostico.filter((g) => partes(g.clave).some((p) => hoy.some((h) => igual(h, p))));
}

/** Aviso si el medicamento choca con lo escrito en alergias (por familia). */
const FAMILIAS: Array<[RegExp, RegExp]> = [
  [/penicil|amoxi|ampicil|betalact|dicloxa/, /penicil|amoxi|ampicil|dicloxa|benzatin/],
  [/sulfa/, /sulfa|trimetoprim/],
  [/aine|ibupro|naprox|diclofe|ketorol|aspirin|acido acetil|metamizol/, /ibupro|naprox|diclofe|ketorol|aspirin|acido acetil|metamizol/],
  [/cefalospor|cef/, /cef/],
  [/quinolon|cipro|levoflox/, /floxacin/],
  [/macrolid|azitro|claritro|eritro/, /micina$|azitro|claritro|eritro/],
];

export function chocaConAlergia(alergias: string | null | undefined, medicamento: string): boolean {
  const a = sinAcentos(alergias);
  if (!a.trim() || /^(niega|ninguna|negad|sin alerg)/.test(a.trim())) return false;
  const m = sinAcentos(medicamento);
  if (a.split(/[,;.\s]+/).some((x) => x.length >= 5 && m.includes(x))) return true;
  return FAMILIAS.some(([alergia, med]) => alergia.test(a) && med.test(m));
}
