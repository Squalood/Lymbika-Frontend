"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { interpretarRespuesta, llamarAgente, type RespuestaAgente } from "@/app/data/services/agente-service";
import { mutateData } from "@/app/data/services/mutate-data";
import { cargarBandeja, cargarCasoTrabajo, cargarHistorial, cargarMiTrabajo, cargarPanelHoy } from "@/app/data/services/operacion-service";
import { estadoContactoDe, obtenerCaso } from "@/app/data/services/case-admin-service";
import { getAuthToken } from "@/app/data/services/get-token";
import type {
  Cambio,
  Entrante,
  ErrorAgente,
  PanelHoy,
  PropuestaParaUI,
  RespuestaChat,
  RespuestaImportar,
  ResultadoAplicar,
  TarjetaAgente,
  Bandeja,
  MovimientoCaso,
  CasoTrabajo,
  MiTrabajo,
  ResultadoTrabajo,
} from "@/types/agente";

/**
 * Acciones de /dashboard/asistente. Las validaciones son espejo de las del
 * servicio (`esquemaChat` y `esquemaAplicar` en `agente/servicio/src/servidor.ts`):
 * el servicio rechaza con 400 cualquier clave extra, así que aquí solo se
 * mandan las que acepta. La identidad la pone el servicio a partir del JWT.
 */

/** Espejo de `esquemaEntrante` (agente/servicio/src/servicios/triage.ts). */
const schemaEntrante = z
  .object({
    mensaje: z.string().trim().min(1).max(4000),
    telefono: z.string().trim().max(30).optional(),
    nombre: z.string().trim().max(80).optional(),
  })
  .strict();

const schemaMensaje = z
  .object({
    mensaje: z.string().trim().min(1).max(4000),
    sesionId: z.string().uuid().nullable().optional(),
    peticionId: z.string().uuid().optional(),
    entrante: schemaEntrante.optional(),
  })
  .strict();

const schemaToken = z.string().min(10).max(20_000);

/** Lo que llega del servicio se valida antes de pasarlo al navegador. */
const schemaCambio = z.object({ campo: z.string().max(60), actual: z.unknown(), propuesto: z.unknown() });

const schemaPropuesta = z.object({
  propuestaId: z.string().regex(/^P-[a-f0-9]{12}$/),
  tipo: z.enum(["caso", "estudio", "tarea", "crear_caso", "cita"]).catch("caso"),
  titulo: z.string().max(80).catch("Propuesta"),
  token: z.string().min(10),
  folio: z.string().nullable(),
  casoDocumentId: z.string(),
  cambios: z.array(schemaCambio),
  nota: z.string(),
  expira: z.string(),
});

/** Solo enlaces de wa.me: lo único que abren los botones de las tarjetas. */
const schemaEnlaceWhatsapp = z
  .string()
  .regex(/^https:\/\/wa\.me\/\d{10,13}\?text=/)
  .max(8000)
  .nullable()
  .catch(null);

const schemaTarjeta = z.discriminatedUnion("tipo", [
  z.object({
    tipo: z.literal("respuesta_whatsapp"),
    id: z.string().max(40),
    para: z.string().max(80).nullable(),
    telefono: z.string().max(10).nullable(),
    enlace: schemaEnlaceWhatsapp,
    texto: z.string().max(2000),
    doctor: z.string().max(120),
    origenHorarios: z.enum(["google", "doctoralia", "whatsapp"]),
    casoDocumentId: z.string().max(64).nullable(),
    folio: z.string().max(40).nullable(),
  }),
  z.object({ tipo: z.literal("mensaje_medico"), id: z.string().max(40), doctor: z.string().max(120), enlace: schemaEnlaceWhatsapp, texto: z.string().max(2000) }),
  z.object({
    tipo: z.literal("escalado"),
    id: z.string().max(40),
    destino: z.string().max(120).nullable(),
    disponible: z.boolean().nullable(),
    enlace: schemaEnlaceWhatsapp,
    resumen: z.string().max(800),
    motivo: z.string().max(300),
    folio: z.string().max(40).nullable(),
    casoDocumentId: z.string().max(64).nullable(),
    automatico: z.boolean(),
  }),
  z.object({
    tipo: z.literal("aviso_tarea"),
    id: z.string().max(60),
    para: z.string().max(120),
    enlace: schemaEnlaceWhatsapp,
    texto: z.string().max(1000),
    folio: z.string().max(40).nullable(),
    casoDocumentId: z.string().max(64).nullable(),
  }),
]);

const schemaGrafica = z.object({
  id: z.string().regex(/^G\d{1,2}$/),
  tipo: z.enum(["barras", "avance"]),
  titulo: z.string().max(120),
  filas: z.array(z.object({ etiqueta: z.string().max(60), valor: z.number().finite().nonnegative() })).max(8),
  total: z.number().finite().nonnegative(),
  meta: z.number().finite().positive().optional(),
  fuente: z.string().max(200),
});

