"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutateData } from "@/app/data/services/mutate-data";
import {
  erroresPorCampo,
  schemaActivarDoctor,
  schemaAsisteA,
  schemaAgenda,
  schemaAltaPersona,
  schemaDocumentId,
  schemaEdicionPersona,
  schemaNuevaAgenda,
  schemaTriage,
  schemaArchivoRutinas,
  schemaGuardarRutinas,
  schemaCambioAprendizaje,
  type GuardarRutinasEntrada,
  type FormAgenda,
  type FormDoctor,
  type FormAsisteA,
  type FormPersona,
  type FormTriage,
} from "@/app/(routes)/dashboard/configuracion/esquemas";
import type { DatosContexto, FaltanteAcceso, PersonaEquipo, PersonaRutina, SeccionContexto, VistaPreviaRutinas } from "@/types/configuracion";
import { cargarContexto } from "@/app/data/services/configuracion-service";

/**
 * Acciones de /dashboard/configuracion (solo dirección; lo decide Strapi en
 * cada ruta, aquí no se confía en que la página ya lo filtró). Validan con
 * los mismos esquemas del formulario y mandan a Strapi solo las claves que
 * acepta cada ruta de `operacion/controllers/configuracion.ts`. Strapi deja
 * cada cambio en la bitácora con quién lo hizo.
 */

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; error: string; campos?: Record<string, string> };

const RUTA = "/dashboard/configuracion";

function invalido(error: import("zod").ZodError): Resultado<never> {
  const campos = erroresPorCampo(error);
  return { ok: false, error: Object.values(campos)[0] ?? "Revisa los campos.", campos };
}

/** Llama a Strapi y traduce el error a un mensaje para el toast (el de Strapi si lo hay). */
async function llamar(metodo: "POST" | "PUT", ruta: string, data: Record<string, unknown>, falla: string) {
  try {
    const r = await mutateData(metodo, `/api/operacion/configuracion${ruta}`, { data });
    if (r?.error) {
      if (r.error.status === 403) return { ok: false as const, error: "Solo dirección puede cambiar la configuración." };
      return { ok: false as const, error: r.error.message && r.error.message !== "Unknown error" ? r.error.message : falla };
    }
    revalidatePath(RUTA);
    return { ok: true as const, data: (r?.data ?? {}) as Record<string, unknown> };
  } catch (e) {
    console.error(`[configuracion] ${metodo} ${ruta} falló`, e);
    return { ok: false as const, error: `${falla} Intenta de nuevo.` };
  }
}

// ── Equipo ───────────────────────────────────────────────────────────────────

/** Alta: si el correo ya tiene usuario, se le asigna rol y perfil; si no, Strapi lo crea con contraseña temporal. */
export async function altaPersona(
  form: FormPersona
): Promise<Resultado<{ persona: PersonaEquipo | null; creado: boolean; contrasenaTemporal: string | null }>> {
  const v = schemaAltaPersona.safeParse(form);
  if (!v.success) return invalido(v.error);
  const { rol, ...perfil } = v.data;
  const r = await llamar("POST", "/equipo", { ...perfil, ...(rol ? { rol } : {}) }, "No se pudo dar de alta.");
  if (!r.ok) return r;
  return {
    ok: true,
    persona: (r.data.persona as PersonaEquipo) ?? null,
    creado: r.data.creado === true,
    contrasenaTemporal: typeof r.data.contrasenaTemporal === "string" ? r.data.contrasenaTemporal : null,
  };
}

export async function guardarPersona(documentId: string, form: FormPersona): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Persona inválida." };
  const v = schemaEdicionPersona.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", `/equipo/${documentId}`, v.data, "No se pudo guardar.");
  return r.ok ? { ok: true } : r;
}

/** Activar o desactivar (Strapi bloquea el usuario; no puede hacerlo uno consigo mismo). */
export async function cambiarActivo(documentId: string, activo: boolean): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Persona inválida." };
  if (typeof activo !== "boolean") return { ok: false, error: "Valor inválido." };
  const r = await llamar("PUT", `/equipo/${documentId}`, { activo }, activo ? "No se pudo activar." : "No se pudo desactivar.");
  return r.ok ? { ok: true } : r;
}

