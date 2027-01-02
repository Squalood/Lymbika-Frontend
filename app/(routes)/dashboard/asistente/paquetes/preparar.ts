/**
 * «Prepara cirugía de hernia lumbar de un nivel, sin instrumentación, en Star Médica» (26-dic-2026).
 * Reglas fijas, sin modelo: encuentra el paquete del cirujano y el hospital por palabras de lo que
 * escribió o dictó. Si no hay un paquete claro, lo dice; nunca elige uno al azar ni inventa datos.
 */

import { sinAcentos } from "@/lib/utils";
import type { Ficha, Renglon } from "./tipos";
import { sinCantidades } from "./leer-hoja";

export const CLAVE_PREPARAR = "lymbika-preparar-cirugia";
export const PIDE_PREPARAR = /\bprepar(a|ar|ame|emos)\b[^.]*\bcirug/i;

const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "en", "un", "una", "con", "sin", "y", "a", "para", "prepara", "preparar", "cirugia", "paciente"]);
const NUMEROS: Record<string, string> = { un: "1", uno: "1", una: "1", dos: "2", tres: "3" };

/** Palabras con sentido: sin acentos, números en cifra, sin plurales simples. «Sin instrumentación» se queda junto. */
export function palabras(t: string): string[] {
  const limpio = sinAcentos(t)
    .toLowerCase()
    .replace(/sin\s+instrumentacion/g, "sin_instrumentacion")
    .replace(/con\s+instrumentacion/g, "con_instrumentacion");
  return limpio
    .split(/[^a-z0-9_]+/)
    .map((p) => NUMEROS[p] ?? p)
    // lumbares → lumbar, niveles → nivel, hernias → hernia.
    .map((p) => (p.length > 4 && /[rlnd]es$/.test(p) ? p.slice(0, -2) : p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p))
    .filter((p) => p && !VACIAS.has(p));
}

export type Lectura = {
  ficha: Ficha | null;
  /** Otras fichas que empatan igual de bien: el médico elige. */
  empates: Ficha[];
  hospital: Renglon | null;
  /** Lo que no se pudo entender o no tiene dato. */
  faltan: string[];
};

const nombreDe = (f: Ficha) => [f.cirugia?.nombre, f.publicado?.paquete ?? f.nombre].filter(Boolean).join(" ");

export function leerPreparacion(texto: string, fichas: Ficha[]): Lectura {
  // Horas, días, edad, fechas y «L5-S1» no son un número de niveles (30-dic-2026).
  const dichas = new Set(palabras(sinCantidades(texto)));
  const faltan: string[] = [];
  const puntaje = (f: Ficha) => palabras(nombreDe(f)).filter((p) => dichas.has(p)).length;
  // «sin instrumentación» y «con instrumentación» se excluyen.
  const choca = (f: Ficha) => {
    const n = new Set(palabras(nombreDe(f)));
    return (dichas.has("sin_instrumentacion") && n.has("con_instrumentacion")) || (dichas.has("con_instrumentacion") && n.has("sin_instrumentacion"));
  };
  const candidatas = fichas.filter((f) => !f.esPlantilla && !choca(f)).map((f) => ({ f, p: puntaje(f) })).filter((x) => x.p > 0);
  const mejor = Math.max(0, ...candidatas.map((x) => x.p));
  const arriba = candidatas.filter((x) => x.p === mejor).map((x) => x.f);
  // Lo que distingue un paquete de otro (niveles, con o sin instrumentación): si el médico lo dijo,
  // solo se elige solo un paquete que también lo diga.
  const niveles = palabras(sinCantidades(texto)).filter((p, i, xs) => /^\d$/.test(p) && xs[i + 1] === "nivel");
  const claves = [...niveles, ...[...dichas].filter((p) => p.endsWith("_instrumentacion"))];
  const cumple = (f: Ficha) => { const n = new Set(palabras(nombreDe(f))); return claves.every((c) => n.has(c)); };
  const ficha = arriba.length === 1 && cumple(arriba[0]) ? arriba[0] : null;
  if (!candidatas.length) faltan.push("No encontré un paquete tuyo con esa cirugía.");
  else if (!ficha && arriba.length === 1) faltan.push("Ningún paquete tuyo dice exactamente eso: elige uno o arma uno nuevo.");
  else if (!ficha) faltan.push("Hay más de un paquete que coincide: elige uno.");
  let hospital: Renglon | null = null;
  if (ficha) {
    const renglones = ficha.renglones ?? [];
    hospital = renglones.find((r) => { const n = palabras(r.nombre).filter((p) => p !== "hospital"); return n.length > 0 && n.every((p) => dichas.has(p)); }) ?? null;
    if (!hospital && renglones.length > 1) faltan.push("¿En qué hospital?");
    if (!hospital && renglones.length === 1) hospital = renglones[0];
  }
  return { ficha, empates: ficha ? [] : arriba, hospital, faltan };
}
