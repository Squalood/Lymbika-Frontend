"use server";

/**
 * Agente proactivo del médico (fase 1, 28-dic-2026): llamadas a `/api/avisos-medico` con la sesión
 * del médico. Qué ve y qué puede hacer lo decide Strapi (solo sus avisos; interruptor por médico).
 * Nunca lanzan: devuelven `{ ok, data | error }`. Sin conexión, nada cambia y se dice.
 */

import { getAuthToken } from "@/app/data/services/get-token";
import type { AvisoMedico, AvisosMedico, CambioClinico, DatosClinicos } from "./avisos-tipos";

type Resultado<T> = { ok: true; data: T; repetido?: boolean } | { ok: false; error: string };
const ID = /^[a-z0-9]{20,32}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

async function pedir<T>(metodo: "GET" | "POST", ruta: string, cuerpo?: unknown): Promise<Resultado<T>> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/avisos-medico${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo !== undefined ? JSON.stringify({ data: cuerpo }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error?.message ?? (res.status === 404 ? "Ese aviso ya no está." : `No se pudo (${res.status}). No se hizo nada.`) };
    return { ok: true, data: json?.data as T, repetido: Boolean(json?.repetido) };
  } catch {
    return { ok: false, error: "Sin conexión. No se hizo nada; intenta de nuevo." };
  }
}

export async function leerAvisos(): Promise<Resultado<AvisosMedico>> {
  return pedir<AvisosMedico>("GET", "");
}

export async function responderAviso(id: string, accion: "si" | "cambiar" | "ahora_no", cambios: { fecha?: string | null; quien?: "lymbika" | "asistente" | null } = {}) {
  if (!ID.test(id)) return { ok: false as const, error: "Aviso no válido." };
  if (cambios.fecha && !FECHA.test(cambios.fecha)) return { ok: false as const, error: "Fecha no válida." };
  return pedir<AvisoMedico>("POST", `/${id}/responder`, { accion, ...(cambios.fecha ? { fecha: cambios.fecha } : {}), ...(cambios.quien ? { quien: cambios.quien } : {}) });
}

export async function marcarRevisado(id: string) {
  if (!ID.test(id)) return { ok: false as const, error: "Aviso no válido." };
  return pedir<{ cerrado: boolean }>("POST", `/${id}/revisado`, {});
}

export async function enterado(id: string) {
  if (!ID.test(id)) return { ok: false as const, error: "Aviso no válido." };
  return pedir<{ cerrado: boolean }>("POST", `/${id}/enterado`, {});
}

export async function leerClinico(caso: string) {
  if (!ID.test(caso)) return { ok: false as const, error: "Caso no válido." };
  return pedir<DatosClinicos>("GET", `/clinico/${caso}`);
}

/** Autoguardado: cada toque o lo escrito se guarda al momento; Strapi decide qué se acepta. */
export async function guardarClinico(caso: string, cambio: CambioClinico) {
  if (!ID.test(caso)) return { ok: false as const, error: "Caso no válido." };
  return pedir<DatosClinicos>("POST", `/clinico/${caso}`, cambio);
}