/** Activa a un doctor: Strapi liga su cuenta a su ficha y le da el rol en una sola escritura. */
/** `listo` solo si Strapi comprobó que ya puede entrar; si no, `faltan` dice qué y cómo resolverlo. */
/**
 * Activa a un doctor. Si su cuenta no ha confirmado el correo, el servidor no escribe nada y
 * devuelve `pregunta`; la pantalla se la hace a dirección y, si dice que sí, vuelve a llamar con
 * `confirmarCorreo` (queda en la bitácora con quién lo confirmó).
 */
export async function activarDoctor(
  form: FormDoctor,
  confirmarCorreo = false,
): Promise<Resultado<{ listo: boolean; faltan: FaltanteAcceso[]; pregunta: { texto: string; email: string; doctor: string } | null }>> {
  const v = schemaActivarDoctor.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("POST", "/doctores", { ...v.data, ...(confirmarCorreo ? { confirmarCorreo: true } : {}) }, "No se pudo activar al doctor.");
  if (!r.ok) return r;
  const faltan: FaltanteAcceso[] = Array.isArray(r.data.faltan) ? r.data.faltan : [];
  const pregunta =
    r.data.requiereConfirmarCorreo === true
      ? { texto: String(r.data.pregunta ?? "¿Confirmas que este correo es del doctor?"), email: String(r.data.email ?? v.data.email), doctor: String((r.data.doctor as { nombre?: string } | undefined)?.nombre ?? "").trim() }
      : null;
  return { ok: true, listo: !pregunta && r.data.listo === true && faltan.length === 0, faltan, pregunta };
}

/** Activa a quien mandó su registro corto. `cedula` es la que dirección revisó: si cambió, Strapi lo rechaza. */
export async function activarSolicitud(documentId: string, cedula: string, ficha: string | null): Promise<Resultado<{ listo: boolean; faltan: FaltanteAcceso[] }>> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Solicitud no válida." };
  const r = await llamar("POST", `/solicitudes/${documentId}`, { verificada: true, cedula, ...(ficha ? { ficha } : {}) }, "No se pudo activar.");
  if (!r.ok) return r;
  const faltan: FaltanteAcceso[] = Array.isArray(r.data.faltan) ? r.data.faltan : [];
  return { ok: true, listo: r.data.listo === true, faltan };
}

/** Liga una cuenta a un doctor como su asistente; `aviso` dice si a su rol le falta acceso a casos. */
export async function asignarAsistente(form: FormAsisteA): Promise<Resultado<{ aviso: string | null }>> {
  const v = schemaAsisteA.safeParse(form);
  if (!v.success) return invalido(v.error);
  const { rol, ...resto } = v.data;
  const r = await llamar("POST", "/asistentes", { ...resto, ...(rol ? { rol } : {}) }, "No se pudo guardar.");
  return r.ok ? { ok: true, aviso: typeof r.data.aviso === "string" ? r.data.aviso : null } : r;
}

export async function quitarAsistente(email: string): Promise<Resultado> {
  if (!schemaAsisteA.shape.email.safeParse(email).success) return { ok: false, error: "Correo inválido." };
  const r = await llamar("POST", "/asistentes", { email, doctor: null }, "No se pudo quitar.");
  return r.ok ? { ok: true } : r;
}

// ── Agenda de médicos ────────────────────────────────────────────────────────

export async function crearAgenda(form: FormAgenda): Promise<Resultado> {
  const v = schemaNuevaAgenda.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("POST", "/agendas", v.data, "No se pudo crear la agenda.");
  return r.ok ? { ok: true } : r;
}

export async function guardarAgenda(documentId: string, form: Omit<FormAgenda, "doctor">): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Agenda inválida." };
  const v = schemaAgenda.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", `/agendas/${documentId}`, v.data, "No se pudo guardar la agenda.");
  return r.ok ? { ok: true } : r;
}

// ── Triage y rutinas ─────────────────────────────────────────────────────────

