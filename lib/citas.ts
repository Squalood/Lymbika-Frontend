import { z } from "zod";
import { PREFIJO_CITAS } from "@/lib/datos-locales";

/**
 * Cliente del agendador de Lymbika (backend: `api/cita`, con el horario de `agenda-cita`). Corre en
 * el navegador. La cita nace "apartada" y solo el equipo la confirma en Strapi: la página nunca la
 * da por confirmada antes. Es el mismo contrato que usa la landing propia del doctor.
 */

// ─── Tipos ───────────────────────────────────────────────────────────────────

/** `fecha` "YYYY-MM-DD" y `horas` "HH:MM", en la hora del consultorio. */
export type DiaLibre = { fecha: string; horas: string[] };

export type Disponibilidad = { enLinea: false } | { enLinea: true; zona: string; duracion: number; dias: DiaLibre[] };

export type EstadoCita = "apartada" | "confirmada" | "cancelada" | "asistio" | "no_asistio";

/** Lo que devuelve GET /citas/pase/:token (sin teléfono ni notas). */
export type PaseCita = {
  folio: string;
  estado: EstadoCita;
  fecha: string;
  hora: string;
  zona: string;
  duracion: number;
  /** "martes 22 de diciembre, 4:00 p. m." */
  cuando: string;
  lugar: string | null;
  paciente: string;
  doctor: { nombre: string; slug: string } | null;
  /** Ya está guardada en una cuenta. */
  enCuenta: boolean;
  /** Es futura y sigue apartada o confirmada. */
  puedeCancelar: boolean;
};

export type SolicitudCita = {
  doctor: string;
  fecha: string;
  hora: string;
  paraQuien: "mi" | "familiar";
  nombre: string;
  telefono: string;
  correo?: string;
  motivo?: string;
  consentimiento: boolean;
};

/** Lo que lee el paciente en cada estado de Strapi y cuántas etapas lleva (apartada, confirmada, consulta). */
export const TEXTO_ESTADO: Record<EstadoCita, { titulo: string; texto: string; avance: number }> = {
  apartada: { titulo: "Cita apartada", texto: "El equipo revisa la agenda y te confirma por WhatsApp.", avance: 1 },
  confirmada: { titulo: "Cita confirmada", texto: "Te esperamos. Si no puedes llegar, avísanos para darle el lugar a alguien más.", avance: 2 },
  cancelada: { titulo: "Cita cancelada", texto: "Este horario quedó libre. Puedes apartar otro cuando quieras.", avance: 0 },
  asistio: { titulo: "Consulta realizada", texto: "Gracias por venir. Si tienes dudas, escríbenos por WhatsApp.", avance: 3 },
  no_asistio: { titulo: "No asististe", texto: "Si quieres otra fecha, aparta de nuevo o escríbenos por WhatsApp.", avance: 2 },
};

// ─── Formulario ──────────────────────────────────────────────────────────────

/** 10 dígitos, +52, +52 1 (formato antiguo de celular) o +1 (pacientes de Estados Unidos). */
const TELEFONO = /^(\d{10}|52\d{10}|521\d{10}|1\d{10})$/;

export const esquemaCita = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del paciente.")
    .max(80, "El nombre es demasiado largo.")
    .regex(/^\p{L}[\p{L}' .-]*$/u, "Usa solo letras en el nombre.")
    .refine((n) => n.split(/\s+/).filter((p) => /\p{L}{2,}/u.test(p)).length >= 2, "Escribe nombre y apellido."),
  telefono: z
    .string()
    .trim()
    .min(1, "Escribe tu número de WhatsApp.")
    .refine((t) => TELEFONO.test(t.replace(/[\s()+.-]/g, "")), "Escribe los 10 dígitos de tu número, por ejemplo 656 123 4567."),
  correo: z.string().trim().email("Revisa tu correo o déjalo vacío.").or(z.literal("")),
  consentimiento: z.literal(true, { errorMap: () => ({ message: "Necesitamos tu autorización para coordinar la cita." }) }),
});

export type CampoCita = keyof z.infer<typeof esquemaCita>;

/** Primer error de cada campo, en palabras para el paciente. */
export function erroresCita(datos: Record<CampoCita, unknown>): Partial<Record<CampoCita, string>> {
  const r = esquemaCita.safeParse(datos);
  if (r.success) return {};
  const campos = r.error.flatten().fieldErrors;
  return Object.fromEntries(Object.entries(campos).map(([campo, mensajes]) => [campo, mensajes?.[0]]));
}