const schemaRespuestaChat = z.object({
  respuesta: z.string().nullable().optional(),
  // El servicio solo acepta UUID en `sesionId`: uno que no lo sea se descarta
  // aquí y la siguiente vuelta empieza sesión nueva, en vez de fallar la
  // validación del siguiente mensaje con un aviso que no corresponde.
  sesionId: z.string().uuid().nullable().optional().catch(null),
  propuestas: z.array(schemaPropuesta).optional(),
  // Una tarjeta mal formada se descarta sola, sin tirar la respuesta entera.
  tarjetas: z.array(schemaTarjeta.nullable().catch(null)).optional(),
  // Igual que las tarjetas: una gráfica mal formada se descarta sola.
  graficas: z.array(schemaGrafica.nullable().catch(null)).optional(),
});

const schemaAplicado = z.object({
  data: z.object({
    folio: z.string().nullable().optional(),
    aplicados: z.array(schemaCambio).optional().default([]),
    duplicado: z.boolean().optional(),
  }),
});

/** Mensajes para el equipo, en el tono de `mensajeDeError` de case-admin-actions. */
function mensajeDeError(r: ErrorAgente, contexto: "chat" | "aplicar", conSesion = false): string {
  switch (r.codigo) {
    case "UNAUTHENTICATED":
      return "Tu sesión venció. Vuelve a iniciar sesión.";
    case "FORBIDDEN":
      return contexto === "aplicar"
        ? "Esta propuesta la generó otro usuario; solo quien la pidió puede aprobarla."
        : "Tu usuario no tiene permiso para usar el asistente.";
    case "STALE_DATA":
      return "El caso cambió desde que se hizo la propuesta. Pide una nueva.";
    case "EXPIRED":
      return "La propuesta caducó (duran 24 horas). Pide una nueva.";
    case "UNKNOWN_EFFECT":
      return "No se pudo confirmar el cambio. Revisa el caso en Operación antes de reintentar.";
    case "NOT_FOUND":
      // En /chat el servicio solo da 404 por una sesión ajena o perdida (reinicio).
      return contexto === "chat" && conSesion
        ? "La conversación ya no existe en el asistente. Empieza una nueva."
        : r.error;
    case "UNAVAILABLE":
      return contexto === "chat"
        ? `${r.error} Aprobar propuestas sigue funcionando.`
        : r.error;
    default:
      return r.error;
  }
}

export async function enviarMensaje(entrada: {
  mensaje: string;
  sesionId?: string | null;
  peticionId?: string;
  entrante?: Entrante;
}): Promise<RespuestaChat> {
  try {
    return await enviarMensajeSinCapturar(entrada);
  } catch (e) {
    // Un error no previsto aquí tumbaría la página en el navegador.
    console.error("[agente] enviarMensaje falló", e);
    return { ok: false, codigo: "UNAVAILABLE", error: "El asistente no está disponible en este momento. Aprobar propuestas sigue funcionando." };
  }
}

async function enviarMensajeSinCapturar(entrada: {
  mensaje: string;
  sesionId?: string | null;
  peticionId?: string;
  entrante?: Entrante;
}): Promise<RespuestaChat> {
  const validado = schemaMensaje.safeParse(entrada);
  if (!validado.success) {
    return { ok: false, codigo: "VALIDATION", error: "Escribe un mensaje (máximo 4000 caracteres)." };
  }
  const { mensaje, sesionId, peticionId, entrante } = validado.data;

  const r = await llamarAgente("/chat", {
    mensaje,
    ...(sesionId ? { sesionId } : {}),
    ...(peticionId ? { peticionId } : {}),
    ...(entrante ? { entrante } : {}),
  });
  return aRespuestaChat(r, Boolean(sesionId));
}

/** Respuesta del servicio (directa o recogida del chat asíncrono) → lo que ve el chat. */
function aRespuestaChat(r: RespuestaAgente, conSesion: boolean): RespuestaChat {
  if (!r.ok) return { ...r, error: mensajeDeError(r, "chat", conSesion) };

  const datos = schemaRespuestaChat.safeParse(r.data);
  if (!datos.success) {
    console.error("[agente] respuesta de /chat inesperada", datos.error.issues);
    return { ok: false, codigo: "UNAVAILABLE", error: "El asistente respondió en un formato inesperado." };
  }
  return {
    ok: true,
    respuesta: datos.data.respuesta ?? "",
    sesionId: datos.data.sesionId ?? null,
    propuestas: (datos.data.propuestas ?? []) as PropuestaParaUI[],
    tarjetas: (datos.data.tarjetas ?? []).filter((t): t is NonNullable<typeof t> => t !== null) as TarjetaAgente[],
    graficas: (datos.data.graficas ?? []).filter((g): g is NonNullable<typeof g> => g !== null),
  };
}

