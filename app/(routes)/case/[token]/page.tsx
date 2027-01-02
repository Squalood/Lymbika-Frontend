import { notFound } from "next/navigation";
import { CheckCircle2, Circle, FileText } from "lucide-react";
import { CompartirPase } from "@/components/features/caso/compartir-pase";
import { SubirEstudios } from "@/components/features/caso/subir-estudios";
import { BotonPrimerPago } from "@/components/features/caso/boton-primer-pago";
import { EsperaConfirmacion } from "@/components/features/caso/espera-confirmacion";
import { MedirPagoConfirmado } from "@/components/features/caso/medir-embudo";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import type { CaseEstado, PatientCaseType } from "@/types/case";
import { ESTADO_PACIENTE, ETAPA_DE_ESTADO, ETAPAS_PACIENTE, siguientePasoPaciente } from "@/lib/case/labels";
import { formatPrice } from "@/lib/format-price";
import { formatLongDate } from "@/lib/format-date";
import { getSiteConfig } from "@/lib/strapi/pages";
import { whatsappLink } from "@/lib/site-config";

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ pago?: string }>;
};

/** Antes de la valoración se puede hacer el primer pago desde aquí. */
const ACEPTA_PAGO = new Set<CaseEstado>(["new", "in_coordination", "in_assessment"]);

/** Después de la cirugía ya no se piden estudios aquí; el seguimiento es con el coordinador. */
const ACEPTA_ESTUDIOS = new Set<CaseEstado>(["new", "in_coordination", "in_assessment", "in_decision", "scheduled"]);

async function getCaseByToken(token: string): Promise<PatientCaseType | null> {
  // Mismo formato que valida el backend: evita pegarle con basura.
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null;
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cases/by-token/${token}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    return (await res.json()) as PatientCaseType;
  } catch {
    return null;
  }
}

// `quoteValidUntil` es una fecha sin hora ("2026-10-01"). Parseada tal cual es
// medianoche UTC, que en Ciudad Juárez ya es el día anterior.
function fechaSinHora(fecha: string | null) {
  return fecha ? formatLongDate(`${fecha}T12:00:00Z`) : null;
}

