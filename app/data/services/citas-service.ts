import type { PaseCita } from "@/lib/citas";
import { getAuthToken } from "./get-token";

export type MiCita = PaseCita & { token: string };

/** Citas de la cuenta con sesión, la más reciente primero. Nunca lanza. */
export async function misCitas(): Promise<{ estado: "ok"; citas: MiCita[] } | { estado: "sin-sesion" | "error" }> {
  const jwt = await getAuthToken();
  if (!jwt) return { estado: "sin-sesion" };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/citas/mias`, {
      headers: { Authorization: `Bearer ${jwt}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401) return { estado: "sin-sesion" };
    if (!res.ok) throw new Error(`Strapi respondió ${res.status}`);
    return { estado: "ok", citas: (await res.json()).data as MiCita[] };
  } catch (e) {
    console.error("[mis citas]", e);
    return { estado: "error" };
  }
}
