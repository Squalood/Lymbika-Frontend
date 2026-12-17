/**
 * Calculadoras del consultorio: solo fórmulas estándar con los datos que
 * teclea el doctor. No sugieren tratamiento; el doctor decide.
 */

const redondear = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const num = (v: string | number | null | undefined) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Talla en metros: acepta 1.70 o 170. */
export const tallaMetros = (talla: string | number | null | undefined) => {
  const t = num(talla);
  if (!t) return null;
  return t > 3 ? t / 100 : t;
};

export function imc(peso: string | number | null | undefined, talla: string | number | null | undefined) {
  const p = num(peso);
  const t = tallaMetros(talla);
  if (!p || !t) return null;
  const valor = redondear(p / (t * t));
  const categoria = valor < 18.5 ? "Bajo peso" : valor < 25 ? "Normal" : valor < 30 ? "Sobrepeso" : valor < 35 ? "Obesidad I" : valor < 40 ? "Obesidad II" : "Obesidad III";
  return { valor, categoria };
}

/** Superficie corporal (Mosteller), m². */
export function superficieCorporal(peso: string | number, talla: string | number) {
  const p = num(peso);
  const t = tallaMetros(talla);
  if (!p || !t) return null;
  return redondear(Math.sqrt((t * 100 * p) / 3600), 2);
}

/**
 * Dosis por peso: mg/kg por toma × peso, con tope opcional, y su volumen
 * según la concentración del producto (mg en tantos ml).
 */
export function dosisPorPeso(peso: string | number, mgKg: string | number, mgPresentacion?: string | number, mlPresentacion?: string | number, topeMg?: string | number) {
  const p = num(peso);
  const d = num(mgKg);
  if (!p || !d) return null;
  const calculada = p * d;
  const tope = num(topeMg);
  const mg = tope ? Math.min(calculada, tope) : calculada;
  const conc = num(mgPresentacion);
  const vol = num(mlPresentacion);
  return { mg: redondear(mg), topado: Boolean(tope && calculada > tope), ml: conc && vol ? redondear((mg * vol) / conc) : null };
}

/** Depuración de creatinina (Cockcroft-Gault), ml/min. */
export function cockcroftGault(edad: string | number, peso: string | number, creatinina: string | number, sexo: "F" | "M") {
  const e = num(edad);
  const p = num(peso);
  const c = num(creatinina);
  if (!e || !p || !c) return null;
  return redondear(((140 - e) * p * (sexo === "F" ? 0.85 : 1)) / (72 * c));
}

/** Presión arterial media. */
export function presionMedia(sistolica: string | number, diastolica: string | number) {
  const s = num(sistolica);
  const d = num(diastolica);
  if (!s || !d) return null;
  return redondear((s + 2 * d) / 3);
}

const DIA = 86_400_000;
const fechaUTC = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const isoDe = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Embarazo por FUM (regla de Naegele): fecha probable de parto y semanas a la fecha dada. */
export function embarazoPorFum(fum: string, hoy: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fum) || !/^\d{4}-\d{2}-\d{2}$/.test(hoy)) return null;
  const dias = Math.floor((fechaUTC(hoy) - fechaUTC(fum)) / DIA);
  if (dias < 0 || dias > 310) return null;
  return { fpp: isoDe(fechaUTC(fum) + 280 * DIA), semanas: Math.floor(dias / 7), dias: dias % 7 };
}

/** Fecha final de un reposo de N días que empieza en `desde` (el primer día cuenta). */
export function finDeReposo(desde: string, dias: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || !(dias >= 1)) return null;
  return isoDe(fechaUTC(desde) + (Math.round(dias) - 1) * DIA);
}

export function sumarDiasIso(desde: string, dias: number) {
  return isoDe(fechaUTC(desde) + dias * DIA);
}

export type NivelSigno = "normal" | "atencion" | "alerta";

/**
 * Marca de color de un signo vital tecleado, solo para que salte a la vista
 * un valor fuera de rango (fiebre, saturación baja, taquicardia, TA alta).
 * No interpreta ni sugiere nada: el doctor decide.
 */
export function nivelSigno(k: string, v: string | null | undefined): { nivel: NivelSigno; etiqueta: string | null } {
  const ok = { nivel: "normal" as const, etiqueta: null };
  if (!v) return ok;
  if (k === "ta") {
    const [s, d] = v.split("/").map((x) => Number(x));
    if (!s || !d) return ok;
    if (s >= 180 || d >= 120) return { nivel: "alerta", etiqueta: "TA muy alta" };
    if (s >= 140 || d >= 90) return { nivel: "atencion", etiqueta: "TA alta" };
    if (s < 90 || d < 60) return { nivel: "atencion", etiqueta: "TA baja" };
    return ok;
  }
  const n = Number(v.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return ok;
  if (k === "temp") return n >= 38 ? { nivel: "alerta", etiqueta: "Fiebre" } : n >= 37.5 ? { nivel: "atencion", etiqueta: "Febrícula" } : n < 35 ? { nivel: "alerta", etiqueta: "Hipotermia" } : ok;
  if (k === "spo2") return n < 92 ? { nivel: "alerta", etiqueta: "Saturación baja" } : n < 95 ? { nivel: "atencion", etiqueta: "Saturación limítrofe" } : ok;
  if (k === "fc") return n > 120 || n < 50 ? { nivel: "alerta", etiqueta: n > 120 ? "Taquicardia" : "Bradicardia" } : n > 100 ? { nivel: "atencion", etiqueta: "FC alta" } : ok;
  if (k === "fr") return n > 24 ? { nivel: "alerta", etiqueta: "FR alta" } : n > 20 ? { nivel: "atencion", etiqueta: "FR alta" } : ok;
  if (k === "glucosa") return n >= 250 || n < 70 ? { nivel: "alerta", etiqueta: n < 70 ? "Glucosa baja" : "Glucosa muy alta" } : n >= 140 ? { nivel: "atencion", etiqueta: "Glucosa alta" } : ok;
  return ok;
}