// ── Chat asíncrono ──────────────────────────────────────────────────────────
// Amplify corta las peticiones largas: si el asistente tarda (piensa y hace
// varias consultas), la respuesta se perdía con "No se pudo conectar". Ahora
// el mensaje se manda en modo asíncrono (el servicio responde 202 al instante)
// y el navegador recoge la respuesta con `resultadoMensaje` cada pocos segundos.

export type EnvioAsincrono = { ok: true; pendiente: true } | { ok: true; pendiente: false; respuesta: RespuestaChat } | ErrorAgente;

export async function enviarMensajeAsincrono(entrada: {
  mensaje: string;
  sesionId?: string | null;
  peticionId: string;
  entrante?: Entrante;
}): Promise<EnvioAsincrono> {
  try {
    const validado = schemaMensaje.safeParse(entrada);
    if (!validado.success || !validado.data.peticionId) {
      return { ok: false, codigo: "VALIDATION", error: "Escribe un mensaje (máximo 4000 caracteres)." };
    }
    const { mensaje, sesionId, peticionId, entrante } = validado.data;
    const r = await llamarAgente(
      "/chat",
      { mensaje, ...(sesionId ? { sesionId } : {}), peticionId, ...(entrante ? { entrante } : {}), asincrono: true },
      { tiempoMs: 20_000 }
    );
    if (!r.ok) return { ...r, error: mensajeDeError(r, "chat", Boolean(sesionId)) };
    if (r.data.pendiente === true) return { ok: true, pendiente: true };
    // Un servicio sin modo asíncrono contesta completo: se usa tal cual.
    return { ok: true, pendiente: false, respuesta: aRespuestaChat(r, Boolean(sesionId)) };
  } catch (e) {
    console.error("[agente] enviarMensajeAsincrono falló", e);
    return { ok: false, codigo: "UNAVAILABLE", error: "El asistente no está disponible en este momento. Aprobar propuestas sigue funcionando." };
  }
}

/** Resultado del chat asíncrono: `pendiente` mientras el asistente trabaja. */
export async function resultadoMensaje(peticionId: string, conSesion: boolean): Promise<{ pendiente: true } | RespuestaChat> {
  try {
    if (!z.string().uuid().safeParse(peticionId).success) return { ok: false, codigo: "VALIDATION", error: "Petición inválida." };
    const r = await llamarAgente(`/progreso/${peticionId}`, null, { tiempoMs: 15_000 });
    if (!r.ok) return { ...r, error: mensajeDeError(r, "chat", conSesion) };
    if (r.data.listo === true) {
      const estado = typeof r.data.estado === "number" ? r.data.estado : 500;
      const cuerpo = r.data.cuerpo && typeof r.data.cuerpo === "object" ? (r.data.cuerpo as Record<string, unknown>) : null;
      return aRespuestaChat(interpretarRespuesta(estado, cuerpo), conSesion);
    }
    if (r.data.enCurso === false) {
      return { ok: false, codigo: "UNAVAILABLE", error: "El asistente se reinició mientras respondía. Vuelve a enviar tu mensaje." };
    }
    return { pendiente: true };
  } catch (e) {
    console.error("[agente] resultadoMensaje falló", e);
    return { pendiente: true };
  }
}

/**
 * Botones "Copiar" / "Abrir en WhatsApp" de la respuesta para el contacto: la
 * persona la envió, así que el contacto queda "esperando respuesta". Solo
 * cambia ese campo del caso (Strapi registra el cambio en la bitácora) y nunca
 * pisa un "agendado".
 */
export async function marcarEsperandoRespuesta(casoDocumentId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!schemaDocumentId.safeParse(casoDocumentId).success) return { ok: false, error: "Caso inválido." };
    // Si ya quedó agendado (p. ej. se copió el mensaje otra vez), no se regresa.
    if ((await estadoContactoDe(casoDocumentId)) === "agendado") return { ok: true };
    const r = await mutateData("PUT", `/api/cases/${casoDocumentId}`, { data: { estadoContacto: "esperando_respuesta" } });
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo actualizar el contacto." };
    return { ok: true };
  } catch (e) {
    console.error("[agente] marcarEsperandoRespuesta falló", e);
    return { ok: false, error: "No se pudo actualizar el contacto." };
  }
}

/**
 * Botón Aprobar. Usa `POST /propuestas/aplicar` con el token firmado: no pasa
 * por el modelo, funciona aunque la IA esté caída, y el servicio revalida
 * autor, caducidad y versión del caso antes de escribir.
 */