/** Quién coordina las citas de especialidad (y su respaldo fuera de horario). */
export async function guardarCitas(form: { responsable: string; respaldo: string }): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(form?.responsable).success) return { ok: false, error: "Elige al responsable." };
  if (form.respaldo && !schemaDocumentId.safeParse(form.respaldo).success) return { ok: false, error: "Respaldo inválido." };
  const r = await llamar("PUT", "/citas", { responsable: form.responsable, respaldo: form.respaldo || null }, "No se pudo guardar.");
  return r.ok ? { ok: true } : r;
}

export async function guardarTriage(form: FormTriage): Promise<Resultado> {
  const v = schemaTriage.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", "/triage", v.data, "No se pudo guardar el triage.");
  return r.ok ? { ok: true } : r;
}

export async function guardarRutinas(correoRutinas: boolean): Promise<Resultado<{ correoApagadoEnServidor: boolean }>> {
  if (typeof correoRutinas !== "boolean") return { ok: false, error: "Valor inválido." };
  const r = await llamar("PUT", "/rutinas", { correoRutinas }, "No se pudo guardar.");
  if (!r.ok) return r;
  return { ok: true, correoApagadoEnServidor: r.data.correoApagadoEnServidor === true };
}

// ── Funciones y horarios (documento de rutinas individuales) ─────────────────

const texto = (v: unknown) => (typeof v === "string" ? v : "");

/** Lo que devuelve Strapi, con forma segura para pintar (cualquier campo extra se descarta). */
function personaDeVista(v: unknown): PersonaRutina | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  if (!texto(p.nombre)) return null;
  const perfil = p.perfil && typeof p.perfil === "object" ? (p.perfil as PersonaRutina["perfil"]) : null;
  return {
    nombre: texto(p.nombre),
    puesto: texto(p.puesto),
    horarioTexto: texto(p.horarioTexto),
    mision: texto(p.mision),
    nota: texto(p.nota),
    bloques: Array.isArray(p.bloques)
      ? p.bloques.filter((b): b is { hora: string; que: string } => Boolean(b) && typeof b === "object").map((b) => ({ hora: texto(b.hora), que: texto(b.que) }))
      : [],
    registrar: texto(p.registrar),
    resolver: texto(p.resolver),
    semanal: texto(p.semanal),
    registros: Array.isArray(p.registros) ? p.registros.filter((r): r is string => typeof r === "string") : [],
    perfil,
    sugerido: typeof p.sugerido === "string" ? p.sugerido : null,
  };
}

/**
 * Lee el documento (.docx o .json) en Strapi y devuelve la vista previa por
 * persona. No escribe nada: se guarda solo con `guardarRutinasIndividuales`.
 */
export async function vistaPreviaRutinas(nombre: string, contenido: string): Promise<Resultado<{ vista: VistaPreviaRutinas }>> {
  const v = schemaArchivoRutinas.safeParse({ nombre, contenido });
  if (!v.success) return invalido(v.error);
  const r = await llamar("POST", "/rutinas/vista-previa", v.data, "No se pudo leer el documento.");
  if (!r.ok) return r;
  const personas = Array.isArray(r.data.personas) ? r.data.personas.map(personaDeVista).filter((p): p is PersonaRutina => p !== null) : [];
  if (!personas.length) return { ok: false, error: "No encontré personas en el documento. Revisa que sea el de rutinas individuales." };
  return {
    ok: true,
    vista: { documento: texto(r.data.documento), titulo: texto(r.data.titulo), lineamientos: r.data.lineamientos ?? null, personas },
  };
}

/** Guarda el documento revisado: quién es quién y, si se marcó, su horario y áreas en el perfil. */
export async function guardarRutinasIndividuales(entrada: GuardarRutinasEntrada): Promise<Resultado<{ personas: number; perfiles: number }>> {
  const v = schemaGuardarRutinas.safeParse(entrada);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", "/rutinas", v.data, "No se pudo guardar el documento.");
  if (!r.ok) return r;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
  return { ok: true, personas: n(r.data.personas), perfiles: n(r.data.perfiles) };
}