export default async function MiCasoPage({ params, searchParams }: Props) {
  const { token } = await params;
  const { pago: vueltaDePago } = await searchParams;
  const [caso, config] = await Promise.all([getCaseByToken(token), getSiteConfig()]);
  if (!caso) notFound();

  const hayDetalles = Boolean(
    caso.doctor || caso.quote?.amount != null || caso.surgery || caso.hospital || caso.documents.length || caso.followUpTasks.length
  );
  const whatsappUrl = whatsappLink(
    config.whatsappNumber,
    `Hola, mi número de caso es ${caso.caseNumber}.`
  );

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 md:py-12">
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-center text-2xl font-bold text-navy">Mi Caso Lymbika</h1>

        <article className="overflow-hidden rounded-3xl bg-white shadow-xl">
          <header className="p-5 text-white" style={FONDO_RED}>
            <p className="text-sm text-blue-100">Folio {caso.caseNumber}</p>
            <p className="mt-1 text-xl font-bold leading-tight">{caso.medicalService?.name.trim() ?? "Orientación médica"}</p>
          </header>
          <div className="p-5">
            <p className="text-xs font-semibold text-muted-foreground">Siguiente paso</p>
            <p className="mt-1 text-lg font-semibold leading-snug text-navy">{siguientePasoPaciente(caso.estado, caso.patientNextStep)}</p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex min-h-12 items-center justify-center rounded-full bg-[#c8f031] px-6 font-bold text-navy hover:brightness-95"
            >
              Hablar por WhatsApp
            </a>
          </div>
          <Avance etapa={ETAPA_DE_ESTADO[caso.estado]} detalle={ESTADO_PACIENTE[caso.estado]} />
        </article>

        {caso.pago?.estado === "pagado" ? (
          <p className="flex items-center gap-3 rounded-3xl bg-white p-5 font-semibold text-navy shadow-sm">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-green-600" aria-hidden />
            Primer pago recibido{caso.pago.monto ? `: ${formatPrice(caso.pago.monto, 0)}` : ""}. Te confirmamos la fecha de tu valoración por WhatsApp.
            {/* Solo al volver de Stripe: quien abre su caso días después no cuenta otra compra. */}
            {vueltaDePago === "ok" && (
              <MedirPagoConfirmado folio={caso.caseNumber} monto={caso.pago.monto ?? 0} servicio={caso.medicalService?.slug ?? null} />
            )}
          </p>
        ) : vueltaDePago === "ok" ? (
          <EsperaConfirmacion />
        ) : (
          caso.medicalService &&
          caso.pago?.estado !== "reembolsado" &&
          ACEPTA_PAGO.has(caso.estado) && (
            <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="font-bold text-navy">Aparta tu valoración</h2>
              <BotonPrimerPago token={token} />
            </section>
          )
        )}

        {hayDetalles && (
        <div className="divide-y rounded-3xl bg-white p-5 shadow-sm">
          {caso.doctor && (
            <Fila titulo="Especialista">
              <p className="font-medium">{caso.doctor.doctorName.trim()}</p>
            </Fila>
          )}

          {caso.quote && caso.quote.amount != null && (
            <Fila titulo="Cotización">
              {caso.quote.options?.length ? (
                <ul className="space-y-1.5">
                  {caso.quote.options.map((o) => (
                    <li key={o.hospital} className="flex items-baseline justify-between gap-3">
                      <span>{o.hospital}{o.chosen && <span className="ml-2 text-sm font-semibold text-emerald-700">Tu elección</span>}</span>
                      <span className="font-bold">{formatPrice(o.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-lg font-bold">{formatPrice(caso.quote.amount)}</p>
              )}
              {fechaSinHora(caso.quote.validUntil) && (
                <p className="text-sm text-muted-foreground">
                  Vigente hasta el {fechaSinHora(caso.quote.validUntil)}
                </p>
              )}
            </Fila>
          )}

          {(caso.surgery || caso.hospital) && (
            <Fila titulo="Programación">
              {caso.surgery && (
                <p className="font-medium">
                  {formatLongDate(caso.surgery.date)}
                  {!caso.surgery.confirmed && (
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      (fecha tentativa)
                    </span>
                  )}
                </p>
              )}
              {caso.hospital && (
                <p className="text-sm text-muted-foreground">
                  {caso.hospital.hospitalName.trim()}
                </p>
              )}
            </Fila>
          )}

          {caso.documents.length > 0 && (
            <Fila titulo="Documentos">
              <ul className="space-y-2">
                {caso.documents.map((doc, i) => (
                  <li key={`${doc.name}-${i}`} className="flex items-center gap-2 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{doc.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {doc.mime === "application/pdf" ? "PDF" : "Imagen"}
                    </span>
                  </li>
                ))}
              </ul>
            </Fila>
          )}

          {caso.followUpTasks.length > 0 && (
            <Fila titulo="Seguimiento">
              <ul className="space-y-2">
                {caso.followUpTasks.map((tarea, i) => (
                  <li key={`${tarea.title}-${i}`} className="flex items-start gap-2 text-sm">
                    {tarea.done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className={tarea.done ? "text-muted-foreground line-through" : ""}>
                      {tarea.title}
                    </span>
                  </li>
                ))}
              </ul>
            </Fila>
          )}
        </div>
        )}

        {ACEPTA_ESTUDIOS.has(caso.estado) && <SubirEstudios token={token} refrescar />}
        <CompartirPase token={token} />

        <p className="text-center text-xs text-muted-foreground">
          Lymbika coordina atención y opciones médicas. Esta herramienta no sustituye una
          valoración profesional.
        </p>
      </div>
    </main>
  );
}

function Avance({ etapa, detalle }: { etapa: number | null; detalle: string }) {
  if (etapa === null) return <p className="border-t p-5 text-sm text-muted-foreground">{detalle}</p>;
  return (
    <ol className="border-t-2 border-dashed p-5" aria-label="Avance de tu caso">
      {ETAPAS_PACIENTE.map((e, i) => (
        <li key={e} aria-current={i === etapa ? "step" : undefined} className="relative flex gap-3 pb-4 last:pb-0">
          {i + 1 < ETAPAS_PACIENTE.length && (
            <span className={`absolute left-[11px] top-6 h-[calc(100%-24px)] w-0.5 ${i < etapa ? "bg-primary" : "bg-slate-200"}`} aria-hidden />
          )}
          {i < etapa ? (
            <CheckCircle2 className="h-6 w-6 shrink-0 text-primary" aria-hidden />
          ) : (
            <span className={`h-6 w-6 shrink-0 rounded-full border-2 ${i === etapa ? "border-[6px] border-primary" : "border-slate-300"}`} aria-hidden />
          )}
          <span>
            <span className={`block ${i === etapa ? "font-bold text-navy" : i < etapa ? "text-navy" : "text-muted-foreground"}`}>{e}</span>
            {i === etapa && <span className="block text-sm text-muted-foreground">{detalle}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Fila({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1 py-4 first:pt-0 last:pb-0">
      <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
      {children}
    </section>
  );
}