export async function aplicarPropuesta(token: string): Promise<ResultadoAplicar> {
  try {
    return await aplicarPropuestaSinCapturar(token);
  } catch (e) {
    // No se sabe si el servicio alcanzó a escribir: se dice así, sin afirmar éxito.
    console.error("[agente] aplicarPropuesta falló", e);
    return {
      ok: false,
      codigo: "UNKNOWN_EFFECT",
      error: "No se pudo confirmar el cambio. Revisa el caso en Operación antes de reintentar.",
    };
  }
}

async function aplicarPropuestaSinCapturar(token: string): Promise<ResultadoAplicar> {
  const validado = schemaToken.safeParse(token);
  if (!validado.success) return { ok: false, codigo: "VALIDATION", error: "Propuesta inválida." };

  const r = await llamarAgente("/propuestas/aplicar", { token: validado.data });
  if (!r.ok) return { ...r, error: mensajeDeError(r, "aplicar") };

  const datos = schemaAplicado.safeParse(r.data);
  if (!datos.success) {
    // El servicio ya escribió; solo no entendemos el detalle de la respuesta.
    console.error("[agente] respuesta de /propuestas/aplicar inesperada", datos.error.issues);
    revalidatePath("/dashboard/operations", "layout");
    return { ok: true, folio: null, aplicados: [], duplicado: false };
  }
  revalidatePath("/dashboard/operations", "layout");
  return {
    ok: true,
    folio: datos.data.data.folio ?? null,
    aplicados: datos.data.data.aplicados as Cambio[],
    duplicado: datos.data.data.duplicado ?? false,
  };
}

// ── Progreso, importación de chats y panel "Hoy" ────────────────────────────

/** Mismo tope que el servicio (MAX_CHAT en agente/servicio/src/servicios/whatsapp.ts). */
const MAX_CHAT = 200_000;

const schemaImportar = z.object({
  caso: z.object({ folio: z.string().nullable(), documentId: z.string() }).nullable(),
  candidatos: z.array(z.object({ folio: z.string().nullable(), nombrePila: z.string(), telefonoTermina: z.string().nullable() })).default([]),
  analisis: z.object({
    mensajes: z.number(),
    desde: z.string().nullable(),
    hasta: z.string().nullable(),
    paciente: z.object({ nombre: z.string().nullable(), telefonoTermina: z.string().nullable() }),
    estudios: z.array(z.object({ tipo: z.string(), fecha: z.string().nullable() })),
    cotizacion: z.boolean(),
    citas: z.array(z.string()),
    cirugia: z.string().nullable(),
    pago: z.boolean(),
    sintomas: z.boolean(),
    etapaSugerida: z.string(),
    siguientePaso: z.string(),
    resumen: z.string(),
  }),
  alerta: z.object({ folio: z.string(), notificados: z.number() }).nullable().catch(null),
  propuestas: z.array(schemaPropuesta).default([]),
  siguiente: z.string().default(""),
});

/**
 * Importa un chat de WhatsApp (texto pegado o .txt leído en el navegador). El
 * servicio lo lee en memoria sin IA y no lo guarda; devuelve propuestas que se
 * aprueban como cualquier otra. Si detecta síntomas ya avisó a dirección médica.
 */
export async function importarChatWhatsApp(entrada: { texto: string; caso?: string; peticionId?: string }): Promise<RespuestaImportar> {
  try {
    const texto = typeof entrada?.texto === "string" ? entrada.texto : "";
    if (texto.trim().length < 10) return { ok: false, codigo: "VALIDATION", error: "Pega el chat o elige el archivo .txt exportado de WhatsApp." };
    if (texto.length > MAX_CHAT) return { ok: false, codigo: "VALIDATION", error: "El chat es demasiado largo; exporta solo las últimas semanas." };
    const caso = entrada.caso?.trim();
    const peticionId = z.string().uuid().safeParse(entrada.peticionId).success ? entrada.peticionId : undefined;
    const r = await llamarAgente("/importar-whatsapp", { texto, ...(caso ? { caso } : {}), ...(peticionId ? { peticionId } : {}) });
    if (!r.ok) return { ...r, error: mensajeDeError(r, "chat") };
    const datos = schemaImportar.safeParse(r.data);
    if (!datos.success) {
      console.error("[agente] respuesta de /importar-whatsapp inesperada", datos.error.issues);
      return { ok: false, codigo: "UNAVAILABLE", error: "El asistente respondió en un formato inesperado." };
    }
    return { ok: true, ...datos.data, propuestas: datos.data.propuestas as PropuestaParaUI[] };
  } catch (e) {
    console.error("[agente] importarChatWhatsApp falló", e);
    return { ok: false, codigo: "UNAVAILABLE", error: "No se pudo importar el chat en este momento." };
  }
}

