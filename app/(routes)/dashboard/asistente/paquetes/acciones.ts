"use server";

/**
 * Paquetes de cirugía (26-dic-2026): llamadas a `/api/paquetes-cirugia/*` con la sesión del médico.
 * Quién ve qué lo decide Strapi (los paquetes completos solo el cirujano; honorarios y costos nunca
 * salen a la página). Nunca lanzan: devuelven `{ ok, data | error }`.
 */

import { getAuthToken } from "@/app/data/services/get-token";
import type { EstadoRequisito, Ficha, Indicaciones, MargenMinimo, Opcion, Perfil, Porcentajes, PorcentajesConFuente, RespuestaSolicitud, TipoAjuste, UltimaSolicitud, VistaCaso } from "./tipos";
import type { Hoja } from "./leer-hoja";

type Resultado<T> = { ok: true; data: T; extra?: Record<string, unknown> } | { ok: false; error: string };
const ID = /^[a-z0-9]{20,32}$/;
const CLAVE = /^[a-z0-9_]{2,60}$/;

async function pedir<T>(metodo: "GET" | "POST" | "PUT", ruta: string, cuerpo?: unknown): Promise<Resultado<T>> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Tu sesión terminó. Vuelve a entrar." };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/paquetes-cirugia${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(cuerpo !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: cuerpo !== undefined ? JSON.stringify({ data: cuerpo }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: json?.error?.message ?? (res.status === 403 ? "No tienes acceso a esto." : `No se pudo (${res.status}).`) };
    const { data, ...extra } = json ?? {};
    return { ok: true, data: data as T, extra };
  } catch {
    return { ok: false, error: "Sin conexión con el servidor. Intenta de nuevo." };
  }
}

const mal = (t: string) => ({ ok: false as const, error: t });

export async function miPerfil() {
  return pedir<{ perfil: Perfil | null; especialidad: string | null; corregido: boolean; equipo: boolean; direccion?: boolean; direccionMedica?: boolean }>("GET", "/mi-perfil");
}
export async function opciones() {
  return pedir<Opcion[]>("GET", "/opciones");
}
export async function misPaquetes() {
  return pedir<Ficha[]>("GET", "");
}
export async function verPaquete(id: string) {
  return ID.test(id) ? pedir<Ficha>("GET", `/${id}`) : mal("Paquete no válido.");
}
export async function verPlantilla(servicio: string) {
  return CLAVE.test(servicio.replace(/-/g, "_")) || ID.test(servicio) ? pedir<Ficha>("GET", `/plantillas/${encodeURIComponent(servicio)}`) : mal("Cirugía no válida.");
}
export async function crearPaquete(datos: { cirugia: string; precio?: string | null; nombre?: string }) {
  return pedir<Ficha>("POST", "", datos);
}
export async function guardarPaquete(id: string, datos: Record<string, unknown>) {
  return ID.test(id) ? pedir<Ficha>("PUT", `/${id}`, datos) : mal("Paquete no válido.");
}
export async function enviarPaquete(id: string) {
  return ID.test(id) ? pedir<{ estado: string; tarea: string | null }>("POST", `/${id}/enviar`) : mal("Paquete no válido.");
}

export async function ultimaSolicitud() {
  return pedir<UltimaSolicitud | null>("GET", "/ultima-solicitud");
}

/** «Enviar a Lymbika»: con o sin paquete y con o sin precio. `opKey` igual en cada reintento. */
export async function enviarCirugia(datos: {
  opKey: string;
  texto: string;
  hoja: Hoja;
  paquete: string | null;
  paciente: { caso: string } | { nombre: string; telefono: string; consentimiento: boolean; otroPaciente?: boolean };
}) {
  return pedir<RespuestaSolicitud>("POST", "/solicitud", datos);
}

/**
 * «Guardar como mi paquete»: un borrador con lo de la cirugía, sin nada del paciente (ni lado, notas,
 * fecha o texto dictado). Él lo revisa y lo manda a aprobar desde sus paquetes.
 */
export async function guardarComoPaquete(cirugia: string, nombre: string, hoja: Hoja, nombrePaciente: string) {
  const ajeno = nombrePaciente.toLowerCase().split(/\s+/).filter((p) => p.length >= 3);
  const limpio = (xs: string[]) => xs.filter((x) => x !== "Sin implantes" && !ajeno.some((p) => x.toLowerCase().split(/[^\p{L}]+/u).includes(p)));
  const [titulo] = limpio([nombre.trim().slice(0, 160)]);
  if (!titulo) return mal("Ponle un nombre sin datos del paciente.");
  const f = await crearPaquete({ cirugia, nombre: titulo });
  if (!f.ok) return f;
  const yaPide = f.data.requisitos.map((r) => r.nombre.toLowerCase());
  const h = hoja.hospital;
  return guardarPaquete(f.data.documentId, {
    ...(h.modo === "elegido" ? { hospitales: h.opciones.map((o) => ({ nombre: o.nombre, hospital: o.documentId })) } : {}),
    equipoInsumos: limpio([...hoja.equipo, ...hoja.implantes]),
    equipoQuirurgico: limpio(hoja.equipoQuirurgico).map((rol) => ({ rol, nombre: null })),
    requisitos: { agregar: limpio(hoja.estudios).filter((e) => !yaPide.some((y) => y.includes(e.toLowerCase()))).map((e) => ({ nombre: e, edadMin: null })), quitar: [] },
    nuevo: {
      nombre: titulo,
      incluye: [hoja.horasQuirofano ? `${hoja.horasQuirofano} horas de quirófano` : "", hoja.diasHospital ? `${hoja.diasHospital} días de hospital` : ""].filter(Boolean),
      noIncluye: [],
    },
  });
}

