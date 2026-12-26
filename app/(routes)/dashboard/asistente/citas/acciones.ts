"use server";

/**
 * Citas del agendador con la sesión de quien entra. Strapi decide qué citas ve (el equipo, todas;
 * el médico y quien le asiste, las suyas) y qué puede hacer con cada una. Nunca lanzan.
 */

import { getAuthToken } from "@/app/data/services/get-token";
import type { AccionCita, CitaPanel, MetaCitas, VistaCitas } from "./tipos";

const ID = /^[a-z0-9]{20,32}$/;

async function pedir(ruta: string, cuerpo?: unknown) {
  const token = await getAuthToken();
  if (!token) return { ok: false as const, json: null, error: "Tu sesión terminó. Vuelve a entrar." };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/citas/panel${ruta}`, {
      method: cuerpo ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo ? JSON.stringify({ data: cuerpo }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json) return { ok: true as const, json };
    return { ok: false as const, json, error: (json?.error?.message as string) || `No se pudo (${res.status}).` };
  } catch {
    return { ok: false as const, json: null, error: "Sin conexión con el servidor. Intenta de nuevo." };
  }
}

export async function listarCitas(p: { vista: VistaCitas; doctor?: string; page?: number }) {
  const q = new URLSearchParams({ vista: p.vista, page: String(p.page ?? 1), ...(p.doctor ? { doctor: p.doctor } : {}) });
  const r = await pedir(`?${q}`);
  return r.ok ? { ok: true as const, citas: r.json.data as CitaPanel[], meta: r.json.meta as MetaCitas } : { ok: false as const, error: r.error };
}

/** Si alguien se adelantó, `cita` trae cómo quedó para corregir la pantalla. */
export async function cambiarEstadoCita(id: string, accion: AccionCita, motivo?: string) {
  if (!ID.test(id)) return { ok: false as const, error: "Cita no válida.", cita: null };
  const r = await pedir(`/${id}/estado`, { accion, motivo });
  return r.ok ? { ok: true as const, cita: r.json.data as CitaPanel } : { ok: false as const, error: r.error, cita: (r.json?.data ?? null) as CitaPanel | null };
}