export async function recargarPanelHoy(): Promise<PanelHoy | null> {
  try {
    return await cargarPanelHoy();
  } catch {
    return null;
  }
}

const schemaDocumentId = z.string().regex(/^[a-z0-9]{20,32}$/);

/** Acepta un traspaso (solo la persona asignada; lo valida Strapi). */
export async function aceptarTarea(documentId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Tarea inválida." };
    const r = await mutateData("PUT", `/api/tareas/${documentId}/aceptar`, {});
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo aceptar la tarea." };
    return { ok: true };
  } catch (e) {
    console.error("[operacion] aceptarTarea falló", e);
    return { ok: false, error: "No se pudo aceptar la tarea. Intenta de nuevo." };
  }
}

const schemaFecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Fecha de compromiso de una tarea propia vencida (Strapi valida que sea suya, vencida y de hoy a 30 días). */
export async function ponerFechaCompromiso(documentId: string, fecha: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Tarea inválida." };
    if (!schemaFecha.safeParse(fecha).success) return { ok: false, error: "Elige una fecha." };
    const r = await mutateData("PUT", `/api/tareas/${documentId}/compromiso`, { data: { fecha } });
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo guardar la fecha." };
    return { ok: true };
  } catch (e) {
    console.error("[operacion] ponerFechaCompromiso falló", e);
    return { ok: false, error: "No se pudo guardar la fecha. Intenta de nuevo." };
  }
}

const schemaRequisito = z.object({
  proyecto: z.string().regex(/^[a-z0-9-]{3,60}$/),
  titulo: z.string().trim().min(3).max(200),
  vencimiento: schemaFecha,
});

/** Requisito de un proyecto: solo supervisión o dirección, siempre con fecha (lo valida Strapi). */
export async function agregarRequisito(entrada: z.input<typeof schemaRequisito>): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const e = schemaRequisito.safeParse(entrada);
    if (!e.success) return { ok: false, error: "Escribe el requisito y su fecha." };
    // Clave estable por proyecto+título+fecha: un doble clic no duplica el requisito.
    const base = `${e.data.proyecto}:${e.data.titulo.toLowerCase()}:${e.data.vencimiento}`;
    let h = 0;
    for (const c of base) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const opKey = `requisito:${e.data.proyecto}:${h.toString(36)}:${e.data.vencimiento}`;
    const r = await mutateData("POST", "/api/tareas", { data: { titulo: e.data.titulo, proyecto: e.data.proyecto, vencimiento: e.data.vencimiento, opKey } });
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo agregar el requisito." };
    return { ok: true };
  } catch (e) {
    console.error("[operacion] agregarRequisito falló", e);
    return { ok: false, error: "No se pudo agregar el requisito. Intenta de nuevo." };
  }
}

/** Cerrar o reabrir un proyecto (supervisión o dirección; cerrar exige que no quede nada abierto). */
export async function cambiarEstadoProyecto(clave: string, estado: "abierto" | "cerrado"): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!/^[a-z0-9-]{3,60}$/.test(clave) || !["abierto", "cerrado"].includes(estado)) return { ok: false, error: "Proyecto inválido." };
    const r = await mutateData("PUT", `/api/operacion/proyectos/${clave}`, { data: { estado } });
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo cambiar el proyecto." };
    return { ok: true };
  } catch (e) {
    console.error("[operacion] cambiarEstadoProyecto falló", e);
    return { ok: false, error: "No se pudo cambiar el proyecto. Intenta de nuevo." };
  }
}

/** Respuesta a la pregunta de seguimiento: va a la bitácora de los casos mencionados. */
export async function responderSeguimiento(entregaId: string, texto: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const limpio = typeof texto === "string" ? texto.trim() : "";
    if (!schemaDocumentId.safeParse(entregaId).success) return { ok: false, error: "Pregunta inválida." };
    if (!limpio || limpio.length > 4000) return { ok: false, error: "Escribe tu respuesta (máximo 4000 caracteres)." };
    const r = await mutateData("POST", `/api/entregas/${entregaId}/respuesta`, { data: { texto: limpio } });
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo guardar la respuesta." };
    return { ok: true };
  } catch (e) {
    console.error("[operacion] responderSeguimiento falló", e);
    return { ok: false, error: "No se pudo guardar la respuesta. Intenta de nuevo." };
  }
}

