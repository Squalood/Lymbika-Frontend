import { NextResponse } from "next/server";
import { llamarAgente } from "@/app/data/services/agente-service";

/**
 * Qué está haciendo el asistente ("Buscando casos…") mientras responde.
 *
 * Es un Route Handler y no un Server Action a propósito: Next ejecuta los
 * Server Actions de una pestaña uno detrás de otro, así que el sondeo esperaría
 * a que terminara el propio chat. El JWT sale de la cookie httpOnly en el
 * servidor; el servicio solo devuelve la etapa a quien hizo la petición.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ etapa: null }, { status: 400 });
  const r = await llamarAgente(`/progreso/${id}`, null, { tiempoMs: 5_000 });
  const etapa = r.ok && typeof r.data.etapa === "string" ? r.data.etapa : null;
  return NextResponse.json({ etapa }, { headers: { "Cache-Control": "no-store" } });
}
