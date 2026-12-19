"use server";

/**
 * Conteo de las páginas de las unidades (`GET /api/conteos/resumen`) con la sesión del equipo.
 * Quién entra lo decide Strapi (el equipo, no los doctores). Nunca lanza.
 */

import { getAuthToken } from "@/app/data/services/get-token";
import type { ResumenConteos } from "./tipos";

export async function resumenConteos(dias: number): Promise<{ ok: true; data: ResumenConteos } | { ok: false; error: string }> {
  if (![7, 30, 90].includes(dias)) return { ok: false, error: "Rango no válido." };
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" });
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (dias - 1));
  const desde = d.toISOString().slice(0, 10);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/conteos/resumen?desde=${desde}&hasta=${hoy}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error?.message ?? (res.status === 403 ? "Los conteos de las páginas son del equipo de Lymbika." : `No se pudo (${res.status}).`) };
    return { ok: true, data: json.data as ResumenConteos };
  } catch {
    return { ok: false, error: "Sin conexión con el servidor. Intenta de nuevo." };
  }
}
