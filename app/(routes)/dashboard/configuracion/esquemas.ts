import { z } from "zod";
import type { PersonaRutina } from "@/types/configuracion";

/**
 * Validaciones de /dashboard/configuracion, compartidas por el formulario
 * (errores bajo cada campo, sin ir al servidor) y las Server Actions
 * (`app/data/actions/configuracion-actions.ts`), que vuelven a validar porque
 * una acción se puede llamar sin pasar por el formulario. Son espejo de
 * `perfilValido`, `agendaValida` y `horarioValido` del controller de Strapi
 * (`operacion/controllers/configuracion.ts`): si cambian allá, cambian aquí.
 * Strapi sigue siendo quien decide; esto solo evita idas y vueltas.
 *
 * No va en el archivo de acciones porque un archivo "use server" solo puede
 * exportar funciones async.
 */

/** Mismas áreas que `AREAS` de Strapi (operacion/utils/tipos.ts). */
export const AREAS_EQUIPO = [
  "seguimiento",
  "cotizaciones",
  "agenda",
  "farmacia",
  "administracion",
  "control",
  "datos",
  "comercial",
  "regulatorio",
  "direccion_medica",
  "coordinacion_medica",
  "direccion",
] as const;

export const NIVELES_EQUIPO = ["operativo", "control", "tecnico", "direccion_medica", "direccion"] as const;

export const DIAS_AGENDA = ["lun", "mar", "mie", "jue", "vie", "sab", "dom"] as const;

export const ETIQUETA_AREA: Record<string, string> = {
  seguimiento: "Seguimiento",
  cotizaciones: "Cotizaciones y estudios",
  agenda: "Agenda y WhatsApp",
  farmacia: "Farmacia: inventario, caducidades, cortes y surtido",
  administracion: "Administración",
  control: "Control de pendientes",
  datos: "Datos y técnico",
  comercial: "Comercial: prospectos y visitas a médicos",
  regulatorio: "Regulación sanitaria",
  direccion_medica: "Dirección médica",
  coordinacion_medica: "Coordinación médica (delega y da seguimiento)",
  direccion: "Dirección",
};

export const ETIQUETA_NIVEL: Record<string, string> = {
  operativo: "Operativo",
  control: "Control",
  tecnico: "Técnico",
  direccion_medica: "Dirección médica",
  direccion: "Dirección",
};

export const ETIQUETA_DIA: Record<(typeof DIAS_AGENDA)[number], string> = {
  lun: "Lunes",
  mar: "Martes",
  mie: "Miércoles",
  jue: "Jueves",
  vie: "Viernes",
  sab: "Sábado",
  dom: "Domingo",
};

export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DOCTORALIA = /^https:\/\/(www\.)?doctoralia\.com\.mx\//;
const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

export const schemaDocumentId = z.string().regex(/^[a-z0-9]{20,32}$/, "Identificador inválido.");

/** Solo dígitos; vacío = sin número. */
const whatsapp = (mensaje: string) =>
  z
    .string()
    .trim()
    .max(30)
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v === "" || v.length === 10, mensaje)
    .transform((v) => v || null);

const correo = z.string().trim().toLowerCase().max(120).email("Correo inválido.");

/** Bloque de horario: los dos o ninguno, HH:MM y el inicio antes del fin. */
function revisarBloque(
  ini: string,
  fin: string,
  ctx: z.RefinementCtx,
  campoIni: string,
  campoFin: string
) {
  if (!ini && !fin) return;
  if (!ini || !fin) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [ini ? campoFin : campoIni], message: "El bloque lleva inicio y fin (o ninguno)." });
    return;
  }
  if (!HHMM.test(ini)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [campoIni], message: "Usa HH:MM (24 h)." });
  if (!HHMM.test(fin)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [campoFin], message: "Usa HH:MM (24 h)." });
  if (HHMM.test(ini) && HHMM.test(fin) && minutos(ini) >= minutos(fin)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [campoFin], message: "El fin debe ser después del inicio." });
  }
}

// ── Equipo ───────────────────────────────────────────────────────────────────