/** Botones "Empezar" y "Hecha" del panel Hoy (solo tareas propias; lo valida Strapi). */
export async function actualizarEstadoTarea(
  documentId: string,
  estado: "en_curso" | "hecha",
  evidencia?: string
): Promise<{ ok: true; siguiente: { documentId: string; titulo: string } | null } | { ok: false; error: string }> {
  try {
    if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Tarea inválida." };
    if (estado !== "en_curso" && estado !== "hecha") return { ok: false, error: "Estado inválido." };
    const ev = typeof evidencia === "string" ? evidencia.trim().slice(0, 2000) : "";
    const r = await mutateData("PUT", `/api/tareas/${documentId}`, { data: { estado, ...(ev ? { evidencia: ev } : {}) } });
    if (r?.error) return { ok: false, error: r.error.message ?? "No se pudo actualizar la tarea." };
    // Al completar, Strapi asigna la siguiente de su área (meta.siguiente) dentro de su jornada.
    const sig = r?.meta?.siguiente;
    const siguiente =
      sig && typeof sig.documentId === "string" && typeof sig.titulo === "string" ? { documentId: sig.documentId, titulo: sig.titulo.slice(0, 300) } : null;
    return { ok: true, siguiente };
  } catch (e) {
    console.error("[operacion] actualizarEstadoTarea falló", e);
    return { ok: false, error: "No se pudo actualizar la tarea. Intenta de nuevo." };
  }
}

// ── Foto al paciente ────────────────────────────────────────────────────────
// Buscar al paciente por nombre o folio (Strapi aplica el alcance de quien
// busca: un médico solo encuentra a los suyos) y el destino de subida de su
// caso (la ruta de documentos del caso, la misma que usa Operación).

export type PacienteParaFoto = { documentId: string; folio: string; nombre: string };

/** "María Guadalupe Pérez López" → "María P." (lo justo para reconocerla). */
function nombreCorto(n: unknown) {
  const p = String(n ?? "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "Paciente";
  return p.length > 2 ? `${p[0]} ${p[p.length - 2][0]}.` : p.length === 2 ? `${p[0]} ${p[1][0]}.` : p[0];
}

export async function buscarPacientes(texto: string): Promise<PacienteParaFoto[]> {
  try {
    const t = String(texto ?? "").trim().slice(0, 60);
    if (t.length < 2) return [];
    const token = await getAuthToken();
    if (!token) return [];
    const q = new URLSearchParams({
      "filters[$or][0][fullName][$containsi]": t,
      "filters[$or][1][caseNumber][$containsi]": t,
      "fields[0]": "caseNumber",
      "fields[1]": "fullName",
      "pagination[pageSize]": "6",
      "sort[0]": "updatedAt:desc",
    });
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cases?${q}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!res.ok) return [];
    const json = await res.json();
    return ((json?.data ?? []) as Array<{ documentId: string; caseNumber: string; fullName: string }>).map((c) => ({
      documentId: c.documentId,
      folio: c.caseNumber,
      nombre: nombreCorto(c.fullName),
    }));
  } catch {
    return [];
  }
}

export async function destinoFoto(documentId: string): Promise<{ ok: true; url: string; folio: string } | { ok: false; error: string }> {
  try {
    const caso = await obtenerCaso(documentId);
    if (!caso) return { ok: false, error: "No encontré el caso." };
    const token = (caso as { patientLink?: string | null }).patientLink?.split("/case/")[1] ?? null;
    if (!token) return { ok: false, error: "Este caso no tiene enlace de Mi caso; súbela desde Operación." };
    return { ok: true, url: `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cases/by-token/${encodeURIComponent(token)}/documents`, folio: caso.caseNumber ?? "" };
  } catch {
    return { ok: false, error: "No se pudo preparar la subida. Intenta de nuevo." };
  }
}


// ── Bandeja: asignar desde la fila ──────────────────────────────────────────
// Dos cosas distintas, y el botón dice cuál:
// - "Asignar caso": la persona queda como responsable de TODO el caso
//   (`nextActionOwner`, lo mismo que el selector "Responsable" de Operación).
//   La tarea de detección "Asignar responsable a …" se cierra con la evidencia.
// - "Asignar seguimiento" / "Delegar": solo esa tarea pasa a la persona, como
//   traspaso que ella acepta (PUT /tareas/:id { responsable }).
// Strapi valida que la persona sea del equipo y el alcance de quien asigna.

export async function recargarBandeja(): Promise<Bandeja | null> {
  try {
    return await cargarBandeja();
  } catch {
    return null;
  }
}

export async function historialCaso(casoDocumentId: string): Promise<MovimientoCaso[] | null> {
  if (!schemaDocumentId.safeParse(casoDocumentId).success) return null;
  return cargarHistorial(casoDocumentId).catch(() => null);
}

export type ResultadoAsignar = { ok: true; aviso?: string } | { ok: false; error: string };

