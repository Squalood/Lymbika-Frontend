"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuthToken } from "@/app/data/services/get-token";
import type { Membrete } from "../consulta/tipos";

/**
 * Lo que el médico cambia en «Mis datos» (23-dic-2026). Sus datos de receta se guardan en su usuario
 * (`PUT /consultas/doctor/membrete`, privado); nombre y contraseña van por las rutas de siempre de
 * Strapi (`/api/profile`, `/api/auth/change-password`). Nada de esto toca su perfil público.
 */
type Res = { ok: true } | { ok: false; error: string };
type Respuesta = { jwt?: unknown; error?: { message?: string } } | null;

async function llamar(metodo: "PUT" | "POST", ruta: string, cuerpo: unknown): Promise<{ ok: boolean; json: Respuesta; status: number }> {
  const token = await getAuthToken();
  if (!token) return { ok: false, json: { error: { message: "Tu sesión terminó. Vuelve a entrar." } }, status: 401 };
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    return { ok: r.ok, json: await r.json().catch(() => null), status: r.status };
  } catch {
    return { ok: false, json: { error: { message: "Sin conexión con el servidor. Intenta de nuevo." } }, status: 0 };
  }
}

const error = (j: Respuesta, porOmision: string) => j?.error?.message ?? porOmision;

export async function guardarMembrete(m: Membrete): Promise<Res> {
  const r = await llamar("PUT", "/consultas/doctor/membrete", { data: m });
  if (!r.ok) return { ok: false, error: error(r.json, "No se pudieron guardar tus datos.") };
  revalidatePath("/dashboard/asistente", "layout");
  return { ok: true };
}

export async function guardarNombre(nombre: string, apellido: string): Promise<Res> {
  const r = await llamar("PUT", "/profile", { firstName: nombre.trim().slice(0, 80), lastName: apellido.trim().slice(0, 80) });
  if (!r.ok) return { ok: false, error: error(r.json, "No se pudo guardar tu nombre.") };
  revalidatePath("/dashboard/asistente/mis-datos");
  return { ok: true };
}

const TRADUCCION: Record<string, string> = {
  "The provided current password is invalid": "Tu contraseña actual no es correcta.",
  "Your new password must be different than your current password": "La nueva contraseña debe ser distinta a la actual.",
  "Passwords do not match": "Las contraseñas no coinciden.",
};

export async function cambiarContrasena(actual: string, nueva: string, confirmar: string): Promise<Res> {
  if (nueva.length < 8) return { ok: false, error: "Usa al menos 8 caracteres." };
  if (nueva !== confirmar) return { ok: false, error: "Las contraseñas no coinciden." };
  const r = await llamar("POST", "/auth/change-password", { currentPassword: actual, password: nueva, passwordConfirmation: confirmar });
  if (!r.ok) {
    const m = error(r.json, "");
    return { ok: false, error: TRADUCCION[m] ?? (r.status === 400 ? "Revisa tu contraseña actual e intenta de nuevo." : m || "No se pudo cambiar la contraseña.") };
  }
  // Strapi entrega una sesión nueva: se guarda igual que al iniciar sesión (auth-actions.ts).
  if (typeof r.json?.jwt === "string") {
    (await cookies()).set("jwt", r.json.jwt, {
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" && process.env.HOST !== "localhost",
    });
  }
  return { ok: true };
}
