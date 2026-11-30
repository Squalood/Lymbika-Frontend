"use server";

import { revalidatePath } from "next/cache";
import { mutateData } from "@/app/data/services/mutate-data";
import {
  erroresPorCampo,
  schemaAgenda,
  schemaAltaPersona,
  schemaDocumentId,
  schemaEdicionPersona,
  schemaNuevaAgenda,
  schemaTriage,
  type FormAgenda,
  type FormPersona,
  type FormTriage,
} from "@/app/(routes)/dashboard/configuracion/esquemas";
import type { PersonaEquipo } from "@/types/configuracion";

/**
 * Acciones de /dashboard/configuracion (solo dirección; lo decide Strapi en
 * cada ruta, aquí no se confía en que la página ya lo filtró). Validan con
 * los mismos esquemas del formulario y mandan a Strapi solo las claves que
 * acepta cada ruta de `operacion/controllers/configuracion.ts`. Strapi deja
 * cada cambio en la bitácora con quién lo hizo.
 */

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; error: string; campos?: Record<string, string> };

const RUTA = "/dashboard/configuracion";

function invalido(error: import("zod").ZodError): Resultado<never> {
  const campos = erroresPorCampo(error);
  return { ok: false, error: Object.values(campos)[0] ?? "Revisa los campos.", campos };
}

/** Llama a Strapi y traduce el error a un mensaje para el toast (el de Strapi si lo hay). */
async function llamar(metodo: "POST" | "PUT", ruta: string, data: Record<string, unknown>, falla: string) {
  try {
    const r = await mutateData(metodo, `/api/operacion/configuracion${ruta}`, { data });
    if (r?.error) {
      if (r.error.status === 403) return { ok: false as const, error: "Solo dirección puede cambiar la configuración." };
      return { ok: false as const, error: r.error.message && r.error.message !== "Unknown error" ? r.error.message : falla };
    }
    revalidatePath(RUTA);
    return { ok: true as const, data: (r?.data ?? {}) as Record<string, unknown> };
  } catch (e) {
    console.error(`[configuracion] ${metodo} ${ruta} falló`, e);
    return { ok: false as const, error: `${falla} Intenta de nuevo.` };
  }
}

// ── Equipo ───────────────────────────────────────────────────────────────────

/** Alta: si el correo ya tiene usuario, se le asigna rol y perfil; si no, Strapi lo crea con contraseña temporal. */
export async function altaPersona(
  form: FormPersona
): Promise<Resultado<{ persona: PersonaEquipo | null; creado: boolean; contrasenaTemporal: string | null }>> {
  const v = schemaAltaPersona.safeParse(form);
  if (!v.success) return invalido(v.error);
  const { rol, ...perfil } = v.data;
  const r = await llamar("POST", "/equipo", { ...perfil, ...(rol ? { rol } : {}) }, "No se pudo dar de alta.");
  if (!r.ok) return r;
  return {
    ok: true,
    persona: (r.data.persona as PersonaEquipo) ?? null,
    creado: r.data.creado === true,
    contrasenaTemporal: typeof r.data.contrasenaTemporal === "string" ? r.data.contrasenaTemporal : null,
  };
}

export async function guardarPersona(documentId: string, form: FormPersona): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Persona inválida." };
  const v = schemaEdicionPersona.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", `/equipo/${documentId}`, v.data, "No se pudo guardar.");
  return r.ok ? { ok: true } : r;
}

/** Activar o desactivar (Strapi bloquea el usuario; no puede hacerlo uno consigo mismo). */
export async function cambiarActivo(documentId: string, activo: boolean): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Persona inválida." };
  if (typeof activo !== "boolean") return { ok: false, error: "Valor inválido." };
  const r = await llamar("PUT", `/equipo/${documentId}`, { activo }, activo ? "No se pudo activar." : "No se pudo desactivar.");
  return r.ok ? { ok: true } : r;
}

// ── Agenda de médicos ────────────────────────────────────────────────────────

export async function crearAgenda(form: FormAgenda): Promise<Resultado> {
  const v = schemaNuevaAgenda.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("POST", "/agendas", v.data, "No se pudo crear la agenda.");
  return r.ok ? { ok: true } : r;
}

export async function guardarAgenda(documentId: string, form: Omit<FormAgenda, "doctor">): Promise<Resultado> {
  if (!schemaDocumentId.safeParse(documentId).success) return { ok: false, error: "Agenda inválida." };
  const v = schemaAgenda.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", `/agendas/${documentId}`, v.data, "No se pudo guardar la agenda.");
  return r.ok ? { ok: true } : r;
}

// ── Triage y rutinas ─────────────────────────────────────────────────────────

export async function guardarTriage(form: FormTriage): Promise<Resultado> {
  const v = schemaTriage.safeParse(form);
  if (!v.success) return invalido(v.error);
  const r = await llamar("PUT", "/triage", v.data, "No se pudo guardar el triage.");
  return r.ok ? { ok: true } : r;
}

export async function guardarRutinas(correoRutinas: boolean): Promise<Resultado<{ correoApagadoEnServidor: boolean }>> {
  if (typeof correoRutinas !== "boolean") return { ok: false, error: "Valor inválido." };
  const r = await llamar("PUT", "/rutinas", { correoRutinas }, "No se pudo guardar.");
  if (!r.ok) return r;
  return { ok: true, correoApagadoEnServidor: r.data.correoApagadoEnServidor === true };
}
