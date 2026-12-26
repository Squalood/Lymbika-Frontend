import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico, listarConsultas } from "../consulta/acciones";
import { datosDelMedico } from "../medico/datos-medico";
import ListaQueSigue from "../medico/lista-que-sigue";
import ResuelveLymbika from "../medico/resuelve-lymbika";

export const metadata: Metadata = { title: "Lo que sigue | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** «Ver todo» de Inicio: todas sus citas y pendientes, y lo que Lymbika resuelve por él (antes en Inicio). */
export default async function PendientesPage() {
  const [m, lista, casos] = await Promise.all([datosDelMedico(), listarConsultas(), casosDelMedico()]);
  return (
    <div className="mx-auto max-w-3xl space-y-8 sm:pt-4">
      <header className="px-1">
        <Link href="/dashboard/asistente/inicio" className="mb-2 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[#102443]">
          <ChevronLeft className="h-4 w-4" /> Inicio
        </Link>
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443] sm:text-[1.9rem]">Lo que sigue</h1>
      </header>
      <ListaQueSigue hoy={hoyEnJuarez()} porCita={m.porCita} consultas={lista.ok ? lista.data.filter((x) => !x.esEjemplo) : []} dia={m.practica?.dia ?? null} citasPorCita={m.practica?.porCita ?? null} />
      <ResuelveLymbika casos={casos.ok ? casos.data : []} error={casos.ok ? null : casos.error} />
    </div>
  );
}
