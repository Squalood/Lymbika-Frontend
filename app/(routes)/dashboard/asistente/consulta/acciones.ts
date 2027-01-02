"use server";

/**
 * Llamadas del consultorio a Strapi (`/api/consultas/*`) con la sesión del
 * doctor. Quién ve qué lo decide Strapi (su doctor o dirección médica).
 * Nunca lanzan: devuelven `{ ok, data | error }` para que la pantalla avise.
 */

import { getAuthToken } from "@/app/data/services/get-token";
import type { SituacionCaso } from "../medico/resuelve-lymbika";
import type { Consulta, ResumenPractica, DatosConsultorio, DiaDoctor, PorCita, Dictado, PlanAgente, Practica, PrimeraVezCuenta, ProductoReceta, ResumenConsulta, ConflictoAlergia, LineaReceta } from "./tipos";

import type { HojaLeida } from "../paquetes/leer-hoja";

type Resultado<T> = { ok: true; data: T; extra?: Record<string, unknown> } | { ok: false; error: string };

const ID = /^[a-z0-9]{20,32}$/;

async function pedir<T>(metodo: "GET" | "POST" | "PUT", ruta: string, cuerpo?: unknown): Promise<Resultado<T>> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo ? JSON.stringify({ data: cuerpo }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(metodo === "POST" && (ruta.endsWith("/dictado") || ruta.endsWith("/agente")) ? 45_000 : 20_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error?.message ?? (res.status === 403 ? "Solo médicos o dirección médica." : `No se pudo (${res.status}).`) };
    const { data, ...extra } = json ?? {};
    return { ok: true, data: data as T, extra };
  } catch {
    return { ok: false, error: "Sin conexión con el servidor. Intenta de nuevo." };
  }
}

export async function listarConsultas(q?: string) {
  return pedir<ResumenConsulta[]>("GET", `/consultas${q ? `?q=${encodeURIComponent(q)}` : ""}`);
}

export async function verConsulta(id: string) {
  if (!ID.test(id)) return { ok: false as const, error: "Consulta no válida." };
  return pedir<Consulta>("GET", `/consultas/${id}`);
}

/** Inicio del médico en una sola lectura (`GET /consultas/doctor/inicio`): cada parte trae su propio ok/error. */
export type ParteInicio<T> = { ok: true; data: T } | { ok: false; status?: number; error: string };
export async function leerInicio(partes: "hoy" | "resto") {
  return pedir<Record<string, ParteInicio<unknown>>>("GET", `/consultas/doctor/inicio?partes=${partes}`);
}

export async function datosConsultorio() {
  return pedir<DatosConsultorio>("GET", "/consultas/doctor/membrete");
}

/** Cifras de «Tu clínica virtual»: este mes contra el anterior y consultas por semana. */
/** «Lo que Lymbika resuelve por ti»: casos del médico con encargos, cotización, cita y cirugía. */
export async function casosDelMedico() {
  return pedir<SituacionCaso[]>("GET", "/consultas/doctor/casos");
}

export type QueAtrasado = "atendido" | "operado" | "mover" | "deshacer";
/** Resuelve pacientes atrasados del médico; Strapi decide qué se cierra y responde por paciente. */
export async function resolverAtrasados(casos: string[], que: QueAtrasado, fecha: string | null, opKey: string) {
  const ids = casos.filter((c) => ID.test(c)).slice(0, 40);
  return pedir<{ resultados: Array<{ caso: string; ok: boolean; error?: string }>; listos: number }>("POST", "/consultas/doctor/atrasados", { casos: ids, que, opKey, ...(fecha ? { fecha } : {}) });
}

/** Primera vez del médico: si la saltó y su paciente de EJEMPLO (se guarda en su cuenta, no en el navegador). */
export async function leerPrimeraVez() {
  return pedir<PrimeraVezCuenta>("GET", "/consultas/doctor/primera-vez");
}

export async function guardarPrimeraVez(saltada: boolean) {
  return pedir<{ saltada: boolean; saltadaEn: string | null }>("PUT", "/consultas/doctor/primera-vez", { saltada });
}

/** Abre (o crea, una por cuenta) la consulta de EJEMPLO. */
export async function abrirEjemplo() {
  return pedir<Consulta>("POST", "/consultas", { esEjemplo: true });
}

export async function resumenPractica() {
  return pedir<ResumenPractica>("GET", "/consultas/doctor/resumen");
}

export async function crearConsulta(datos: Partial<Consulta> & { lugar?: string; pantalla?: string }) {
  return pedir<Consulta>("POST", "/consultas", datos);
}

/** La consulta del caso, si aún no tiene (asistente quirúrgico): se liga al caso visible del médico. */
export async function crearConsultaDelCaso(caso: string, pacienteNombre: string) {
  if (!ID.test(caso)) return { ok: false as const, error: "Caso no válido." };
  return pedir<Consulta>("POST", "/consultas", { caso, pacienteNombre });
}

