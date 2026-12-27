import type { Metadata } from "next";
import NoDisponible from "../components/no-disponible";
import Link from "next/link";
import PrepararCirugia from "../components/preparar-cirugia";
import { miPerfil, misPaquetes, verCaso } from "../acciones";
import { redirect } from "next/navigation";
import { casosDelMedico } from "../../consulta/acciones";

export const metadata: Metadata = { title: "Preparar cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Preparar cirugía (26-dic-2026): una sola acción para el cirujano. Usa el paquete que ya
 * configuró (no se recaptura) y lo liga al caso del paciente; lo demás sale en la pantalla del caso.
 */
export default async function PrepararPage({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  const q = await searchParams;
  const perfil = await miPerfil();
  if (!perfil.ok) return <NoDisponible titulo="Preparar cirugía" error={perfil.error} />;
  if (perfil.data.perfil !== "cirujano")
    return (
      <div className="mx-auto max-w-xl space-y-3 px-1 py-6">
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443]">Preparar cirugía</h1>
        <p className="text-sm text-slate-600">Es para cirujanos con paquetes. Si operas, pide a dirección que revise tu perfil.</p>
      </div>
    );
  // Si el caso ya tiene su paquete, se va directo a su asistente quirúrgico (27-dic-2026).
  if (q.caso && /^[a-z0-9]{20,32}$/.test(q.caso)) {
    const v = await verCaso(q.caso);
    if (v.ok && v.data.paquete) redirect(`/dashboard/asistente/cirugia/${q.caso}`);
  }
  const [fichas, casos] = await Promise.all([misPaquetes(), casosDelMedico()]);
  const mias = fichas.ok ? fichas.data.filter((f) => !f.esPlantilla) : [];
  if (!mias.length)
    return (
      <div className="mx-auto max-w-xl space-y-3 px-1 py-6">
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443]">Preparar cirugía</h1>
        <p className="text-sm text-slate-600">Todavía no tienes paquetes. Arma uno una vez y lo usas con todos tus pacientes.</p>
        <Link href="/dashboard/asistente/paquetes" className="inline-flex h-11 items-center rounded-xl bg-[#2459E8] px-4 text-sm font-semibold text-white">Armar mi paquete</Link>
      </div>
    );
  return <PrepararCirugia fichas={mias} casos={casos.ok ? casos.data : []} casoInicial={q.caso ?? null} />;
}
