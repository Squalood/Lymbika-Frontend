/**
 * Lectura al instante de «Cuéntame la cirugía» (30-dic-2026, Dr. Parra), sin modelo y sin conexión:
 * lo que se reconoce con certeza cae en la hoja mientras habla. El modelo llega después y completa;
 * si falla, esto ya quedó. Solo patrones claros: lo dudoso se queda en «Falta».
 *
 * Caso que lo originó: «L5-S1, cinco horas de quirófano, tres días posoperatorio de hospital,
 * microscopio». Horas, días, edad y fechas no son niveles.
 */

export type OpcionHospital = { documentId: string | null; nombre: string };
/** Hasta 4 hospitales para comparar (1-ene-2027). Con varios, `documentId` es null y `nombre` los junta (igual que en Strapi). */
export type HospitalHoja = { modo: "elegido" | "proponer" | "falta"; documentId: string | null; nombre: string | null; opciones: OpcionHospital[] };
export const MAX_OPCIONES = 4;
export function hospitalDe(opciones: OpcionHospital[]): HospitalHoja {
  const n = opciones.map((o) => o.nombre);
  return { modo: n.length ? "elegido" : "falta", documentId: n.length === 1 ? opciones[0].documentId : null, nombre: n.length ? (n.length === 1 ? n[0] : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`) : null, opciones };
}
export const PROPONER: HospitalHoja = { modo: "proponer", documentId: null, nombre: null, opciones: [] };
export type Hoja = {
  cirugia: string | null;
  nivel: string | null;
  lado: string | null;
  hospital: HospitalHoja;
  fecha: string | null;
  horasQuirofano: number | null;
  diasHospital: number | null;
  equipo: string[];
  implantes: string[];
  equipoQuirurgico: string[];
  estudios: string[];
  notas: string | null;
};
export type HospitalLista = { documentId: string; nombre: string };

const NADA: HospitalHoja = hospitalDe([]);
export const HOJA_VACIA: Hoja = { cirugia: null, nivel: null, lado: null, hospital: NADA, fecha: null, horasQuirofano: null, diasHospital: null, equipo: [], implantes: [], equipoQuirurgico: [], estudios: [], notas: null };

const sin = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const EN_CIFRA: Record<string, string> = { un: "1", uno: "1", una: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10", once: "11", doce: "12" };
const enCifras = (t: string) => t.replace(/\b(un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/g, (p) => EN_CIFRA[p]);

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Cantidades que no dicen cuántos niveles son: horas, días, edad, fechas, tamaños. Para `leerPreparacion`. */
export function sinCantidades(texto: string): string {
  return enCifras(sin(texto))
    .replace(/\b\d{1,2}\s*(?:de\s*)?(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)(?:\s*(?:de|del)?\s*\d{4})?/g, " ")
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, " ")
    .replace(/\b[clts]\s?\d{1,2}(?:\s*[-–/ ]\s*[clts]?\d{1,2})?\b/g, " ")
    .replace(/\b\d+(?:[.,:]\d+)?\s*(?:y media\s*)?(?:horas?|hrs?|h|minutos?|min|dias?|noches?|semanas?|mes(?:es)?|anos?|am|pm|kg|kilos?|mg|ml|cc|cm|mm|ayudantes?|anestesiologos?|tornillos?|cajas?|placas?|unidades|paquetes)\b/g, " ")
    .replace(/\b(?:edad(?: de)?|el dia|dia)\s*\d+\b/g, " ");
}

/** «No lleva», «sin», «no necesito» justo antes: no se pone como si lo pidiera. */
const negado = (t: string, i: number) => /\b(?:sin|no|ni|tampoco)\b(?:\s+\w+){0,3}\s*$/.test(t.slice(0, i).split(/[,.;\n]|\bpero\b|\bcon\b/).pop() ?? "");

function hallar(t: string, lista: Array<[RegExp, string]>): string[] {
  const out: string[] = [];
  for (const [re, nombre] of lista) {
    const m = t.match(re);
    if (m && !negado(t, m.index ?? 0) && !out.includes(nombre)) out.push(nombre);
  }
  return out;
}

const EQUIPO: Array<[RegExp, string]> = [
  [/\bmicroscopio\b/, "Microscopio"],
  [/\b(?:arco en c|fluoroscop\w*)\b/, "Arco en C"],
  [/\b(?:neuro)?monitoreo(?: neurofisiologico| intraoperatorio)?\b/, "Neuromonitoreo"],
  [/\b(?:neuro)?navegador\b|\bneuronavegacion\b/, "Neuronavegador"],
  [/\baspirador ultrasonico\b/, "Aspirador ultrasónico"],
  [/\bcraneotomo\b/, "Craneótomo"],
  [/\b(?:drill|fresa(?:s)?|motor de alta)\b/, "Drill"],
  [/\bendoscopio\b/, "Endoscopio"],
  [/\btorre de (?:laparoscopia|artroscopia|endoscopia)\b/, "Torre"],
  [/\b(?:cama|mesa) (?:de )?(?:jackson|wilson)\b/, "Mesa de columna"],
];
const IMPLANTES: Array<[RegExp, string]> = [
  [/\btornillos? (?:trans)?pediculares?\b/, "Tornillos transpediculares"],
  [/\btornillos?\b(?! (?:trans)?pedicular)/, "Tornillos"],
  [/\bbarras?\b/, "Barras"],
  [/\b(?:cajas? intersomaticas?|cages?)\b/, "Caja intersomática"],
  [/\bplacas?\b(?! de (?:torax|rayos))/, "Placa"],
  [/\bmallas?\b/, "Malla"],
  [/\bprotesis\b/, "Prótesis"],
  [/\binjerto(?: oseo)?\b/, "Injerto"],
  [/\bclips? (?:de|para) aneurisma\b/, "Clip de aneurisma"],
];
/** Lo más común, para ponerlo de un toque sin escribir. */
const nombresDe = (l: Array<[RegExp, string]>) => l.map(([, n]) => n);
const PERSONAS: Array<[RegExp, string]> = [
  [/\bprimer ayudante\b/, "Primer ayudante"],
  [/\bsegundo ayudante\b/, "Segundo ayudante"],
  [/\b2 ayudantes\b/, "Dos ayudantes"],
  [/\b(?:1 ayudante|con ayudante)\b/, "Un ayudante"],
  [/\banestesiolog[oa]\b/, "Anestesiólogo"],
  [/\binstrumentista\b/, "Instrumentista"],
  [/\bcirculante\b/, "Circulante"],
  [/\bneurofisiolog[oa]\b/, "Neurofisiólogo"],
  [/\bperfusionista\b/, "Perfusionista"],
];
const ESTUDIOS: Array<[RegExp, string]> = [
  [/\b(?:resonancia|rmn?)\b/, "Resonancia"],
  [/\b(?:tomografia|tac)\b/, "Tomografía"],
  [/\b(?:rayos x|radiografias?|placas? de (?:torax|rayos x))\b/, "Rayos X"],
  [/\b(?:electrocardiograma|ekg|ecg)\b/, "Electrocardiograma"],
  [/\b(?:laboratorios?|labs|examenes de sangre|preoperatorios)\b/, "Laboratorios"],
  [/\b(?:valoracion (?:cardiologica|por cardiologia|cardiovascular))\b/, "Valoración cardiológica"],
  [/\b(?:valoracion (?:preoperatoria|preanestesica|por medicina interna))\b/, "Valoración preoperatoria"],
  [/\belectromiografia\b/, "Electromiografía"],
  [/\bultrasonido\b/, "Ultrasonido"],
];

export const COMUNES = { equipo: nombresDe(EQUIPO), implantes: ["Sin implantes", ...nombresDe(IMPLANTES)], equipoQuirurgico: ["Primer ayudante", "Segundo ayudante", "Anestesiólogo", "Instrumentista", "Neurofisiólogo"], estudios: nombresDe(ESTUDIOS) };

const TOPE = { c: 7, t: 12, l: 6, s: 5 } as const;
function leerNivel(t: string): string | null {
  // Al dictar, el navegador escribe «ele cinco ese uno» o «L 5 S 1».
  const x = enCifras(t).replace(/\bele\s*(?=\d)/g, "l").replace(/\bese\s*(?=\d)/g, "s").replace(/\bce\s*(?=\d)/g, "c").replace(/\b([clts]) (?=\d)/g, "$1");
  const out: string[] = [];
  for (const m of x.matchAll(/\b([clts])(\d{1,2})(?:\s*(?:[-–/]|a|y)?\s*([clts])(\d{1,2})|\s*[-–/]\s*(\d{1,2}))\b/g)) {
    const a = m[1] as keyof typeof TOPE;
    const b = (m[3] ?? m[1]) as keyof typeof TOPE;
    const nb = Number(m[4] ?? m[5]);
    if (+m[2] < 1 || +m[2] > TOPE[a] || nb < 1 || nb > TOPE[b]) continue;
    const v = `${a.toUpperCase()}${+m[2]}-${b.toUpperCase()}${nb}`;
    if (!out.includes(v)) out.push(v);
  }
  if (out.length) return out.join(" y ");
  const n = enCifras(t).match(/\b(\d)\s*niveles?\b/);
  return n ? `${n[1]} ${n[1] === "1" ? "nivel" : "niveles"}` : null;
}

function leerLado(t: string): string | null {
  const izq = /\bizquierd[oa]s?\b/.test(t);
  const der = /\bderech[oa]s?\b/.test(t);
  if (/\bbilateral(?:es)?\b|\bambos lados\b/.test(t)) return "Bilateral";
  return izq === der ? null : izq ? "Izquierdo" : "Derecho";
}

const NUM = String.raw`(\d{1,2}(?:[.,]\d)?)`;
function leerHoras(t: string): number | null {
  const x = enCifras(t).replace(/\bhora y media\b/g, "1.5 horas").replace(/\b1 1\.5/g, "1.5");
  // Un rango («3 a 4 horas») no es un dato: lo escribe él.
  if (new RegExp(String.raw`\b\d+\s*(?:a|o|-)\s*\d+\s*(?:horas?|hrs?)\b`).test(x)) return null;
  for (const m of x.matchAll(new RegExp(String.raw`\b${NUM}\s*(?:horas?|hrs?)\b(\s*y media)?(?!\s*de (?:ayuno|evolucion|dolor))`, "g"))) {
    const antes = x.slice(Math.max(0, (m.index ?? 0) - 24), m.index);
    if (/\b(?:cada|hace|ayuno(?: de)?|a las|las primeras|despues de)\s*$/.test(antes)) continue;
    const n = Number(m[1].replace(",", ".")) + (m[2] ? 0.5 : 0);
    if (n > 0 && n <= 24) return n;
  }
  return null;
}
function leerDias(t: string): number | null {
  const x = enCifras(t);
  if (/\b\d+\s*(?:a|o|-)\s*\d+\s*dias?\b/.test(x)) return null;
  const m =
    x.match(/\b(\d{1,2})\s*dias?\s*(?:de\s*)?(?:pos(?:t)?operatori[oa]s?|hospital\w*|estancia|internad[oa]|internamiento|en (?:el )?(?:hospital|piso|cama))/) ??
    x.match(/\b(?:hospitalizacion|hospitalizad[oa]|estancia(?: hospitalaria)?|internad[oa]|internamiento)\s*(?:de|por|:)?\s*(\d{1,2})\s*dias?\b/);
  const n = m ? Number(m[1]) : 0;
  return n > 0 && n <= 90 ? n : null;
}

/** Día concreto; sin año, el siguiente que toca desde hoy. */
export function leerFecha(texto: string, hoy: string): string | null {
  const t = sin(texto).replace("setiembre", "septiembre");
  const m = t.match(/\b(\d{1,2})\s*(?:de\s*)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:\s*(?:de|del)?\s*(\d{4}))?\b/);
  const n = m ? null : t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/);
  const dia = m ? +m[1] : n ? +n[1] : 0;
  const mes = m ? MESES.indexOf(m[2]) + 1 : n ? +n[2] : 0;
  if (!dia || mes < 1 || mes > 12) return null;
  const dicho = m?.[3] ?? n?.[3];
  const arma = (a: number) => {
    const f = `${a}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const d = new Date(`${f}T12:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f ? f : null;
  };
  if (dicho) return arma(dicho.length === 2 ? 2000 + +dicho : +dicho);
  const este = arma(+hoy.slice(0, 4));
  return este && este >= hoy ? este : arma(+hoy.slice(0, 4) + 1);
}

function leerCirugia(texto: string): string | null {
  const FIN = String.raw`(?=\s+(?:en|con|sin|para|un|una|dos|tres|de\s+[clts]\s?\d|[clts]\s?\d|el|la|lado|izquierd|derech|\d)|[,.;\n]|$)`;
  const t = texto.replace(/\s+/g, " ");
  const m =
    t.match(new RegExp(String.raw`(?<![\p{L}])((?:micro)?[\p{L}]*(?:ectom[ií]a|plast[ií]a|otom[ií]a|ostom[ií]a|rrafia|artrodesis|artroscopia|ces[aá]rea|fusi[oó]n|reemplazo|pr[oó]tesis de|hernia|vasectom[ií]a)(?:\s+(?!en\b|con\b|sin\b|para\b)[\p{L}]+){0,4}?)${FIN}`, "iu")) ??
    t.match(new RegExp(String.raw`\b(?:cirug[ií]a|operaci[oó]n|operar)\s+(?:de|del)?\s*(?:la\s+|el\s+)?([\p{L}]+(?:\s+[\p{L}]+){0,4}?)${FIN}`, "iu"));
  const v = m?.[1]?.trim();
  if (!v || v.length < 4) return null;
  return v[0].toUpperCase() + v.slice(1);
}

function leerHospital(t: string, hospitales: HospitalLista[]): HospitalHoja {
  if (/\b(?:que )?lymbika (?:me )?(?:proponga|elija|escoja|sugiera|busque)\b|\b(?:propon(?:me|gan)?|sugiere(?:me)?|busca(?:me)?) (?:un |el )?hospital\b|\ben cualquier hospital\b/.test(t)) return PROPONER;
  const dicho = ` ${t.replace(/[^a-z0-9]+/g, " ")} `;
  const propias = (n: string) => sin(n).replace(/[^a-z0-9]+/g, " ").replace(/\b(?:hospital|clinica|centro medico|torre medica)\b/g, " ").replace(/\s+/g, " ").trim();
  // «En UME no», «menos en UME» van antes del nombre: ese no se propone.
  const descartado = (n: string) => new RegExp(`\\b(?:no|menos|excepto|salvo|ni)(?: en)?(?: el| la)?(?: hospital| clinica)? ${n}\\b`).test(dicho);
  const hallados = hospitales.filter((h) => propias(h.nombre).length >= 3 && dicho.includes(` ${propias(h.nombre)} `) && !descartado(propias(h.nombre)));
  // «Star Médica Chihuahua» también contiene «Star Médica»: queda solo el más completo. Dos con el mismo nombre = que él elija.
  const suyos = hallados.filter((h) => !hallados.some((x) => x !== h && ` ${propias(x.nombre)} `.includes(` ${propias(h.nombre)} `)));
  return hospitalDe(suyos.slice(0, MAX_OPCIONES).map((h) => ({ documentId: h.documentId, nombre: h.nombre })));
}

export function leerHoja(texto: string, hoy: string, hospitales: HospitalLista[]): Hoja {
  const t = sin(texto);
  if (!t.trim()) return HOJA_VACIA;
  const n = enCifras(t);
  const sinImplantes = /\bsin (?:implantes?|instrumentacion|instrumentar)\b|\bno (?:lleva|requiere|necesit\w+|usa\w*) (?:implantes?|instrumentacion)\b/.test(t);
  return {
    cirugia: leerCirugia(texto),
    nivel: leerNivel(t),
    lado: leerLado(t),
    hospital: leerHospital(t, hospitales),
    fecha: leerFecha(texto, hoy),
    horasQuirofano: leerHoras(t),
    diasHospital: leerDias(t),
    equipo: hallar(n, EQUIPO),
    implantes: sinImplantes ? ["Sin implantes"] : hallar(n, IMPLANTES),
    equipoQuirurgico: hallar(n, PERSONAS),
    estudios: hallar(n, ESTUDIOS),
    notas: null,
  };
}

/** Lo que leyó el modelo encima de lo leído al instante; las listas se suman sin repetir. */
export type HojaLeida = Omit<Hoja, "hospital"> & { hospital: string | null };
export function juntar(rapida: Hoja, modelo: HojaLeida | null, hospitales: HospitalLista[]): Hoja {
  if (!modelo) return rapida;
  const suma = (a: string[], b: string[]) => {
    const raiz = (x: string) => sin(x).replace(/[^a-z0-9]/g, "").replace(/s$/, "");
    return b.reduce((out, x) => (out.some((y) => raiz(y).includes(raiz(x)) || raiz(x).includes(raiz(y))) ? out : [...out, x]), a);
  };
  const h = rapida.hospital.modo !== "falta" ? rapida.hospital : modelo.hospital ? leerHospital(sin(modelo.hospital), hospitales) : NADA;
  return {
    cirugia: modelo.cirugia ?? rapida.cirugia,
    nivel: rapida.nivel ?? modelo.nivel,
    lado: rapida.lado ?? modelo.lado,
    // Un hospital que no está en la lista se conserva como lo dijo: el equipo lo cotiza.
    hospital: h.modo === "falta" && modelo.hospital ? hospitalDe([{ documentId: null, nombre: modelo.hospital }]) : h,
    fecha: rapida.fecha ?? modelo.fecha,
    horasQuirofano: rapida.horasQuirofano ?? modelo.horasQuirofano,
    diasHospital: rapida.diasHospital ?? modelo.diasHospital,
    equipo: suma(rapida.equipo, modelo.equipo),
    implantes: rapida.implantes[0] === "Sin implantes" ? rapida.implantes : suma(rapida.implantes, modelo.implantes),
    equipoQuirurgico: suma(rapida.equipoQuirurgico, modelo.equipoQuirurgico),
    estudios: suma(rapida.estudios, modelo.estudios),
    notas: modelo.notas,
  };
}

/** Nombre y WhatsApp si los dijo («paciente Rosa Prueba Uno, 656 555 0101»); él los revisa. */
export function leerPaciente(texto: string): { nombre: string; telefono: string } {
  const m = texto.match(/(?:[Pp]aciente|[Ss]e llama|[Nn]ombre(?: de)?|a nombre de)\s+(?:es\s+)?((?:[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)(?:\s+(?:(?:de|la|del|los)\s+)*[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)+)/);
  const tel = texto.match(/(?:\+?52[\s.-]*)?((?:\d[\s.-]?){10})(?!\d)/);
  return { nombre: m?.[1] ?? "", telefono: tel ? tel[1].replace(/\D/g, "") : "" };
}

/** Un paciente suyo nombrado con al menos dos palabras de su nombre, o con su folio. Un solo nombre no basta. */
export function pacienteNombrado<T extends { folio: string | null; paciente: string }>(texto: string, casos: T[]): T | null {
  const t = ` ${sin(texto).replace(/[^a-z0-9ñ]+/g, " ")} `;
  const dichos = casos.filter((c) => {
    if (c.folio && sin(texto).includes(c.folio.toLowerCase())) return true;
    const p = sin(c.paciente).split(/[^a-z0-9ñ]+/).filter((x) => x.length >= 3 && x !== "paciente");
    return p.filter((x) => t.includes(` ${x} `)).length >= 2;
  });
  return dichos.length === 1 ? dichos[0] : null;
}
