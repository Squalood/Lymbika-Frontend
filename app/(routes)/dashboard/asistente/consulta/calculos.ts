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
