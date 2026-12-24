import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { leerClinica } from "../../medico/servicios-acciones";
import ServiciosTarifas from "../../medico/servicios-tarifas";

export const metadata: Metadata = { title: "Servicios y tarifas | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Mi práctica → Servicios y tarifas (23-dic-2026): lo que ven sus pacientes, editado por él. */
export default async function ServiciosPage() {
  const r = await leerClinica();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="px-1">
        <Link href="/dashboard/asistente/mi-practica" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[#102443]">
          <ChevronLeft className="h-4 w-4" /> Mi práctica
        </Link>
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443] sm:text-[1.9rem]">Servicios y tarifas</h1>
        <p className="text-sm text-slate-500">Lo que ven tus pacientes en tu perfil de lymbika.com y en las páginas de la red.</p>
      </header>
      {r.ok ? <ServiciosTarifas inicial={r.data} /> : <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{r.error}</p>}
    </div>
  );
}