export async function asignarPendiente(entrada: {
  tarea: string;
  persona: string;
  nombre: string;
  modo: "caso" | "tarea";
  caso?: string | null;
}): Promise<ResultadoAsignar> {
  try {
    const { tarea, persona, modo, caso } = entrada;
    const nombre = typeof entrada.nombre === "string" ? entrada.nombre.trim().slice(0, 120) : "";
    if (!schemaDocumentId.safeParse(tarea).success || !schemaDocumentId.safeParse(persona).success) return { ok: false, error: "Datos inválidos." };
    if (modo === "caso") {
      if (!caso || !schemaDocumentId.safeParse(caso).success) return { ok: false, error: "Esta tarea no tiene caso." };
      const r = await mutateData("PUT", `/api/cases/${caso}`, { data: { nextActionOwner: persona } });
      if (!r || r.error) return { ok: false, error: r?.error?.message ?? "No se pudo guardar el responsable del caso." };
      const t = await mutateData("PUT", `/api/tareas/${tarea}`, { data: { estado: "hecha", evidencia: `Responsable del caso: ${nombre || "asignado"}` } });
      // El caso ya quedó asignado: si solo falla cerrar la tarea, se avisa sin deshacer.
      if (!t || t.error) return { ok: true, aviso: "El caso quedó asignado, pero la tarea sigue abierta. Ciérrala desde Más." };
      return { ok: true };
    }
    if (modo !== "tarea") return { ok: false, error: "Modo inválido." };
    const r = await mutateData("PUT", `/api/tareas/${tarea}`, { data: { responsable: persona } });
    if (!r || r.error) return { ok: false, error: r?.error?.message ?? "No se pudo asignar la tarea." };
    return { ok: true };
  } catch (e) {
    console.error("[bandeja] asignarPendiente falló", e);
    return { ok: false, error: "No se pudo guardar. Revisa tu conexión e intenta de nuevo." };
  }
}

/**
 * "Deshacer" de la bandeja: deja la tarea (y el caso) como estaban antes de
 * asignar. En "caso", regresa el responsable anterior del caso (o ninguno) y
 * reabre la tarea; en "tarea", regresa la tarea a quien la tenía (o a nadie).
 */
export async function deshacerAsignacion(entrada: {
  tarea: string;
  modo: "caso" | "tarea";
  caso?: string | null;
  responsableTarea: string | null;
  responsableCaso: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { tarea, modo, caso, responsableTarea, responsableCaso } = entrada;
    const valido = (v: string | null | undefined) => v == null || schemaDocumentId.safeParse(v).success;
    if (!schemaDocumentId.safeParse(tarea).success || !valido(responsableTarea) || !valido(responsableCaso)) return { ok: false, error: "Datos inválidos." };
    if (modo === "caso") {
      if (!caso || !schemaDocumentId.safeParse(caso).success) return { ok: false, error: "Esta tarea no tiene caso." };
      const r = await mutateData("PUT", `/api/cases/${caso}`, { data: { nextActionOwner: responsableCaso } });
      if (!r || r.error) return { ok: false, error: r?.error?.message ?? "No se pudo regresar el responsable del caso." };
      const t = await mutateData("PUT", `/api/tareas/${tarea}`, { data: { estado: "pendiente", evidencia: "" } });
      if (!t || t.error) return { ok: false, error: "El caso regresó como estaba, pero la tarea no se pudo reabrir." };
      return { ok: true };
    }
    if (modo !== "tarea") return { ok: false, error: "Modo inválido." };
    const r = await mutateData("PUT", `/api/tareas/${tarea}`, { data: { responsable: responsableTarea } });
    if (!r || r.error) return { ok: false, error: r?.error?.message ?? "No se pudo regresar la tarea." };
    return { ok: true };
  } catch (e) {
    console.error("[bandeja] deshacerAsignacion falló", e);
    return { ok: false, error: "Revisa tu conexión e intenta de nuevo." };
  }
}

// ── Repartir por mí ─────────────────────────────────────────────────────────
// Strapi sugiere a quién pasar cada pendiente (quien ya lleva el caso; si no,
// el área con más espacio hoy). Solo sugiere: se aplica con asignarPendiente.

export type SugerenciaReparto = { tarea: string; persona: { documentId: string; nombre: string } | null; motivo: string };

export async function sugerirReparto(tareas: string[]): Promise<{ ok: true; data: SugerenciaReparto[] } | { ok: false; error: string }> {
  try {
    if (!Array.isArray(tareas) || !tareas.length || tareas.length > 100 || !tareas.every((t) => schemaDocumentId.safeParse(t).success)) {
      return { ok: false, error: "Nada que repartir." };
    }
    const r = await mutateData("POST", "/api/tareas/reparto", { data: { tareas } });
    if (!r || r.error) {
      const st = r?.error?.status;
      return { ok: false, error: st === 404 || st === 405 ? "El servidor aún no tiene el reparto: se activa al desplegar el backend." : (r?.error?.message ?? "No se pudo preparar el reparto.") };
    }
    const data = (Array.isArray(r.data) ? r.data : []).filter(
      (x: SugerenciaReparto) => x && typeof x.tarea === "string" && typeof x.motivo === "string"
    ) as SugerenciaReparto[];
    return { ok: true, data };
  } catch (e) {
    console.error("[bandeja] sugerirReparto falló", e);
    return { ok: false, error: "No se pudo conectar. Intenta de nuevo." };
  }
}

