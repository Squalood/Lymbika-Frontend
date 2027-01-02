import type { Metadata } from "next";
import NoDisponible from "../components/no-disponible";
import { strapiLista } from "@/lib/strapi/client";
import PrepararCirugia from "../components/preparar-cirugia";
import { miPerfil, misPaquetes, opciones, ultimaSolicitud, verCaso } from "../acciones";
import { redirect } from "next/navigation";
import { casosDelMedico } from "../../consulta/acciones";

export const metadata: Metadata = { title: "Preparar cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Preparar cirugía: el cirujano la cuenta (dicta o escribe), revisa la hoja y la manda a Lymbika.
 * Su paquete, si tiene uno, solo ayuda a completar.
 */
export default async function PrepararPage({ searchParams }: { searchParams: Promise<{ caso?: string }> }) {
  const q = await searchParams;
  const perfil = await miPerfil();
  if (!perfil.ok) return <NoDisponible titulo="Preparar cirugía" error={perfil.error} />;
  if (perfil.data.perfil !== "cirujano")
    return (
      <div className="mx-auto max-w-xl space-y-3 px-1 py-6">
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443]">Preparar cirugía</h1>
        <p className="text-sm text-slate-600">Es para cirujanos. Si operas, pide a dirección que revise tu perfil.</p>
      </div>
    );
  // Si el caso ya tiene su paquete, se va directo a su asistente quirúrgico (27-dic-2026).
  if (q.caso && /^[a-z0-9]{20,32}$/.test(q.caso)) {
    const v = await verCaso(q.caso);
    if (v.ok && v.data.paquete) redirect(`/dashboard/asistente/cirugia/${q.caso}`);
  }
  // Sin paquetes también se puede: el paquete ayuda a completar, no es requisito (30-dic-2026).
  const [fichas, casos, ops, hospitales, ultima] = await Promise.all([
    misPaquetes(),
    casosDelMedico(),
    opciones(),
    strapiLista<{ documentId: string; hospitalName: string }>("hospitals?fields[0]=hospitalName&sort=hospitalName:asc&pagination[pageSize]=100", "hospitales-preparar"),
    ultimaSolicitud(),
  ]);
  return (
    <PrepararCirugia
      fichas={fichas.ok ? fichas.data.filter((f) => !f.esPlantilla) : []}
      casos={casos.ok ? casos.data : []}
      casoInicial={q.caso && /^[a-z0-9]{20,32}$/.test(q.caso) ? q.caso : null}
      hospitales={hospitales.filter((h) => h.hospitalName?.trim()).map((h) => ({ documentId: h.documentId, nombre: h.hospitalName }))}
      ultima={ultima.ok ? ultima.data : null}
      opciones={ops.ok ? ops.data : []}
      hoy={new Date().toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" })}
    />
  );
}
