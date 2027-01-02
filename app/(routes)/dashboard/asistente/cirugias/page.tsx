import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico } from "../consulta/acciones";
import { cirugiasDelMedico, queSigue, rutaCirugia } from "../medico/cirugias-medico";
import PanelCirujano from "../medico/panel-cirujano";
import ResolverAtrasados from "../medico/resolver-atrasados";
import { vistaMedico } from "../medico/vista";

export const metadata: Metadata = { title: "Cirugías | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * «Cirugías» del menú del cirujano (28-dic-2026, Dr. Parra): la próxima con lo que falta y quién lo
 * tiene, los dos botones y todas sus cirugías con su siguiente paso. Mismos datos que Inicio y
 * Agenda (`cirugiasDelMedico`); Strapi decide qué casos ve.
 */
export default async function CirugiasPage() {
  if (!(await vistaMedico()).activa) redirect("/dashboard/asistente");
  const hoy = hoyEnJuarez();
  const casos = await casosDelMedico();
  const cirugias = casos.ok ? await cirugiasDelMedico(casos.data, hoy) : [];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="px-1 text-[1.45rem] font-semibold tracking-tight text-[#102443]">Tus cirugías</h1>
      {!casos.ok && (
        <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900 ring-1 ring-amber-200">
          No pude leer tus cirugías ({casos.error}). <Link href="/dashboard/asistente/cirugias" className="font-semibold underline">Reintentar</Link>
        </p>
      )}
      {casos.ok && <ResolverAtrasados casos={casos.data} cirujano />}
      <PanelCirujano cirugias={cirugias} hoy={hoy} avisos={0} />
      {cirugias.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-slate-200/70">
          {cirugias.map((c) => (
            <li key={c.caso}>
              <Link href={rutaCirugia(c.caso)} className="flex min-h-14 items-center gap-3 px-4 py-3 transition hover:bg-slate-50/80">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-[#102443]">{c.paciente}</span>
                  <span className="block truncate text-xs text-slate-500">{[c.procedimiento, c.hospital].filter(Boolean).join(" · ")}</span>
                  <span className="block truncate text-xs font-medium text-[#2459E8]">{queSigue(c)}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
