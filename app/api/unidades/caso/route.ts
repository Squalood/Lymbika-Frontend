import { NextResponse } from "next/server";
import { crearCaso } from "@/app/data/actions/case-actions";
import { SITE_URL } from "@/lib/seo";
import type { CaseIntakePayload } from "@/types/case";

/**
 * Alta de caso desde el triage guiado de los subsitios de unidades (/star-medica-juarez,
 * /ume-juarez). Esos subsitios son HTML con JS sin React y no pueden llamar Server Actions,
 * así que este endpoint reusa `crearCaso`: misma validación, mismo intake de Strapi y mismo
 * límite por IP (10 cada 10 min). Solo cambia `source` (`unidad:<sede>`), para que el reporte
 * de origen y el asistente sepan de qué sede vino.
 */
const SEDES = new Set(["star-medica", "ume"]);

function origenPermitido(request: Request) {
  const origen = request.headers.get("origin");
  // Sin Origin (algunos navegadores en peticiones del mismo sitio) se deja pasar: el intake es
  // público de todos modos y Strapi limita por IP. Con Origin, debe ser este mismo sitio.
  if (!origen) return true;
  let host: string;
  try {
    host = new URL(origen).host;
  } catch {
    return false;
  }
  const propios = [
    request.headers.get("x-forwarded-host"),
    request.headers.get("host"),
    new URL(SITE_URL).host,
    `www.${new URL(SITE_URL).host}`,
  ];
  return propios.includes(host);
}

export async function POST(request: Request) {
  if (!origenPermitido(request)) {
    return NextResponse.json({ ok: false, error: "Origen no permitido." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !SEDES.has(body.sede)) {
    return NextResponse.json({ ok: false, error: "Solicitud incompleta." }, { status: 400 });
  }
  const payload: CaseIntakePayload = {
    narrative: body.narrative,
    reviewedByDoctor: body.reviewedByDoctor,
    surgeryIndicated: body.surgeryIndicated,
    documentsStatus: body.documentsStatus,
    intent: body.intent,
    fullName: body.fullName,
    phone: body.phone,
    city: body.city,
    consent: body.consent,
    medicalServiceSlug: body.medicalServiceSlug || undefined,
    landingPath: body.landingPath || undefined,
    utm: body.utm || undefined,
    source: `unidad:${body.sede}`,
    website: body.website,
  };
  const resultado = await crearCaso(payload);
  return NextResponse.json(resultado, { status: resultado.ok ? 200 : 400 });
}
