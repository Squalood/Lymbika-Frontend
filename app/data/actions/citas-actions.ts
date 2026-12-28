"use server";

import { getAuthToken } from "@/app/data/services/get-token";

const FORMATO_TOKEN = /^[A-Za-z0-9_-]{32}$/;

/** Guarda en la cuenta con sesión una cita apartada; la autoriza tener su token. Nunca lanza. */
export async function vincularCita(token: string): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  const jwt = await getAuthToken();
  if (!jwt) return { ok: false, mensaje: "Tu sesión terminó. Vuelve a entrar para guardar la cita." };
  if (!FORMATO_TOKEN.test(token)) return { ok: false, mensaje: "Cita no válida." };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/citas/pase/${token}/vincular`, {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true };
    const json = await res.json().catch(() => null);
    return { ok: false, mensaje: json?.error?.message ?? "No pudimos guardar la cita en tu cuenta. Intenta de nuevo." };
  } catch {
    return { ok: false, mensaje: "No pudimos guardar la cita en tu cuenta. Intenta de nuevo." };
  }
}