export async function guardarConsulta(id: string, datos: Record<string, unknown>) {
  if (!ID.test(id)) return { ok: false as const, error: "Consulta no válida." };
  return pedir<Consulta>("PUT", `/consultas/${id}`, datos);
}

export async function enviarAFarmacia(id: string, farmacia: string, cancelar = false) {
  return pedir<Consulta>("POST", `/consultas/${id}/pedido`, cancelar ? { cancelar: true } : { farmacia });
}

export async function programarSeguimiento(id: string, fecha: string, mensaje: string) {
  return pedir<Consulta>("POST", `/consultas/${id}/seguimiento`, { fecha, mensaje });
}

export async function referirPaciente(id: string, especialidad: string, motivo: string, urgente: boolean) {
  return pedir<Consulta>("POST", `/consultas/${id}/referir`, { especialidad, motivo, urgente });
}

/** «Coordinar con Lymbika»: tareas reales del equipo, ligadas al caso del paciente (lo crea si falta). */
export async function coordinarConsulta(
  id: string,
  datos: { opKey: string; necesidades: Array<{ tipo: string; detalle: string }>; nota: string; pacienteNombre?: string; pacienteTelefono?: string; consentimiento?: boolean },
) {
  if (!ID.test(id)) return { ok: false as const, error: "Consulta no válida." };
  if (!datos.necesidades.length || datos.necesidades.length > 6) return { ok: false as const, error: "Elige de 1 a 6 cosas." };
  return pedir<{ caso: string; folio: string | null; creado: boolean; pendientes: number }>("POST", `/consultas/${id}/coordinar`, datos);
}

/** Paciente nuevo desde Inicio: el médico pide al equipo sin abrir consulta (crea o reusa su caso). */
export async function coordinarSinConsulta(datos: { opKey: string; necesidades: Array<{ tipo: string; detalle: string }>; nota: string; pacienteNombre: string; pacienteTelefono: string; consentimiento: boolean }) {
  if (!datos.necesidades.length || datos.necesidades.length > 6) return { ok: false as const, error: "Elige de 1 a 6 cosas." };
  return pedir<{ caso: string; folio: string | null; creado: boolean; pendientes: number }>("POST", "/consultas/doctor/coordinar", datos);
}

export async function dictarConsulta(texto: string) {
  return pedir<Dictado>("POST", "/consultas/doctor/dictado", { texto });
}

/** «Cuéntame la cirugía»: el mismo dictado, otra hoja. `ocultar`: nombres que no deben llegar al modelo. */
export async function dictarCirugia(texto: string, ocultar: string[]) {
  return pedir<{ hoja: HojaLeida }>("POST", "/consultas/doctor/dictado", { tipo: "cirugia", texto, ocultar });
}

/** Compara la receta con las alergias por sustancia (sal, composición y principios activos del catálogo). */
export async function revisarAlergias(alergias: string | null, lineas: LineaReceta[]) {
  return pedir<ConflictoAlergia[]>("POST", "/consultas/doctor/alergias", { alergias, lineas: lineas.map((l) => ({ producto: l.producto, nombre: l.nombre, alergia: l.alergia ?? null })) });
}

export async function buscarProductos(q: string, farmacia: string | null) {
  const params = new URLSearchParams({ q });
  if (farmacia) params.set("farmacia", farmacia);
  return pedir<ProductoReceta[]>("GET", `/consultas/doctor/productos?${params}`);
}

/** El agente de la consulta: ordena lo que el doctor escribió revuelto. No guarda nada. */
export async function preguntarAgente(id: string, mensaje: string, farmacia: string | null) {
  if (!ID.test(id)) return { ok: false as const, error: "Consulta no válida." };
  return pedir<PlanAgente>("POST", `/consultas/${id}/agente`, { mensaje, farmacia });
}

// ── Modo práctica (dic-2026) ─────────────────────────────────────────────────
// El doctor abre su práctica (ya está, por videollamada o en camino), avisa que llegó y la
// cierra; el equipo ve el registro en /dashboard/asistente/practicas.

export async function miPractica() {
  return pedir<{ doctor?: { documentId: string; nombre: string; slug: string | null }; abierta: Practica | null; registro: Practica[]; dia?: DiaDoctor; porCita?: PorCita }>("GET", "/practicas/mia");
}

export async function abrirPractica(modalidad: "consultorio" | "videollamada", minutos: number | null) {
  if (minutos !== null && (!Number.isInteger(minutos) || minutos < 5 || minutos > 180)) return { ok: false as const, error: "Minutos no válidos." };
  return pedir<Practica>("POST", "/practicas/abrir", { modalidad, minutos });
}

export async function avisarLlegada() {
  return pedir<Practica>("POST", "/practicas/llegue", {});
}

export async function cerrarPractica() {
  return pedir<Practica>("POST", "/practicas/cerrar", {});
}

export async function practicasEquipo(desde?: string) {
  if (desde && !/^\d{4}-\d{2}-\d{2}$/.test(desde)) return { ok: false as const, error: "Fecha no válida." };
  return pedir<Practica[]>("GET", `/practicas/equipo${desde ? `?desde=${desde}` : ""}`);
}
