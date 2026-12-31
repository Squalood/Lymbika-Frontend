import { NextResponse, type NextRequest } from "next/server";
import { getAuthToken } from "@/app/data/services/get-token";

/**
 * Registro corto del médico (30-dic-2026): sus datos y la foto de su cédula. Route Handler y no
 * Server Action por el tope de 1 MB (igual que consulta-archivos); el JWT sale de la cookie
 * httpOnly. Strapi valida todo otra vez (`POST /operacion/solicitud-medico`).
 */
export const dynamic = "force-dynamic";

const CAMPOS = ["nombre", "whatsapp", "cedula", "especialidad", "consentimiento"];
const MAX = 5.5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const token = await getAuthToken();
  if (!token) return NextResponse.json({ error: "Tu sesión terminó. Vuelve a entrar." }, { status: 401 });
  const entrada = await req.formData().catch(() => null);
  const foto = entrada?.get("cedulaFoto");
  if (!entrada || (foto instanceof File && foto.size > MAX)) return NextResponse.json({ error: "El archivo pesa demasiado. Toma una foto en su lugar." }, { status: 413 });
  const salida = new FormData();
  for (const c of CAMPOS) salida.append(c, String(entrada.get(c) ?? "").slice(0, 200));
  if (foto instanceof File && foto.size) salida.append("cedulaFoto", foto, foto.name);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/operacion/solicitud-medico`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: salida,
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return NextResponse.json({ error: json?.error?.message ?? "No se pudo enviar. Intenta de nuevo." }, { status: res.status });
    return NextResponse.json({ correo: json?.data?.correo !== false }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Sin conexión con el servidor. Intenta de nuevo." }, { status: 502 });
  }
}