// ── «Mi trabajo» ────────────────────────────────────────────────────────────
// Cada escritura lleva la opKey que generó el navegador: si falla la red y la
// persona toca «Reintentar», se manda la misma y Strapi no duplica nada.

const schemaId = z.string().regex(/^[a-z0-9]{20,32}$/);
const schemaOpKey = z.string().regex(/^[A-Za-z0-9:_.\-]{8,200}$/);
const schemaNecesidad = z.object({ tipo: z.enum(["disponibilidad", "estudio", "cotizacion", "agenda", "cirugia", "seguimiento"]), detalle: z.string().trim().max(200) }).strict();

async function escribirTrabajo<T>(ruta: string, cuerpo: Record<string, unknown>): Promise<ResultadoTrabajo<T>> {
  try {
    const r = await mutateData("POST", `/api/${ruta}`, cuerpo);
    if (r?.error) {
      const status = Number(r.error.status);
      // 4xx: el pendiente cambió o el dato no es válido (reintentar igual no sirve); 5xx o red: sí.
      return { ok: false, error: r.error.message || "No se pudo guardar.", reintentable: !(status >= 400 && status < 500) || status === 409 };
    }
    revalidatePath("/dashboard/asistente");
    return { ok: true, data: (r?.data ?? {}) as T };
  } catch (e) {
    console.error("[mi-trabajo]", ruta, e);
    return { ok: false, error: "No hubo conexión con el servidor. Tu pendiente sigue abierto.", reintentable: true };
  }
}

export async function recargarMiTrabajo(): Promise<MiTrabajo | null> {
  return cargarMiTrabajo();
}

export async function verCasoTrabajo(documentId: string): Promise<CasoTrabajo | null> {
  return schemaId.safeParse(documentId).success ? cargarCasoTrabajo(documentId) : null;
}

export async function coordinarCaso(entrada: { caso: string; opKey: string; necesidades: Array<{ tipo: string; detalle: string }>; nota: string }) {
  const v = z
    .object({ caso: schemaId, opKey: schemaOpKey, necesidades: z.array(schemaNecesidad).min(1).max(5), nota: z.string().trim().max(500) })
    .strict()
    .safeParse(entrada);
  if (!v.success) return { ok: false, error: "Revisa lo que pides al equipo (de 1 a 5 cosas).", reintentable: false } as const;
  return escribirTrabajo<{ caso: string; pendientes: string[] }>("operacion/coordinar", v.data);
}

type AccionPendiente = "tomar" | "borrador" | "enviado" | "resolver" | "indicacion";

export async function accionPendiente(
  id: string,
  accion: AccionPendiente,
  datos: { opKey: string; texto?: string; evidencia?: string; indicacion?: string; siguiente?: string; detalle?: string }
) {
  const v = z
    .object({
      opKey: schemaOpKey,
      texto: z.string().max(1500).optional(),
      evidencia: z.string().max(500).optional(),
      indicacion: z.string().max(1000).optional(),
      siguiente: z.enum(["cotizacion", "agenda", "estudio", "cirugia", "seguimiento", "ninguno"]).optional(),
      detalle: z.string().max(200).optional(),
    })
    .strict()
    .safeParse(datos);
  if (!schemaId.safeParse(id).success || !v.success) return { ok: false, error: "Datos no válidos.", reintentable: false } as const;
  return escribirTrabajo<{ id?: string; duplicado?: boolean; estado?: string; texto?: string; enlace?: string | null; canalConectado?: boolean; siguiente?: string | null }>(
    `operacion/trabajo/${id}/${accion}`,
    v.data
  );
}

export async function incorporarEstudio(estudio: string, datos: { opKey: string; nota: string; motivoRevision: string; documentoId: number | null }) {
  const v = z
    .object({ opKey: schemaOpKey, nota: z.string().trim().max(600), motivoRevision: z.string().trim().min(1).max(300), documentoId: z.number().int().positive().nullable() })
    .strict()
    .safeParse(datos);
  if (!schemaId.safeParse(estudio).success || !v.success) return { ok: false, error: "Escribe el motivo de la revisión para el especialista.", reintentable: false } as const;
  return escribirTrabajo<{ estudio: string; revision: string; medicoConCuenta: boolean; duplicado: boolean }>(`operacion/estudios/${estudio}/incorporar`, v.data);
}
