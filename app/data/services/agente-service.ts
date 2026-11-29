import { getAuthToken } from "./get-token";
import type { CodigoErrorAgente, ErrorAgente } from "@/types/agente";

/**
 * Llamadas al servicio del asistente (Lymbika-Backend, `agente/servicio`).
 *
 * Van de servidor a servidor: el servicio no tiene CORS y escucha solo en
 * 127.0.0.1. Se manda el JWT del usuario (cookie httpOnly) y el servicio lo
 * valida con `/users/me`; la identidad nunca sale del navegador ni del modelo.
 * `AGENTE_URL` es de servidor a propósito (sin `NEXT_PUBLIC_`).
 */

/** `/chat` consume la respuesta completa del modelo (hasta 12 turnos): puede tardar. */
const TIEMPO_MAXIMO_MS = 120_000;

const CODIGOS = new Set<CodigoErrorAgente>([
  "VALIDATION",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "AMBIGUOUS",
  "CONFLICT",
  "STALE_DATA",
  "APPROVAL_REQUIRED",
  "EXPIRED",
  "UNAVAILABLE",
  "UNKNOWN_EFFECT",
]);

/** Por status, si el cuerpo no trae un código reconocible. */
const CODIGO_POR_STATUS: Record<number, CodigoErrorAgente> = {
  400: "VALIDATION",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  410: "EXPIRED",
  502: "UNKNOWN_EFFECT",
};

export type RespuestaAgente = { ok: true; data: Record<string, unknown> } | ErrorAgente;

function fallo(codigo: CodigoErrorAgente, error: string): ErrorAgente {
  return { ok: false, codigo, error };
}

/** POST JSON (o GET sin cuerpo) al servicio. Nunca lanza: los errores vuelven como `{ ok: false }`. */
export async function llamarAgente(
  ruta: "/chat" | "/propuestas/aplicar" | "/importar-whatsapp" | `/progreso/${string}`,
  cuerpo: Record<string, unknown> | null,
  opciones: { tiempoMs?: number } = {}
): Promise<RespuestaAgente> {
  const base = process.env.AGENTE_URL?.replace(/\/+$/, "");
  if (!base) return fallo("SIN_CONFIGURAR", "El asistente no está configurado (falta AGENTE_URL).");

  const token = await getAuthToken();
  if (!token) return fallo("UNAUTHENTICATED", "Tu sesión venció. Vuelve a iniciar sesión.");

  let res: Response;
  try {
    res = await fetch(`${base}${ruta}`, {
      method: cuerpo ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(opciones.tiempoMs ?? TIEMPO_MAXIMO_MS),
    });
  } catch (e) {
    const tiempo = e instanceof Error && e.name === "TimeoutError";
    console.error("[agente]", ruta, tiempo ? "tiempo agotado" : e);
    return fallo(
      "UNAVAILABLE",
      tiempo
        ? "El asistente tardó demasiado en responder."
        : "No se pudo conectar con el asistente."
    );
  }

  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;

  if (res.ok && json) return { ok: true, data: json };

  const error = (json?.error ?? null) as { code?: string; message?: string } | null;
  const codigo =
    error?.code && CODIGOS.has(error.code as CodigoErrorAgente)
      ? (error.code as CodigoErrorAgente)
      : (CODIGO_POR_STATUS[res.status] ?? "UNAVAILABLE");
  return fallo(codigo, error?.message ?? `El asistente respondió ${res.status}.`);
}