// ── Aprendizajes del asistente ───────────────────────────────────────────────

/**
 * Aprobar, editar o retirar un aprendizaje (Strapi: PUT /api/aprendizajes/:id,
 * solo dirección; valida que no traiga datos de pacientes y deja el cambio en
 * la bitácora de Configuración).
 */
export async function guardarAprendizaje(documentId: string, cambios: unknown): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Aprendizaje inválido." };
  const v = schemaCambioAprendizaje.safeParse(cambios);
  if (!v.success) return invalido(v.error);
  try {
    const r = await mutateData("PUT", `/api/aprendizajes/${documentId}`, { data: v.data });
    if (r?.error) {
      if (r.error.status === 403) return { ok: false, error: "Solo dirección aprueba, edita o retira aprendizajes." };
      return { ok: false, error: r.error.message && r.error.message !== "Unknown error" ? r.error.message : "No se pudo guardar." };
    }
    revalidatePath(RUTA);
    return { ok: true };
  } catch (e) {
    console.error("[configuracion] PUT /aprendizajes falló", e);
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
}

// ── Contexto de empresa ──────────────────────────────────────────────────────

const CLAVES_CONTEXTO = ["rumbo", "compromisos", "quien", "reglas"] as const;

/** Guarda una versión nueva del contexto (Strapi: PUT /api/contexto-empresa, solo dirección; queda en la bitácora). */
export async function guardarContexto(secciones: SeccionContexto[], nota: string): Promise<Resultado<{ version: number }>> {
  if (!Array.isArray(secciones) || secciones.some((s) => !CLAVES_CONTEXTO.includes(s?.clave) || typeof s.texto !== "string" || s.texto.length > 10_000)) {
    return { ok: false, error: "Revisa las secciones (máximo 10,000 caracteres cada una)." };
  }
  const limpias = secciones.map((s) => ({ clave: s.clave, texto: s.texto, confidencial: s.confidencial === true }));
  try {
    const r = await mutateData("PUT", "/api/contexto-empresa", { data: { secciones: limpias, nota: String(nota ?? "").slice(0, 300) } });
    if (r?.error) {
      if (r.error.status === 403) return { ok: false, error: "Solo dirección edita el contexto de empresa." };
      return { ok: false, error: r.error.message && r.error.message !== "Unknown error" ? r.error.message : "No se pudo guardar." };
    }
    revalidatePath(RUTA);
    return { ok: true, version: Number(r?.data?.version ?? 0) };
  } catch (e) {
    console.error("[configuracion] PUT /contexto-empresa falló", e);
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
}

/** Una versión anterior, para verla o usarla como base. */
export async function verVersionContexto(version: number): Promise<DatosContexto["actual"]> {
  if (!Number.isInteger(version) || version < 1) return null;
  return (await cargarContexto(version))?.actual ?? null;
}

// ── Semana de construir empresa ──────────────────────────────────────────────

const ID = /^[a-z0-9]{20,32}$/;

function errorDe(r: { error?: { status?: number; message?: string } }, permiso: string): string {
  if (r.error?.status === 403) return permiso;
  if (r.error?.status === 409) return r.error.message || "Esto cambió desde que lo abriste; recarga.";
  return r.error?.message && r.error.message !== "Unknown error" ? r.error.message : "No se pudo guardar.";
}

/**
 * Aprobar, editar o rechazar el reparto de la semana (Strapi valida la firma
 * de lo que se mostró, las personas, los objetivos y las horas).
 */
export async function decidirReparto(
  documentId: string,
  accion: "aprobar" | "editar" | "rechazar",
  firma: string,
  personas?: Array<{ documentId: string; objetivos: string[]; enfoque: string; horas: number }>,
): Promise<Resultado> {
  if (!ID.test(documentId) || !["aprobar", "editar", "rechazar"].includes(accion)) return { ok: false, error: "Reparto inválido." };
  try {
    const r = await mutateData("POST", `/api/operacion/semana/reparto/${documentId}`, { data: { accion, firma: String(firma), ...(accion === "editar" ? { personas } : {}) } });
    if (r?.error) return { ok: false, error: errorDe(r, "El reparto lo decide dirección general.") };
    revalidatePath(RUTA);
    return { ok: true };
  } catch (e) {
    console.error("[configuracion] reparto falló", e);
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
}

/** Aprobar o rechazar una propuesta del viernes. */
export async function decidirPropuestaSemana(documentId: string, indice: number, accion: "aprobar" | "rechazar", firma: string): Promise<Resultado<{ destino: string | null }>> {
  if (!ID.test(documentId) || !Number.isInteger(indice) || indice < 0 || !["aprobar", "rechazar"].includes(accion)) return { ok: false, error: "Propuesta inválida." };
  try {
    const r = await mutateData("POST", `/api/operacion/semana/propuestas/${documentId}/${indice}`, { data: { accion, firma: String(firma) } });
    if (r?.error) return { ok: false, error: errorDe(r, "Solo dirección decide las propuestas.") };
    revalidatePath(RUTA);
    const p = r?.data?.propuesta;
    return { ok: true, destino: p?.contextoPropuesta ? `propuesta de contexto v${p.contextoPropuesta}` : p?.aprendizaje ? "aprendizaje aprobado" : null };
  } catch (e) {
    console.error("[configuracion] propuesta del viernes falló", e);
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
}

/** Aceptar (versión vigente nueva) o rechazar un cambio propuesto al contexto. */
export async function decidirPropuestaContexto(documentId: string, accion: "aceptar" | "rechazar"): Promise<Resultado<{ version: number | null }>> {
  if (!ID.test(documentId) || !["aceptar", "rechazar"].includes(accion)) return { ok: false, error: "Propuesta inválida." };
  try {
    const r = await mutateData("POST", `/api/contexto-empresa/propuestas/${documentId}`, { data: { accion } });
    if (r?.error) return { ok: false, error: errorDe(r, "Solo dirección acepta cambios al contexto.") };
    revalidatePath(RUTA);
    return { ok: true, version: r?.data?.version ?? null };
  } catch (e) {
    console.error("[configuracion] propuesta de contexto falló", e);
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
}

// ── Archivar tareas viejas ───────────────────────────────────────────────────

export type ResultadoArchivo = {
  antes: string;
  total: number;
  porPersona: Array<{ nombre: string; n: number }>;
  porTipo: Array<{ nombre: string; n: number }>;
  clinicasQueQuedan: number;
  archivadas: number;
  lote?: string;
};

/**
 * Sin `confirmar` Strapi solo cuenta (vista previa). Con `confirmar` cancela
 * las tareas abiertas creadas antes de la fecha, con un motivo que permite
 * deshacerlo por lote. No borra nada.
 */
export async function archivarTareas(antes: string, confirmar: boolean, incluirClinicas = false): Promise<Resultado<{ resultado: ResultadoArchivo }>> {
  if (typeof antes !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(antes)) return { ok: false, error: "Elige la fecha de corte." };
  const r = await llamar("POST", "/archivar", { antes, confirmar: confirmar === true, incluirClinicas: incluirClinicas === true }, "No se pudieron archivar las tareas.");
  if (!r.ok) return r;
  return { ok: true, resultado: r.data as unknown as ResultadoArchivo };
}

export async function deshacerArchivo(lote: string): Promise<Resultado<{ recuperadas: number }>> {
  if (typeof lote !== "string" || !/^arch-\d{8}-\d{4}$/.test(lote)) return { ok: false, error: "Lote inválido." };
  const r = await llamar("POST", "/archivar/deshacer", { lote }, "No se pudo deshacer.");
  if (!r.ok) return r;
  return { ok: true, recuperadas: Number(r.data.recuperadas ?? 0) };
}

// ── Tablero del Dr. Parra ────────────────────────────────────────────────────

/**
 * Corre el tablero ahora (lo mismo que el lunes 08:15). Strapi lo entrega a
 * dirección general y le deja a supervisión lo que falta; una vez por semana
 * (si ya corrió, solo devuelve el texto). Lo disparan control, datos o dirección.
 */
export async function correrTablero(): Promise<Resultado<{ texto: string; preguntas: number; entregas: number }>> {
  try {
    const r = await mutateData("POST", "/api/operacion/rutinas/tablero", {});
    if (r?.error) return { ok: false, error: r.error.status === 403 ? "Solo dirección o supervisión pueden correr el tablero." : "No se pudo correr el tablero." };
    const t = r?.data?.tablero ?? {};
    return { ok: true, texto: String(t.texto ?? ""), preguntas: Number(t.preguntas ?? 0), entregas: Number(t.entregas ?? 0) };
  } catch (e) {
    console.error("[configuracion] tablero falló", e);
    return { ok: false, error: "No se pudo correr el tablero. Intenta de nuevo." };
  }
}

// ── Correo de las 8:00 ───────────────────────────────────────────────────────

/**
 * Manda ahora el correo de la mañana de hoy solo a quien no le llegó (sin
 * servidor de correo, sin correo en su cuenta, falló o no corrió). A quien ya
 * le llegó no se le repite. Lo disparan control, datos o dirección.
 */
export async function mandarCorreoDeHoy(): Promise<Resultado<{ enviados: number; sinEnviar: number }>> {
  try {
    const r = await mutateData("POST", "/api/operacion/rutinas/manana", { reintentar: true });
    if (r?.error) return { ok: false, error: r.error.status === 403 ? "Solo dirección o supervisión pueden mandarlo." : "No se pudo mandar el correo." };
    const lista: Array<{ entregada: boolean; correo?: string }> = r?.data?.resultados ?? [];
    const enviados = lista.filter((x) => x.correo === "enviado").length;
    revalidatePath("/dashboard/configuracion");
    return { ok: true, enviados, sinEnviar: lista.filter((x) => x.entregada && x.correo !== "enviado").length };
  } catch (e) {
    console.error("[configuracion] correo de hoy falló", e);
    return { ok: false, error: "No se pudo mandar el correo. Intenta de nuevo." };
  }
}

// ── Acuerdos con los médicos administrados (22-dic-2026) ────────────────────

export type AcuerdoMedico = { doctor: string; nombre: string; cuotaConsulta: number | null; cuotaProcedimiento: number | null };
export type Acuerdos = { farmacia: string; cuotaConsulta: number | null; cuotaProcedimiento: number | null; medicos: AcuerdoMedico[] };
export type DatosAcuerdos = { acuerdos: Acuerdos; medicosConCobros: Array<{ doctor: string; nombre: string; lineas: number }> };

/** Acuerdos guardados (o los de arranque) y los médicos que cobraron en esa farmacia en 60 días. Solo dirección. */
export async function leerAcuerdos(): Promise<Resultado<{ datos: DatosAcuerdos }>> {
  try {
    const r = await mutateData("GET", "/api/operacion/configuracion/acuerdos");
    if (r?.error) return { ok: false, error: r.error.status === 403 ? "Solo dirección ve los acuerdos con los médicos." : "No se pudieron leer los acuerdos." };
    return { ok: true, datos: r.data as DatosAcuerdos };
  } catch (e) {
    console.error("[configuracion] leerAcuerdos falló", e);
    return { ok: false, error: "No se pudieron leer los acuerdos." };
  }
}

const schemaMonto = z.union([z.number().min(0).max(1_000_000), z.null()]);
const schemaAcuerdos = z.object({
  farmacia: z.string().trim().min(1).max(80),
  cuotaConsulta: schemaMonto,
  cuotaProcedimiento: schemaMonto,
  medicos: z.array(z.object({ doctor: z.string().max(40), nombre: z.string().trim().min(1).max(80), cuotaConsulta: schemaMonto, cuotaProcedimiento: schemaMonto })).max(60),
});

export async function guardarAcuerdos(a: Acuerdos): Promise<Resultado> {
  const v = schemaAcuerdos.safeParse(a);
  if (!v.success) return { ok: false, error: "Revisa los montos: deben ser números de 0 en adelante." };
  const r = await llamar("PUT", "/acuerdos", v.data, "No se pudieron guardar los acuerdos.");
  return r.ok ? { ok: true } : r;
}