const camposPersona = {
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(60, "Máximo 60 caracteres."),
  apellido: z.string().trim().max(60, "Máximo 60 caracteres."),
  whatsapp: whatsapp("El WhatsApp debe tener 10 dígitos."),
  horasJornada: z
    .string()
    .trim()
    .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 12), "La jornada va de 0 a 12 horas.")
    .transform((v) => (v === "" ? null : Number(v))),
  bloqueInicio: z.string().trim(),
  bloqueFin: z.string().trim(),
  areas: z.array(z.enum(AREAS_EQUIPO, { errorMap: () => ({ message: "Área inválida." }) })),
  nivel: z.enum(NIVELES_EQUIPO, { errorMap: () => ({ message: "Elige el nivel." }) }),
  veConfidencial: z.boolean(),
};

/** Lo que escribe el formulario de una persona (todo texto salvo áreas y casillas). */
export type FormPersona = {
  email: string;
  nombre: string;
  apellido: string;
  whatsapp: string;
  horasJornada: string;
  bloqueInicio: string;
  bloqueFin: string;
  areas: string[];
  nivel: string;
  veConfidencial: boolean;
  /** Solo en el alta, y solo si hay más de un rol del equipo. */
  rol?: string;
};

const sinBloqueVacio = <T extends { bloqueInicio: string; bloqueFin: string }>(v: T) => ({
  ...v,
  bloqueInicio: v.bloqueInicio || null,
  bloqueFin: v.bloqueFin || null,
});

/** Activar doctor: cuenta ya registrada + ficha publicada + rol (los dos últimos los decide y valida Strapi). */
export type FormDoctor = { email: string; doctor: string; rol: string };

export const schemaActivarDoctor = z.object({
  email: correo,
  doctor: z.string().regex(/^[a-z0-9]{20,32}$/, "Elige su ficha."),
  rol: z.string().regex(/^\d+$/, "Elige el rol.").transform(Number),
});

/** «Asiste a»: correo de la cuenta, el doctor al que asiste y, si hace falta, un rol del equipo. */
export const schemaAsisteA = z.object({
  email: correo,
  doctor: z.string().regex(/^[a-z0-9]{20,32}$/, "Elige al doctor."),
  rol: z
    .string()
    .regex(/^\d*$/, "Elige el rol.")
    .transform((v) => (v ? Number(v) : null)),
});
export type FormAsisteA = z.input<typeof schemaAsisteA>;

export const schemaEdicionPersona = z
  .object({ ...camposPersona, email: correo })
  .superRefine((v, ctx) => revisarBloque(v.bloqueInicio, v.bloqueFin, ctx, "bloqueInicio", "bloqueFin"))
  .transform(sinBloqueVacio);

export const schemaAltaPersona = z
  .object({
    ...camposPersona,
    email: correo,
    rol: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || /^\d+$/.test(v), "Rol inválido.")
      .transform((v) => (v ? Number(v) : undefined)),
  })
  .superRefine((v, ctx) => revisarBloque(v.bloqueInicio, v.bloqueFin, ctx, "bloqueInicio", "bloqueFin"))
  .transform(sinBloqueVacio);

// ── Agenda de médicos ────────────────────────────────────────────────────────

export type FormAgenda = {
  doctor: string;
  tipo: string;
  calendarioId: string;
  enlaceDoctoralia: string;
  whatsapp: string;
  duracionMin: string;
  horario: Record<string, Array<[string, string]>>;
  activo: boolean;
  notas: string;
};

const schemaHorario = z
  .record(z.string(), z.array(z.tuple([z.string(), z.string()])))
  .superRefine((h, ctx) => {
    for (const [dia, tramos] of Object.entries(h)) {
      if (!(DIAS_AGENDA as readonly string[]).includes(dia)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [dia], message: `Día inválido: ${dia}.` });
        continue;
      }
      tramos.forEach(([ini, fin], i) => {
        if (!HHMM.test(ini) || !HHMM.test(fin) || minutos(ini) >= minutos(fin)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [dia, i],
            message: `${ETIQUETA_DIA[dia as (typeof DIAS_AGENDA)[number]]}: usa HH:MM y que el inicio sea antes del fin.`,
          });
        }
      });
    }
  })
  // Los días sin tramos no se mandan (así los guarda Strapi).
  .transform((h) => Object.fromEntries(Object.entries(h).filter(([, t]) => t.length > 0)));

