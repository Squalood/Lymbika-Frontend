import { NextRequest, NextResponse } from "next/server";
import { COOKIE_VOLVER_A, COOKIE_VOLVER_A_CONFIG, destinoInterno } from "@/lib/destino-seguro";

/**
 * Inicio del login con Google cuando hay a dónde volver (p. ej. /asistente sin
 * sesión): guarda el destino en una cookie corta y sigue a Strapi como antes.
 */
export async function GET(request: NextRequest) {
  const destino = destinoInterno(request.nextUrl.searchParams.get("volver"));
  const response = NextResponse.redirect(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/connect/google`);
  response.cookies.set(COOKIE_VOLVER_A, destino, COOKIE_VOLVER_A_CONFIG);
  return response;
}
