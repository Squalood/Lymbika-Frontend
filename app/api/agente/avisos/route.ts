import { NextResponse, type NextRequest } from "next/server";
import { getAuthToken } from "@/app/data/services/get-token";
import type { AvisoNuevo, Avisos } from "@/types/agente";

/**
 * Avisos del equipo para el contador del menú y las notificaciones del
 * navegador (Strapi: GET /operacion/avisos). Lo consulta `SondeoAvisos` cada
 * 2 min, en todas las páginas, mientras haya sesión.
 *
 * Route Handler y no Server Action: los Server Actions de una pestaña van en
 * fila, y el sondeo no debe esperar a que termine el chat del asistente. El JWT
 * sale de la cookie httpOnly aquí, en el servidor; el navegador nunca lo ve.
 *
 * 204 = no hay nada que avisar a esta sesión (sin sesión, o un cliente de la
 * tienda sin permisos de equipo): el navegador deja de preguntar.
 */
export const dynamic = "force-dynamic";

const SIN_CACHE = { "Cache-Control": "no-store" };
const TIPOS = new Set(["alerta", "escalamiento", "tarea"]);

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);

/** Solo lo que el navegador necesita, recortado; cualquier campo extra de Strapi se descarta. */
function nuevo(v: unknown): AvisoNuevo | null {
  if (!v || typeof v !== "object") return null;
  const a = v as Record<string, unknown>;
  const id = texto(a.id, 64);
  const tipo = texto(a.tipo, 20);
  const en = texto(a.en, 40);
  if (!id || !tipo || !TIPOS.has(tipo) || !en) return null;
  return {
    id,
    tipo: tipo as AvisoNuevo["tipo"],
    titulo: texto(a.titulo, 300) ?? "",
    folio: texto(a.folio, 40),
    caso: texto(a.caso, 64),
    urgente: a.urgente === true,
    en,
  };
}

function avisos(v: unknown): Avisos | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  if (typeof d.ahora !== "string" || Number.isNaN(Date.parse(d.ahora))) return null;
  const numero = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  return {
    ahora: d.ahora,
    enJornada: d.enJornada === true,
    pendientes: numero(d.pendientes),
    preguntas: numero(d.preguntas),
    nuevos: Array.isArray(d.nuevos) ? d.nuevos.map(nuevo).filter((x): x is AvisoNuevo => x !== null).slice(0, 30) : [],
  };
}

export async function GET(req: NextRequest) {
  try {
    const token = await getAuthToken();
    if (!token) return new NextResponse(null, { status: 204, headers: SIN_CACHE });

    const url = new URL("/api/operacion/avisos", process.env.NEXT_PUBLIC_BACKEND_URL);
    const desde = req.nextUrl.searchParams.get("desde");
    if (desde && desde.length <= 40 && !Number.isNaN(Date.parse(desde))) url.searchParams.set("desde", new Date(desde).toISOString());

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401 || res.status === 403) return new NextResponse(null, { status: 204, headers: SIN_CACHE });
    if (!res.ok) {
      console.error("[avisos] /operacion/avisos respondió", res.status);
      return NextResponse.json({ error: "No se pudieron consultar los avisos." }, { status: 502, headers: SIN_CACHE });
    }
    const data = avisos((await res.json().catch(() => null))?.data);
    if (!data) {
      console.error("[avisos] /operacion/avisos devolvió un formato inesperado");
      return NextResponse.json({ error: "Respuesta inesperada." }, { status: 502, headers: SIN_CACHE });
    }
    return NextResponse.json(data, { headers: SIN_CACHE });
  } catch (e) {
    console.error("[avisos] falló la consulta", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "No se pudieron consultar los avisos." }, { status: 502, headers: SIN_CACHE });
  }
}