// ── Equipo y dirección ───────────────────────────────────────────────────────────────────

/** `motivoPerdida`: segunda confirmación cuando algún hospital pierde dinero (queda en la bitácora). */
export async function aprobarHospitales(id: string, hospitales: string[], motivoPerdida?: string) {
  return ID.test(id)
    ? pedir<{ estado: string; publicados: Array<{ hospital: string; serviceRate: string; precio: number }> }>("POST", `/${id}/aprobar`, { hospitales, ...(motivoPerdida ? { confirmarPerdida: true, motivoPerdida } : {}) })
    : mal("Paquete no válido.");
}
export async function pedirCambios(id: string, motivo: string) {
  return ID.test(id) ? pedir<{ estado: string }>("POST", `/${id}/cambios`, { motivo }) : mal("Paquete no válido.");
}
export async function cambiarPrecioPublicado(id: string, hospital: string, precio: number, motivoPerdida?: string) {
  return ID.test(id)
    ? pedir<{ hospital: string; de: number | null; a: number; version: number; perdida: number | null; rentabilidad: string; costosCompletos: boolean }>("POST", `/${id}/precio`, { hospital, precio, confirmar: true, ...(motivoPerdida ? { confirmarPerdida: true, motivoPerdida } : {}) })
    : mal("Paquete no válido.");
}
/** Condiciones de la cirugía (solo dirección): % del equipo («referencia» = 30/20/10) y margen mínimo. */
export async function guardarPorcentajes(
  servicio: string,
  datos: Partial<Record<keyof Porcentajes, number | null | "referencia">> & { margenMinimoPesos?: number | null; margenMinimoPorcentaje?: number | null },
) {
  return /^[a-z0-9-]{2,80}$/.test(servicio) ? pedir<PorcentajesConFuente & { margenMinimo: MargenMinimo }>("PUT", `/plantillas/${servicio}/porcentajes`, datos) : mal("Cirugía no válida.");
}

/** Quién captura y consulta costos además de dirección (solo dirección). */
export async function verPermisosCostos() {
  return pedir<Array<{ id: number; nombre: string; email: string; bloqueado: boolean }>>("GET", "/permisos");
}
export async function cambiarPermisoCostos(email: string, permitir: boolean) {
  const limpio = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) return mal("Correo no válido.");
  return pedir<{ id: number; nombre: string; email: string; verCostosPaquetes: boolean }>("PUT", "/permisos", { email: limpio, permitir });
}

// ── Caso ─────────────────────────────────────────────────────────────────────────────────

export async function verCaso(caso: string) {
  return ID.test(caso) ? pedir<VistaCaso>("GET", `/caso/${caso}`) : mal("Caso no válido.");
}
export async function guardarCaso(caso: string, datos: { fechaNacimiento?: string | null; paquete?: string | null; hospital?: string | null }) {
  return ID.test(caso) ? pedir<VistaCaso>("PUT", `/caso/${caso}`, datos) : mal("Caso no válido.");
}
export type FilaPrecio = { hospital: string; importe: number | null };
/** Cotiza de 1 a 4 hospitales. `importe` null = el precio autorizado; a mano lo autoriza dirección. */
export async function emitirCotizacion(caso: string, datos: { vigenteHasta: string; precios: FilaPrecio[]; motivo?: string; incluye?: string[] }) {
  return ID.test(caso) ? pedir<VistaCaso>("POST", `/caso/${caso}/cotizacion`, datos) : mal("Caso no válido.");
}
export async function elegirOpcion(caso: string, hospital: string) {
  return ID.test(caso) ? pedir<VistaCaso>("POST", `/caso/${caso}/cotizacion/elegir`, { hospital }) : mal("Caso no válido.");
}
/** Algo solo para este paciente (no cambia la plantilla ni el paquete). */
export async function ajustarCaso(caso: string, datos: { tipo: TipoAjuste; nombre?: string; quitar?: string }) {
  return ID.test(caso) ? pedir<VistaCaso>("POST", `/caso/${caso}/ajuste`, datos) : mal("Caso no válido.");
}
export async function cambiarRequisito(caso: string, clave: string, datos: { estado?: EstadoRequisito; motivo?: string; pedir?: boolean; fecha?: string | null }) {
  return ID.test(caso) && CLAVE.test(clave) ? pedir<VistaCaso>("PUT", `/caso/${caso}/requisito/${clave}`, datos) : mal("Requisito no válido.");
}
export async function conseguir(caso: string, clave: string) {
  return ID.test(caso) && CLAVE.test(clave) ? pedir<VistaCaso>("POST", `/caso/${caso}/requisito/${clave}/conseguir`) : mal("Requisito no válido.");
}
export async function marcarListo(caso: string, confirmar: boolean) {
  return ID.test(caso) ? pedir<VistaCaso>("POST", `/caso/${caso}/listo`, { confirmar }) : mal("Caso no válido.");
}
export async function guardarIndicaciones(caso: string, datos: { datos?: Indicaciones; firmar?: boolean }) {
  return ID.test(caso) ? pedir<{ estado: string; avisos: Array<{ tipo: string; texto: string }>; firmadoEn: string | null; datos: Indicaciones; listaMedicamentosRevisada?: boolean }>("PUT", `/caso/${caso}/documento/indicaciones_medicas`, datos) : mal("Caso no válido.");
}
