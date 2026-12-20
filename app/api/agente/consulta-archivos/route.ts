import { NextResponse, type NextRequest } from "next/server";
import { getAuthToken } from "@/app/data/services/get-token";

/**
 * Archivos al agente de la consulta (dic-2026: «no guardó el archivo de la
 * receta»). El doctor adjunta fotos o PDF; Strapi (`POST /consultas/:id/agente`,
 * multipart) los guarda en la consulta y el agente los transcribe sin
 * interpretarlos.
 *
 * Route Handler y no Server Action: un Server Action topa el cuerpo en 1 MB y
 * una foto de receta pesa más. El JWT sale de la cookie httpOnly aquí; el
 * navegador nunca lo ve. Amplify topa en ~6 MB: el navegador comprime las
 * fotos antes de mandarlas y Strapi valida tipo y tamaño otra vez.
 */
export const dynamic = "force-dynamic";

const ID = /^[a-z0-9]{20,32}$/;
const MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_ARCHIVOS = 3;
const MAX_TOTAL = 5.5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const token = await getAuthToken();
  if (!token) return NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });
  let entrada: FormData;
  try {
    entrada = await req.formData();
  } catch {
    return NextResponse.json({ error: "Los archivos pesan demasiado. Prueba con uno a la vez." }, { status: 413 });
  }
  const id = String(entrada.get("consulta") ?? "");
  if (!ID.test(id)) return NextResponse.json({ error: "Consulta no válida." }, { status: 400 });
  const archivos = entrada.getAll("archivos").filter((a): a is File => typeof a === "object" && a !== null && "arrayBuffer" in a);
  if (!archivos.length) return NextResponse.json({ error: "No llegó ningún archivo." }, { status: 400 });
  if (archivos.length > MAX_ARCHIVOS) return NextResponse.json({ error: `Máximo ${MAX_ARCHIVOS} archivos a la vez.` }, { status: 400 });
  if (archivos.some((a) => !MIMES.has(a.type))) return NextResponse.json({ error: "Solo fotos (JPG, PNG, WebP) o PDF." }, { status: 400 });
  if (archivos.reduce((s, a) => s + a.size, 0) > MAX_TOTAL) return NextResponse.json({ error: "Los archivos pesan demasiado. Prueba con uno a la vez." }, { status: 413 });

  const mensaje = String(entrada.get("mensaje") ?? "").slice(0, 8000);
  const farmacia = String(entrada.get("farmacia") ?? "");
  const salida = new FormData();
  salida.append("data", JSON.stringify({ mensaje, ...(ID.test(farmacia) ? { farmacia } : {}) }));
  for (const a of archivos) salida.append("archivos", a, a.name);

  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/consultas/${id}/agente`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: salida,
      cache: "no-store",
      signal: AbortSignal.timeout(120_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return NextResponse.json({ error: json?.error?.message ?? `No se pudo (${res.status}).` }, { status: res.status });
    return NextResponse.json(
      { data: json?.data ?? null, archivos: json?.archivos ?? null, guardados: Number(json?.guardados) || 0, errorGuardar: typeof json?.errorGuardar === "string" ? json.errorGuardar : null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Sin conexión con el servidor. Intenta de nuevo." }, { status: 502 });
  }
}
