import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { vistaMedico } from "../medico/vista";
import { cargarMiTrabajo } from "@/app/data/services/operacion-service";
import MiTrabajoVista from "../components/mi-trabajo";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico } from "../consulta/acciones";
import { cirugiasDelMedico } from "../medico/cirugias-medico";
import ResolverAtrasados from "../medico/resolver-atrasados";
import { SeguimientoMedico } from "../medico/seguimiento-medico";

export const metadata: Metadata = {
  title: "Mis pacientes | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente/pacientes" },
};

export const dynamic = "force-dynamic";

/**
 * «Mis pacientes» del doctor de la red: sus casos, qué sigue en cada uno y
 * pedirle algo al equipo. Es la misma vista de «Mi trabajo», sin el asistente
 * ni la bandeja del equipo. Strapi solo le manda los casos de su ficha.
 */
export default async function PacientesPage({ searchParams }: { searchParams: Promise<{ caso?: string; coordinar?: string }> }) {
  const q = await searchParams;
  const caso = typeof q.caso === "string" && /^[a-z0-9]{20,32}$/.test(q.caso) ? q.caso : null;
  if (!(await vistaMedico()).activa) redirect(caso ? `/dashboard/asistente?caso=${caso}` : "/dashboard/asistente");
  const [trabajo, casos] = await Promise.all([cargarMiTrabajo(), casosDelMedico()]);
  // Seguimiento y cirugías del médico arriba (27-dic-2026); la lista de casos es la de siempre.
  const cirugias = casos.ok && !caso ? await cirugiasDelMedico(casos.data, hoyEnJuarez()) : [];
  return (
    <MiTrabajoVista
      key={caso ?? "todos"}
      inicial={trabajo}
      casoInicial={caso}
      coordinarInicial={Boolean(caso && q.coordinar === "1")}
      onVerBandeja={null}
      arriba={!caso && casos.ok ? <div className="space-y-5"><ResolverAtrasados casos={casos.data} cirujano={cirugias.length > 0} /><SeguimientoMedico casos={casos.data} cirugias={cirugias} /></div> : null}
    />
  );
}
