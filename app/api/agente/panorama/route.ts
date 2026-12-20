import { NextResponse } from "next/server";
import { getAuthToken } from "@/app/data/services/get-token";

/**
 * «¿Cómo vamos?» al instante (dic-2026, «tarda algo»): las cifras del panorama
 * (Strapi: GET /operacion/panorama, sin IA) se pintan en cuanto llegan, y el
 * asistente solo agrega su consejo después.
 *
 * Route Handler y no Server Action: los Server Actions de una pestaña van en
 * fila detrás del chat, y esto no debe esperar al modelo. Strapi decide quién
 * lo ve (dirección, dirección médica o supervisión; supervisión sin montos).
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const token = await getAuthToken();
  if (!token) return new NextResponse(null, { status: 204 });
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/operacion/panorama`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return new NextResponse(null, { status: 204 });
    const json = await res.json().catch(() => null);
    return NextResponse.json({ data: json?.data ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
