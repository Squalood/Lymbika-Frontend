import { getAuthToken } from "./get-token";
import type { CodigoErrorAgente, ErrorAgente } from "@/types/agente";

/**
 * Llamadas al servicio del asistente (Lymbika-Backend, `agente/servicio`).
 *
 * Van de servidor a servidor: el servicio no tiene CORS. Se manda el JWT del
 * usuario (cookie httpOnly) y el servicio lo valida con `/users/me`; la
 * identidad nunca sale del navegador ni del modelo. En producción su URL es
 * pública (Render), así que además se manda `X-Agente-Clave` con
 * `AGENTE_CLAVE_SERVIDOR`: sin ella el servicio responde 401.
 * `AGENTE_URL` y `AGENTE_CLAVE_SERVIDOR` son de servidor a propósito (sin
 * `NEXT_PUBLIC_`): nunca llegan al navegador.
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

  // En local puede no existir (el servicio tampoco la exige entonces).
  const clave = process.env.AGENTE_CLAVE_SERVIDOR?.trim();

  let res: Response;
  try {
    res = await fetch(`${base}${ruta}`, {
      method: cuerpo ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(clave ? { "X-Agente-Clave": clave } : {}),
        ...(cuerpo ? { "Content-Type": "application/json" } : {}),
      },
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
  return interpretarRespuesta(res.status, json);
}

/**
 * Estado HTTP + cuerpo del servicio → resultado. Lo usan las llamadas directas
 * y el chat asíncrono, que recibe el estado y el cuerpo por /progreso.
 */
export function interpretarRespuesta(status: number, json: Record<string, unknown> | null): RespuestaAgente {
  if (status >= 200 && status < 300 && json) return { ok: true, data: json };

  const error = (json?.error ?? null) as { code?: string; message?: string; detalle?: { motivo?: string } } | null;
  // 401 por la clave entre servidores: falta o no coincide AGENTE_CLAVE_SERVIDOR
  // entre Amplify y Render. No es la sesión del usuario: volver a entrar no lo arregla.
  if (status === 401 && error?.detalle?.motivo === "clave_servidor") {
    console.error("[agente] el servicio rechazó la clave entre servidores (AGENTE_CLAVE_SERVIDOR)");
    return fallo("SIN_CONFIGURAR", "El asistente no está bien configurado en el servidor. Avisa a sistemas.");
  }
  const codigo =
    error?.code && CODIGOS.has(error.code as CodigoErrorAgente)
      ? (error.code as CodigoErrorAgente)
      : (CODIGO_POR_STATUS[status] ?? "UNAVAILABLE");
  return fallo(codigo, error?.message ?? `El asistente respondió ${status}.`);
}
