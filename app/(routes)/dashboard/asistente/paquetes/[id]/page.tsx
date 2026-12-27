import type { Metadata } from "next";
import ArmarPaquete from "../components/armar-paquete";
import { verPaquete, verPlantilla } from "../acciones";

export const metadata: Metadata = { title: "Paquete de cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PaquetePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paso?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams]);
  const f = await verPaquete(id);
  if (!f.ok) return <p className="mx-auto max-w-xl px-1 py-6 text-sm text-slate-600">{f.error}</p>;
  const plantilla = f.data.cirugia ? await verPlantilla(f.data.cirugia.slug) : null;
  return <ArmarPaquete opciones={[]} ficha={f.data} plantilla={plantilla?.ok ? plantilla.data : null} pasoInicial={Number(q.paso) || 2} />;
}