const camposAgenda = {
  tipo: z.enum(["google", "doctoralia", "whatsapp"], { errorMap: () => ({ message: "Elige cómo agenda el médico." }) }),
  calendarioId: z.string().trim().max(200, "Máximo 200 caracteres."),
  enlaceDoctoralia: z
    .string()
    .trim()
    .max(500, "Máximo 500 caracteres.")
    .refine((v) => v === "" || DOCTORALIA.test(v), "Debe empezar con https://www.doctoralia.com.mx/"),
  whatsapp: whatsapp("El WhatsApp del médico debe tener 10 dígitos."),
  duracionMin: z
    .string()
    .trim()
    .refine((v) => /^\d+$/.test(v) && Number(v) >= 10 && Number(v) <= 240, "La consulta dura de 10 a 240 minutos.")
    .transform(Number),
  horario: schemaHorario,
  activo: z.boolean(),
  notas: z.string().trim().max(1000, "Máximo 1000 caracteres."),
};

type CamposAgenda = { tipo: string; calendarioId: string; enlaceDoctoralia: string; whatsapp: string | null };

/** Lo obligatorio según el tipo: Google → calendario, Doctoralia → enlace, WhatsApp → número. */
function revisarTipo(v: CamposAgenda, ctx: z.RefinementCtx) {
  if (v.tipo === "google" && !v.calendarioId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["calendarioId"], message: "Con Google Calendar, el calendario es obligatorio." });
  if (v.tipo === "doctoralia" && !v.enlaceDoctoralia) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["enlaceDoctoralia"], message: "Con Doctoralia, el enlace es obligatorio." });
  if (v.tipo === "whatsapp" && !v.whatsapp) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["whatsapp"], message: "Con agenda por WhatsApp, el número del médico es obligatorio." });
}

/** Vacíos → null, como los guarda Strapi. */
const nulos = <T extends { calendarioId: string; enlaceDoctoralia: string; notas: string }>(v: T) => ({
  ...v,
  calendarioId: v.calendarioId || null,
  enlaceDoctoralia: v.enlaceDoctoralia || null,
  notas: v.notas || null,
});

export const schemaAgenda = z.object(camposAgenda).superRefine(revisarTipo).transform(nulos);

export const schemaNuevaAgenda = z
  .object({ ...camposAgenda, doctor: z.string().regex(/^[a-z0-9]{20,32}$/, "Elige un médico.") })
  .superRefine(revisarTipo)
  .transform(nulos);

// ── Triage ───────────────────────────────────────────────────────────────────

export type FormTriage = {
  responsable: string;
  respaldo: string;
  responsableInicio: string;
  responsableFin: string;
  respaldoInicio: string;
  respaldoFin: string;
};

export const schemaTriage = z
  .object({
    responsable: z.string().regex(/^[a-z0-9]{20,32}$/, "Elige al responsable."),
    respaldo: z.string().trim(),
    responsableInicio: z.string().trim(),
    responsableFin: z.string().trim(),
    respaldoInicio: z.string().trim(),
    respaldoFin: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (v.respaldo && !/^[a-z0-9]{20,32}$/.test(v.respaldo)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["respaldo"], message: "Respaldo inválido." });
    if (v.respaldo && v.respaldo === v.responsable) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["respaldo"], message: "El respaldo debe ser otra persona." });
    revisarBloque(v.responsableInicio, v.responsableFin, ctx, "responsableInicio", "responsableFin");
    if (v.respaldo) revisarBloque(v.respaldoInicio, v.respaldoFin, ctx, "respaldoInicio", "respaldoFin");
  })
  // Forma que espera Strapi: bloque solo si se capturó (si no, no se toca el del perfil).
  .transform((v) => ({
    responsable: v.responsable,
    respaldo: v.respaldo || null,
    ...(v.responsableInicio ? { bloqueResponsable: { inicio: v.responsableInicio, fin: v.responsableFin } } : {}),
    ...(v.respaldo && v.respaldoInicio ? { bloqueRespaldo: { inicio: v.respaldoInicio, fin: v.respaldoFin } } : {}),
  }));

// ── Funciones y horarios (documento de rutinas) ──────────────────────────────

/** Tope del archivo: 2 MB (en base64 ≈ 2.8 M caracteres). El body de una Server Action en Amplify topa en ~6 MB. */
export const MAX_ARCHIVO_RUTINAS = 2 * 1024 * 1024;

export const schemaArchivoRutinas = z.object({
  nombre: z
    .string()
    .trim()
    .max(200)
    .regex(/\.(docx|json)$/i, "Sube el documento en .docx o .json."),
  contenido: z
    .string()
    .min(1, "El archivo está vacío.")
    .max(Math.ceil((MAX_ARCHIVO_RUTINAS * 4) / 3) + 4, "El archivo pesa más de 2 MB.")
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "El archivo no se pudo leer."),
});

