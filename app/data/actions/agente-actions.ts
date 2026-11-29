"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { llamarAgente } from "@/app/data/services/agente-service";
import type {
  Cambio,
  ErrorAgente,
  PropuestaParaUI,
  RespuestaChat,
  ResultadoAplicar,
} from "@/types/agente";
import { CAMPOS_PROPUESTA } from "@/types/agente";

/**
 * Acciones de /dashboard/asistente. Las validaciones son espejo de las del
 * servicio (`esquemaChat` y `esquemaAplicar` en `agente/servicio/src/servidor.ts`):
 * el servicio rechaza con 400 cualquier clave extra, así que aquí solo se
 * mandan las que acepta. La identidad la pone el servicio a partir del JWT.
 */

const schemaMensaje = z
  .object({
    mensaje: z.string().trim().min(1).max(4000),
    sesionId: z.string().uuid().nullable().optional(),
  })
  .strict();

const schemaToken = z.string().min(10).max(20_000);

/** Lo que llega del servicio se valida antes de pasarlo al navegador. */
const schemaPropuesta = z.object({
  propuestaId: z.string().regex(/^P-[a-f0-9]{12}$/),
  token: z.string().min(10),
  folio: z.string().nullable(),
  casoDocumentId: z.string(),
  cambios: z.array(
    z.object({ campo: z.enum(CAMPOS_PROPUESTA), actual: z.unknown(), propuesto: z.unknown() })
  ),
  nota: z.string(),
  expira: z.string(),
});

const schemaRespuestaChat = z.object({
  respuesta: z.string().nullable().optional(),
  // El servicio solo acepta UUID en `sesionId`: uno que no lo sea se descarta
  // aquí y la siguiente vuelta empieza sesión nueva, en vez de fallar la
  // validación del siguiente mensaje con un aviso que no corresponde.
  sesionId: z.string().uuid().nullable().optional().catch(null),
  propuestas: z.array(schemaPropuesta).optional(),
});

const schemaAplicado = z.object({
  data: z.object({
    folio: z.string().nullable().optional(),
    aplicados: z.array(z.object({ campo: z.enum(CAMPOS_PROPUESTA), actual: z.unknown(), propuesto: z.unknown() })),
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
}): Promise<RespuestaChat> {
  const validado = schemaMensaje.safeParse(entrada);
  if (!validado.success) {
    return { ok: false, codigo: "VALIDATION", error: "Escribe un mensaje (máximo 4000 caracteres)." };
  }
  const { mensaje, sesionId } = validado.data;

  const r = await llamarAgente("/chat", sesionId ? { mensaje, sesionId } : { mensaje });
  if (!r.ok) return { ...r, error: mensajeDeError(r, "chat", Boolean(sesionId)) };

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
  };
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
