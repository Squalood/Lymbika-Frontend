/**
 * Captura rápida de contactos (Lymbika OS, Fase 1, dic-2026). Lógica pura, sin red: leer
 * teléfonos pegados, traducir canal e intereses a los campos que `case` ya tiene, y armar el
 * relato corto. La usa `registrar-contacto.tsx`; el alta la hace `crearCasoManual` de siempre.
 *
 * Contacto ≠ paciente ≠ caso. Hoy el backend NO tiene un registro de contacto independiente: lo
 * único que guarda a alguien que escribió es un `case` (etapa «Nuevo»). Por eso aquí solo se
 * registra a quien tiene un interés que seguir; el contacto sin caso es una limitación pendiente
 * del backend (no se guarda en otro lado ni en el navegador).
 */

export type CanalCaptura = "whatsapp" | "llamada" | "mostrador" | "consultorio" | "referencia" | "web" | "otro";
export type InteresCaptura = "consulta" | "especialista" | "cirugia" | "laboratorio" | "imagen" | "medicamentos" | "financiamiento" | "seguro";

export const CANALES: Array<{ clave: CanalCaptura; etiqueta: string }> = [
  { clave: "whatsapp", etiqueta: "WhatsApp" },
  { clave: "llamada", etiqueta: "Llamada" },
  { clave: "mostrador", etiqueta: "Mostrador" },
  { clave: "consultorio", etiqueta: "Consultorio" },
  { clave: "referencia", etiqueta: "Referencia" },
  { clave: "web", etiqueta: "Página web" },
  { clave: "otro", etiqueta: "Otro" },
];

/** Lo que pregunta o pide. Puede ser más de uno («cirugía y estudios»). */
export const INTERESES: Array<{ clave: InteresCaptura; etiqueta: string }> = [
  { clave: "consulta", etiqueta: "Consulta" },
  { clave: "especialista", etiqueta: "Especialista" },
  { clave: "cirugia", etiqueta: "Cirugía" },
  { clave: "laboratorio", etiqueta: "Laboratorio" },
  { clave: "imagen", etiqueta: "Imagen" },
  { clave: "medicamentos", etiqueta: "Medicamentos" },
  { clave: "financiamiento", etiqueta: "Financiamiento" },
  { clave: "seguro", etiqueta: "Seguro" },
];

/**
 * Qué hacer con un teléfono. Sin coincidencias siempre es «nuevo». Con coincidencias el operador
 * elige: «existente» (trabajar ese caso, no se crea nada), «episodio» (la misma persona vuelve
 * por otra cosa) u «otro» (otra persona con ese teléfono: la mamá que escribe por su hijo).
 */
export type ModoTelefono = "nuevo" | "existente" | "episodio" | "otro";

const CERRADOS = ["closed_won", "closed_lost"];
export const estaCerrado = (estado: string) => CERRADOS.includes(estado);

/**
 * Sugerencia inicial: con un caso abierto, trabajar ese (no duplicar); si todos están cerrados,
 * lo probable es que vuelva por otra cosa (nuevo episodio). El operador puede cambiarla.
 */
export function modoSugerido(coincidencias: Array<{ estado: string }>): ModoTelefono {
  if (!coincidencias.length) return "nuevo";
  return coincidencias.some((c) => !estaCerrado(c.estado)) ? "existente" : "episodio";
}

/** Campos de procedencia que `case` ya acepta (ver `procedencia` en case-admin-actions.ts). */
export function procedenciaDe(canal: CanalCaptura): {
  channel: "whatsapp" | "web" | "phone" | "in_person" | null;
  originType: "referral" | "pending";
} {
  switch (canal) {
    case "whatsapp":
      return { channel: "whatsapp", originType: "pending" };
    case "llamada":
      return { channel: "phone", originType: "pending" };
    case "mostrador":
    case "consultorio":
      return { channel: "in_person", originType: "pending" };
    case "referencia":
      return { channel: null, originType: "referral" };
    case "web":
      return { channel: "web", originType: "pending" };
    default:
      return { channel: null, originType: "pending" };
  }
}

/**
 * Teléfonos de México pegados como sea («+52 1 656 123 4567», «656-123-45-67», una lista de
 * WhatsApp…): 10 dígitos, sin repetir, en el orden en que aparecen. Lo que no se pudo leer se
 * devuelve aparte para decirlo, nunca se adivina.
 */
export function leerTelefonos(texto: string): { telefonos: string[]; noLeidos: string[] } {
  const telefonos: string[] = [];
  const noLeidos: string[] = [];
  const trozos = texto.split(/[\n,;]+|\s{2,}|\t/).map((t) => t.trim()).filter(Boolean);
  for (const t of trozos) {
    let d = t.replace(/\D/g, "");
    if (!d) continue;
    if (d.length === 13 && d.startsWith("521")) d = d.slice(3);
    else if (d.length === 12 && d.startsWith("52")) d = d.slice(2);
    else if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
    if (d.length === 10) {
      if (!telefonos.includes(d)) telefonos.push(d);
    } else noLeidos.push(t.slice(0, 30));
  }
  return { telefonos, noLeidos };
}

export const formatoTelefono = (d: string) => `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;

/** Sin nombre todavía: algo reconocible en la bandeja, nunca un nombre inventado. */
export const nombreProvisional = (telefono: string) => `Sin nombre · …${telefono.slice(-4)}`;

const etiquetaInteres = (i: InteresCaptura) => INTERESES.find((x) => x.clave === i)?.etiqueta ?? i;

/** Relato corto del caso: intereses, canal, sede, caso relacionado y nota. Sin datos clínicos. */
export function relatoCaptura(e: {
  intereses: InteresCaptura[];
  canal: CanalCaptura;
  sede: string;
  nota: string;
  episodioDe?: string | null;
  mismoTelefonoQue?: string | null;
}) {
  const c = CANALES.find((x) => x.clave === e.canal)?.etiqueta ?? e.canal;
  return [
    `Interés: ${e.intereses.map(etiquetaInteres).join(", ")}`,
    `Canal: ${c}`,
    e.sede ? `Sede: ${e.sede}` : null,
    e.episodioDe ? `Nuevo episodio (antes ${e.episodioDe})` : null,
    e.mismoTelefonoQue ? `Otro paciente con el teléfono de ${e.mismoTelefonoQue}` : null,
    e.nota.trim() ? `Nota: ${e.nota.trim()}` : null,
  ]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 2000);
}

/** Próxima acción sugerida según el primer interés (se puede cambiar antes de guardar). */
export function accionSugerida(intereses: InteresCaptura[]): string {
  switch (intereses[0]) {
    case "consulta":
    case "especialista":
      return "Ofrecer horarios y agendar la cita";
    case "cirugia":
      return "Pedir indicación o estudios y preparar cotización";
    case "laboratorio":
    case "imagen":
      return "Pedir foto de la orden y cotizar";
    case "medicamentos":
      return "Cotizar la receta y confirmar dónde la recoge";
    case "financiamiento":
      return "Explicar opciones de pago a meses";
    case "seguro":
      return "Pedir datos de la póliza y revisar cobertura";
    default:
      return "";
  }
}

/** Fechas rápidas de seguimiento a partir de hoy (YYYY-MM-DD; la zona la da quien llama). */
export function sumarDiasIso(hoy: string, dias: number) {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