// ─── Fechas ──────────────────────────────────────────────────────────────────

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Partes de una fecha del consultorio, sin depender de la zona del teléfono. */
export function partesFecha(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  const dia = DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const mes = MESES[m - 1];
  return { dia: dia.slice(0, 3), numero: d, mes: mes.slice(0, 3), largo: `${dia} ${d} de ${mes}` };
}

// ─── API ─────────────────────────────────────────────────────────────────────

const API = `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/citas`;

export type Respuesta<T> = { ok: true; datos: T } | { ok: false; estado: number; mensaje: string };

/** Siempre sin caché: una hora libre deja de estarlo en cualquier momento. */
async function pedir<T>(ruta: string, cuerpo?: object): Promise<Respuesta<T>> {
  try {
    const res = await fetch(`${API}${ruta}`, {
      cache: "no-store",
      ...(cuerpo && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true, datos: json as T };
    return { ok: false, estado: res.status, mensaje: json?.error?.message ?? "No pudimos completar la solicitud. Intenta de nuevo." };
  } catch {
    return { ok: false, estado: 0, mensaje: "No hay conexión. Revisa tu internet e intenta de nuevo." };
  }
}

const DIAS_A_MOSTRAR = 31;

export const pedirDisponibilidad = (doctor: string) =>
  pedir<Disponibilidad>(`/disponibilidad?doctor=${encodeURIComponent(doctor)}&dias=${DIAS_A_MOSTRAR}`);

export const apartarCita = (s: SolicitudCita) =>
  pedir<{ folio: string; token: string }>("", {
    ...s,
    origen: "pagina_principal",
    pagina: window.location.pathname,
    website: "", // campo trampa del backend
  });

export const pedirPase = (token: string) => pedir<PaseCita>(`/pase/${encodeURIComponent(token)}`);
export const cancelarCita = (token: string) => pedir<PaseCita>(`/pase/${encodeURIComponent(token)}/cancelar`, {});
export const urlCalendario = (token: string) => `${API}/pase/${encodeURIComponent(token)}/calendario.ics`;

// ─── Citas guardadas en el teléfono (por doctor) ─────────────────────────────

export type CitaGuardada = { token: string; pase: PaseCita };

const clave = (doctor: string) => `${PREFIJO_CITAS}${doctor}`;

/** Tokens separados por coma: el paciente puede tener su cita y la de un familiar. */
export function leerTokensCita(doctor: string): string[] {
  try {
    return (localStorage.getItem(clave(doctor)) ?? "").split(",").filter(Boolean);
  } catch {
    return []; // navegación privada con el almacenamiento bloqueado
  }
}

function escribirTokens(doctor: string, tokens: string[]) {
  try {
    if (tokens.length) localStorage.setItem(clave(doctor), tokens.join(","));
    else localStorage.removeItem(clave(doctor));
  } catch {}
}

export const guardarTokenCita = (doctor: string, token: string) =>
  escribirTokens(doctor, [...new Set([...leerTokensCita(doctor), token])]);
export const olvidarTokenCita = (doctor: string, token: string) =>
  escribirTokens(doctor, leerTokensCita(doctor).filter((t) => t !== token));

/** Hoy en la zona del consultorio. */
export const hoyEn = (zona: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date());

/**
 * Las citas de este teléfono, por fecha. Olvida las que ya no existen y las de días anteriores; la
 * de hoy se queda todo el día, para quien va en camino. Solo falla si ninguna se pudo leer.
 */
export async function cargarCitasGuardadas(doctor: string): Promise<Respuesta<CitaGuardada[]>> {
  const leidas = await Promise.all(leerTokensCita(doctor).map(async (token) => ({ token, r: await pedirPase(token) })));
  const citas: CitaGuardada[] = [];
  let fallo: Respuesta<never> | null = null;
  for (const { token, r } of leidas) {
    if (r.ok && r.datos.fecha >= hoyEn(r.datos.zona)) citas.push({ token, pase: r.datos });
    else if (r.ok || r.estado === 404) olvidarTokenCita(doctor, token);
    else fallo = r;
  }
  if (fallo && !citas.length) return fallo;
  const orden = (c: CitaGuardada) => `${c.pase.fecha} ${c.pase.hora}`;
  return { ok: true, datos: citas.sort((a, b) => orden(a).localeCompare(orden(b))) };
}
