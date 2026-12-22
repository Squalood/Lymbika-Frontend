/**
 * Lectura al instante (22-dic-2026, Dr. Parra: «tarda más en pensar que lo que yo escribo la
 * nota; no se acomodó nada en ninguna cajita»). Antes de esperar al modelo, lo que se reconoce
 * con certeza se pone de una vez en su lugar: signos vitales, edad, sexo y alergias. El modelo
 * llega después y completa la nota; si falla, esto ya quedó. Solo patrones claros: si algo es
 * dudoso, no se toca (mejor vacío que mal puesto).
 */

import type { PlanAgente, Signos } from "./tipos";

const NUM = String.raw`(\d{1,3}(?:[.,]\d{1,2})?)`;

function signos(t: string): Signos {
  const s: Signos = {};
  const ta = t.match(/\b(?:t\.?\s?a\.?|tension(?: arterial)?|presion(?: arterial)?|pa)\s*(?:de|:|=)?\s*(\d{2,3})\s*(?:\/|sobre|-)\s*(\d{2,3})\b/) ?? t.match(/\b(\d{2,3})\s*\/\s*(\d{2,3})\s*(?:mm\s?hg)\b/);
  if (ta && +ta[1] >= 60 && +ta[1] <= 260 && +ta[2] >= 30 && +ta[2] <= 160) s.ta = `${ta[1]}/${ta[2]}`;
  const uno = (re: RegExp, min: number, max: number) => {
    const m = t.match(re);
    if (!m) return undefined;
    const v = Number(m[1].replace(",", "."));
    return v >= min && v <= max ? String(v) : undefined;
  };
  s.fc = uno(new RegExp(String.raw`\b(?:f\.?\s?c\.?|frecuencia cardiaca|pulso)\s*(?:de|:|=)?\s*${NUM}`), 25, 250);
  s.fr = uno(new RegExp(String.raw`\b(?:f\.?\s?r\.?|frecuencia respiratoria)\s*(?:de|:|=)?\s*${NUM}`), 5, 70);
  s.temp = uno(new RegExp(String.raw`\b(?:t(?:emp(?:eratura)?)?\.?|°)\s*(?:de|:|=)?\s*${NUM}\s*(?:°\s*c?|grados|c\b)?`), 33, 43);
  // «fiebre de 38.5», «38.5°», «38.5 grados»: también sin la palabra temperatura.
  s.temp ??= uno(new RegExp(String.raw`\b(?:fiebre(?: de)?\s*)${NUM}`), 35, 43) ?? uno(/\b((?:3[4-9]|4[0-2])(?:[.,]\d)?)\s*(?:°|grados)/, 34, 43);
  s.spo2 = uno(new RegExp(String.raw`\b(?:sat(?:uracion)?(?:\s*o2)?|spo2|so2)\s*(?:de|:|=)?\s*${NUM}\s*%?`), 50, 100);
  s.peso = uno(new RegExp(String.raw`\bpes[oa]\s*(?:de|:|=)?\s*${NUM}\s*(?:kg|kilos?)?`), 1, 350);
  const talla = t.match(new RegExp(String.raw`\b(?:talla|estatura|mide)\s*(?:de|:|=)?\s*${NUM}\s*(m|cm|metros?)?`));
  if (talla) {
    let v = Number(talla[1].replace(",", "."));
    if (v > 3) v = v / 100; // 170 cm → 1.70
    if (v >= 0.4 && v <= 2.3) s.talla = String(Math.round(v * 100) / 100);
  }
  s.glucosa = uno(new RegExp(String.raw`\b(?:glucosa|glicemia|glucemia|dxt|destrostix)\s*(?:de|capilar|:|=)?\s*(?:de\s*)?${NUM}`), 20, 700);
  for (const k of Object.keys(s) as (keyof Signos)[]) if (s[k] === undefined) delete s[k];
  return s;
}

export function lecturaRapida(texto: string): PlanAgente | null {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const paciente: PlanAgente["paciente"] = {};
  const edad = t.match(/\b(\d{1,3})\s*(anos|a\.|meses|mes)\b/) ?? t.match(/\bedad\s*(?:de|:)?\s*(\d{1,3})\b/);
  if (edad && +edad[1] > 0 && +edad[1] <= 115) paciente.edad = `${edad[1]} ${edad[2]?.startsWith("mes") ? "meses" : "años"}`;
  if (/\b(femenin[oa]|mujer|paciente femenina|nina|senora)\b/.test(t)) paciente.sexo = "F";
  else if (/\b(masculin[oa]|hombre|paciente masculino|nino|senor)\b/.test(t)) paciente.sexo = "M";

  const campos: PlanAgente["campos"] = {};
  const alergia = texto.match(/al[eé]rgic[oa]s?\s+(?:a|al|a la)\s+([^.,;\n]{2,60})/i) ?? texto.match(/alergias?\s*(?::|a)\s*([^.;\n]{2,60})/i);
  if (/\b(niega alergias|sin alergias|alergias negadas|no alergic)/.test(t)) campos.alergias = "Negadas";
  else if (alergia) campos.alergias = alergia[1].trim();

  const s = signos(t);
  if (!Object.keys(paciente).length && !Object.keys(campos).length && !Object.keys(s).length) return null;
  return {
    respuesta: "",
    paciente,
    campos,
    signos: Object.keys(s).length ? s : null,
    recetaAgregar: [],
    recetaQuitar: [],
    documentos: [],
    seguimiento: null,
    referencia: null,
    avisos: [],
    preguntas: [],
    productos: [],
  };
}
