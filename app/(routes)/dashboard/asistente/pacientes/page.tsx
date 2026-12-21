import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { esSoloDoctor } from "@/app/data/services/case-admin-service";
import { cargarMiTrabajo } from "@/app/data/services/operacion-service";
import MiTrabajoVista from "../components/mi-trabajo";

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
  if (!(await esSoloDoctor())) redirect(caso ? `/dashboard/asistente?caso=${caso}` : "/dashboard/asistente");
  const trabajo = await cargarMiTrabajo();
  return <MiTrabajoVista key={caso ?? "todos"} inicial={trabajo} casoInicial={caso} coordinarInicial={Boolean(caso && q.coordinar === "1")} onVerBandeja={null} />;
}
