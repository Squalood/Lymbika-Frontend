import { getAuthToken } from "./get-token";
import type { Bandeja, CasoTrabajo, MiTrabajo, MiembroBandeja, MovimientoCaso, PanelHoy, PendienteBandeja } from "@/types/agente";

/**
 * Panel "Hoy" del asistente: tareas vencidas y de hoy, traspasos por aceptar,
 * último brief y preguntas de seguimiento sin responder (Strapi:
 * GET /api/operacion/hoy con la sesión del usuario). Lo confidencial ya llega
 * filtrado por Strapi según el perfil. Nunca lanza: si falla, null y el panel
 * muestra un aviso en vez de tumbar la página.
 */
export async function cargarPanelHoy(): Promise<PanelHoy | null> {
  const token = await getAuthToken();
  if (!token) return null;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/operacion/hoy`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error("[operacion] /operacion/hoy respondió", res.status);
      return null;
    }
    const json = await res.json();
    return (json?.data ?? null) as PanelHoy | null;
  } catch (e) {
    console.error("[operacion] /operacion/hoy falló", e);
    return null;
  }
}

// ── Bandeja del asistente ───────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON de Strapi; cada llamada lo tipa al leerlo
async function getConSesion(ruta: string): Promise<{ status: number; json: any }> {
  const token = await getAuthToken();
  if (!token) return { status: 401, json: null };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}${ruta}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch (e) {
    console.error("[bandeja]", ruta, e);
    return { status: 0, json: null };
  }
}

/**
 * Pendientes abiertos (con el detalle del caso para reconocerlo sin el folio),
 * lo resuelto hoy (para comprobar quién quedó a cargo después de recargar) y
 * quién puede recibir trabajo: el mismo equipo que valida Strapi al asignar
 * (`/cases/equipo/miembros`). El alcance lo aplica Strapi. Nunca lanza.
 */
export async function cargarBandeja(): Promise<Bandeja | null> {
  const [abiertas, resueltas, miembros, jornadas] = await Promise.all([
    getConSesion("/api/tareas?estado=abiertas&detalle=caso&pageSize=200"),
    getConSesion("/api/tareas?estado=hecha&completadasHoy=true&detalle=caso&pageSize=50"),
    getConSesion("/api/cases/equipo/miembros"),
    getConSesion("/api/operacion/equipo"),
  ]);
  if (abiertas.status !== 200) return null;
  const validos = (miembros.status === 200 ? miembros.json?.data ?? [] : []) as MiembroBandeja[];
  // Quien tiene jornada capturada (con áreas y si está en horario) y además
  // puede recibir trabajo según Strapi; si nadie la tiene, todo el equipo.
  const conJornada = ((jornadas.status === 200 ? jornadas.json?.data ?? [] : []) as Array<MiembroBandeja & { horario?: string | null; disponibleAhora?: boolean | null }>)
    .filter((m) => validos.some((v) => v.documentId === m.documentId))
    .map((m) => ({ documentId: m.documentId, nombre: m.nombre, areas: m.areas ?? [], horario: m.horario ?? null, disponible: m.disponibleAhora ?? null }));
  return {
    abiertas: (abiertas.json?.data ?? []) as PendienteBandeja[],
    resueltasHoy: resueltas.status === 200 ? ((resueltas.json?.data ?? []) as PendienteBandeja[]) : [],
    equipo: conJornada.length ? conJornada : validos,
  };
}

/** Últimos movimientos de la bitácora de un caso (lo confidencial ya llega oculto). */
export async function cargarHistorial(casoDocumentId: string): Promise<MovimientoCaso[] | null> {
  const r = await getConSesion(`/api/actividades?caso=${encodeURIComponent(casoDocumentId)}&pageSize=12`);
  if (r.status !== 200) return null;
  return ((r.json?.data ?? []) as Array<{ tipo?: string; texto?: string; fecha?: string }>)
    .filter((a) => a.texto && a.fecha)
    .map((a) => ({ tipo: String(a.tipo), texto: String(a.texto).slice(0, 400), fecha: String(a.fecha) }));
}

// ── «Mi trabajo» ────────────────────────────────────────────────────────────

/** Pendientes de quien entra, «Nuevos de especialistas», escalados o «Mis casos» del médico. Nunca lanza. */
export async function cargarMiTrabajo(): Promise<MiTrabajo | null> {
  const r = await getConSesion("/api/operacion/mi-trabajo");
  return r.status === 200 ? ((r.json?.data ?? null) as MiTrabajo | null) : null;
}

/** El caso abierto en el área de trabajo (Strapi aplica el alcance). */
export async function cargarCasoTrabajo(documentId: string): Promise<CasoTrabajo | null> {
  if (!/^[a-z0-9]{20,32}$/.test(documentId)) return null;
  const r = await getConSesion(`/api/operacion/trabajo/caso/${documentId}`);
  return r.status === 200 ? ((r.json?.data ?? null) as CasoTrabajo | null) : null;
}