/** Texto recortado: lo que venga del documento se guarda, pero nunca más largo que el tope. */
const recortado = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, max) : v == null ? "" : v), z.string());
const hhmmONulo = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(HHMM, "Usa HH:MM.").nullable());

const schemaPerfilSugerido = z
  .object({
    bloqueInicio: hhmmONulo,
    bloqueFin: hhmmONulo,
    horasJornada: z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().min(0).max(12).nullable()),
    areas: z.array(z.enum(AREAS_EQUIPO)).optional(),
    nivel: z.enum(NIVELES_EQUIPO).optional(),
    veConfidencial: z.boolean().optional(),
  })
  .nullable();

const schemaPersonaRutina = z
  .object({
    nombre: recortado(80).pipe(z.string().min(1, "Falta el nombre de una persona.")),
    puesto: recortado(200),
    horarioTexto: recortado(200),
    mision: recortado(2000),
    nota: recortado(2000),
    bloques: z.array(z.object({ hora: recortado(80), que: recortado(1500) })).max(40),
    registrar: recortado(2000),
    resolver: recortado(2000),
    semanal: recortado(2000),
    registros: z.array(z.string().regex(/^[a-z_]{2,40}$/)).max(20),
    perfil: schemaPerfilSugerido.optional().transform((p) => p ?? null),
    persona: schemaDocumentId.nullable(),
    aplicarPerfil: z.boolean(),
  })
  // Sin integrante o sin perfil sugerido no hay a quién ni qué aplicar.
  .transform((p) => ({ ...p, aplicarPerfil: p.aplicarPerfil && Boolean(p.persona && p.perfil) }));

// Una cuenta puede cubrir varios perfiles del documento (alguien con dos papeles):
// Strapi junta sus rutinas y aplica el horario del primero.
export const schemaGuardarRutinas = z.object({
  documento: recortado(80).pipe(z.string().min(1, "Falta el nombre del documento.")),
  titulo: recortado(200),
  lineamientos: z.unknown().refine((v) => JSON.stringify(v ?? null).length <= 60_000, "Los lineamientos son demasiado largos."),
  personas: z.array(schemaPersonaRutina).min(1, "El documento no trae personas.").max(40),
});

/** Lo que manda la pantalla; la acción lo vuelve a validar con `schemaGuardarRutinas`. */
export type GuardarRutinasEntrada = {
  documento: string;
  titulo: string;
  lineamientos: unknown;
  personas: Array<Omit<PersonaRutina, "sugerido"> & { persona: string | null; aplicarPerfil: boolean }>;
};

/** Errores de zod → { campo: mensaje } (el primero de cada campo) para pintarlos bajo cada input. */
export function erroresPorCampo(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) {
    const clave = i.path.join(".") || "_";
    if (!out[clave]) out[clave] = i.message;
  }
  return out;
}

// ── Aprendizajes del asistente ───────────────────────────────────────────────

export const ETIQUETA_ORIGEN_APRENDIZAJE: Record<string, string> = {
  correccion: "Corrección",
  rechazo: "Propuesta rechazada o editada",
  sugerencia: "Sugerencia",
  pregunta_sin_respuesta: "Pregunta sin respuesta",
  wbr: "Propuesta del viernes (WBR)",
};

export const ETIQUETA_TEMA_APRENDIZAJE: Record<string, string> = {
  casos: "Casos",
  tareas: "Tareas",
  whatsapp: "WhatsApp",
  citas: "Citas",
  cotizaciones: "Cotizaciones",
  estudios: "Estudios",
  reportes: "Reportes",
  equipo: "Equipo",
  otro: "Otro",
};

/** Lo que acepta PUT /api/aprendizajes/:id. Strapi vuelve a validar (y busca datos de pacientes). */
export const schemaCambioAprendizaje = z
  .object({
    estado: z.enum(["aprobada", "retirada"]).optional(),
    texto: z.string().trim().min(10, "Mínimo 10 caracteres.").max(500, "Máximo 500 caracteres.").optional(),
    alcance: z.enum(["equipo", "persona", "area"]).optional(),
    area: z.enum(AREAS_EQUIPO).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: "No hay cambios." })
  .refine((d) => d.alcance !== "area" || d.area, { message: "Elige el área.", path: ["area"] });
