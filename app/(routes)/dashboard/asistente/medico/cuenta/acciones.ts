"use server";

/** Cuenta personal del médico: `/api/cuenta-medico` con su sesión. Nunca lanzan. */
import { getAuthToken } from "@/app/data/services/get-token";
import type { Cuenta, Lugar, NuevoMovimiento } from "./tipos";

/** `definitivo`: Strapi lo rechazó y reintentar no sirve; si no, fue la red o el servidor. */
type Resultado<T> = { ok: true; data: T } | { ok: false; error: string; definitivo: boolean };

async function pedir<T>(metodo: "GET" | "POST" | "PUT", ruta: string, data?: unknown): Promise<Resultado<T>> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar.", definitivo: false };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cuenta-medico${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(data ? { "Content-Type": "application/json" } : {}) },
      body: data ? JSON.stringify({ data }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error?.message ?? `No se pudo (${res.status}).`, definitivo: [400, 404, 409].includes(res.status) };
    return { ok: true, data: json.data as T };
  } catch {
    return { ok: false, error: "Sin conexión con el servidor.", definitivo: false };
  }
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export async function miCuenta(desde?: string, hasta?: string) {
  const q = new URLSearchParams();
  if (desde && FECHA.test(desde)) q.set("desde", desde);
  if (hasta && FECHA.test(hasta)) q.set("hasta", hasta);
  return pedir<Cuenta>("GET", q.size ? `?${q}` : "");
}
export async function contar(m: NuevoMovimiento) {
  return pedir<{ opKey: string }>("POST", "/movimientos", m);
}
export async function anular(opKey: string) {
  return pedir<{ opKey: string }>("POST", "/movimientos/anular", { opKey });
}
export async function guardarLugar(clave: string, datos: Record<string, unknown>) {
  return pedir<{ lugares: Lugar[] }>("PUT", `/lugares/${encodeURIComponent(clave)}`, datos);
}
