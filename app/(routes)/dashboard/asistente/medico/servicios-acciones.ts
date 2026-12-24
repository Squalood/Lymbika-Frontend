"use server";

import { revalidatePath } from "next/cache";
import { getAuthToken } from "@/app/data/services/get-token";

/**
 * Servicios, horario y tarifas del médico (23-dic-2026). `GET/PUT /consultas/doctor/clinica`:
 * lo de su perfil y la duración de cada servicio se publican al guardar; los precios llegan a
 * coordinación como solicitud (el backend decide, aquí solo se muestra).
 */

export type PerfilClinica = {
  about: string | null;
  languagesSpoken: string | null;
  dayAvailable: string | null;
  startAvailability: string | null;
  closedAvailability: string | null;
  facebook: string | null;
  instagram: string | null;
  web: string | null;
  tiktok: string | null;
};
export type TarifaClinica = { documentId: string; nombre: string; precio: number | null; duracion: number | null; lugar: string | null };
export type SolicitudPrecio = { documentId: string; lineas: string[]; fecha: string };
export type Clinica = {
  nombre: string | null;
  slug: string | null;
  precioConsulta: number | null;
  perfil: PerfilClinica;
  tarifas: TarifaClinica[];
  solicitudes: SolicitudPrecio[];
  puedeEditar: boolean;
};
export type CambiosClinica = {
  perfil?: Partial<PerfilClinica>;
  precioConsulta?: number;
  tarifas?: { documentId: string; precio?: number; duracion?: number | null }[];
  nota?: string;
};

type Res<T> = { ok: true; data: T } | { ok: false; error: string };
type Respuesta = { data?: unknown; meta?: { guardado?: number; preciosPedidos?: number }; error?: { message?: string } } | null;

async function llamar(metodo: "GET" | "PUT", cuerpo?: unknown) {
  const token = await getAuthToken();
  if (!token) return { ok: false, status: 401, json: { error: { message: "Tu sesión terminó. Vuelve a entrar." } } as Respuesta };
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/consultas/doctor/clinica`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify({ data: cuerpo }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    return { ok: r.ok, status: r.status, json: (await r.json().catch(() => null)) as Respuesta };
  } catch {
    return { ok: false, status: 0, json: { error: { message: "Sin conexión con el servidor. Intenta de nuevo." } } as Respuesta };
  }
}

export async function leerClinica(): Promise<Res<Clinica>> {
  const r = await llamar("GET");
  if (!r.ok) return { ok: false, error: r.json?.error?.message ?? "No pude leer tus servicios." };
  return { ok: true, data: r.json?.data as Clinica };
}

export async function guardarClinica(c: CambiosClinica): Promise<Res<{ clinica: Clinica; guardado: number; preciosPedidos: number }>> {
  const r = await llamar("PUT", c);
  if (!r.ok) return { ok: false, error: r.json?.error?.message ?? "No se pudo guardar." };
  revalidatePath("/dashboard/asistente/mi-practica", "layout");
  return { ok: true, data: { clinica: r.json?.data as Clinica, guardado: r.json?.meta?.guardado ?? 0, preciosPedidos: r.json?.meta?.preciosPedidos ?? 0 } };
}
