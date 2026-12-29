"use server";

/**
 * «¿Ya se realizó?» de una cirugía cuya fecha pasó (28-dic-2026, Dr. Parra). Llamadas a
 * `/api/cirugia-realizada/:caso` con la sesión de quien responde: el cirujano del caso (con su
 * interruptor) o el equipo de Operación. Qué puede ver y hacer lo decide Strapi.
 * Nunca lanzan: devuelven `{ ok, data | error }`. Sin conexión, nada cambia y se dice.
 */

import { getAuthToken } from "@/app/data/services/get-token";

export type RespuestaRealizada = "si_ese_dia" | "si_otra_fecha" | "reprogramada" | "cancelada";
export type VistaRealizada = {
  caso: string;
  paciente: string | null;
  folio: string | null;
  /** Fecha programada (YYYY-MM-DD). */
  fecha: string | null;
  realizadaEn: string | null;
  estado: string | null;
  pregunta: boolean;
  opciones: Array<{ valor: RespuestaRealizada; texto: string; pideFecha: boolean }>;
  registro: Array<{ respuesta: string; nombre: string; en: string; origen: "medico" | "operacion"; realizadaEn: string | null; nuevaFecha: string | null }>;
  tareasPreoperatorias: Array<{ id: string; titulo: string | null; marcada?: boolean }>;
  hecho?: string;
  cerradas?: number;
};

type Resultado<T> = { ok: true; data: T; repetido?: boolean } | { ok: false; error: string };
const ID = /^[a-z0-9]{20,32}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

async function pedir<T>(metodo: "GET" | "POST", ruta: string, cuerpo?: unknown): Promise<Resultado<T>> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cirugia-realizada${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo !== undefined ? JSON.stringify({ data: cuerpo }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error?.message ?? (res.status === 404 ? "Caso no encontrado." : `No se pudo (${res.status}). No se hizo nada.`) };
    return { ok: true, data: json?.data as T, repetido: Boolean(json?.repetido) };
  } catch {
    return { ok: false, error: "Sin conexión. No se hizo nada; intenta de nuevo." };
  }
}

export async function leerRealizada(caso: string) {
  if (!ID.test(caso)) return { ok: false, error: "Caso no válido." } as const;
  return pedir<VistaRealizada>("GET", `/${caso}`);
}

export async function responderRealizada(caso: string, respuesta: RespuestaRealizada, fecha?: string | null) {
  if (!ID.test(caso)) return { ok: false, error: "Caso no válido." } as const;
  if (fecha && !FECHA.test(fecha)) return { ok: false, error: "Fecha no válida." } as const;
  return pedir<VistaRealizada>("POST", `/${caso}`, { respuesta, ...(fecha ? { fecha } : {}) });
}

export async function cerrarTareasPreoperatorias(caso: string, tareas: string[]) {
  if (!ID.test(caso)) return { ok: false, error: "Caso no válido." } as const;
  const ids = tareas.filter((t) => ID.test(t)).slice(0, 100);
  if (!ids.length) return { ok: false, error: "Elige al menos una." } as const;
  return pedir<VistaRealizada>("POST", `/${caso}/cerrar-tareas`, { tareas: ids });
}
