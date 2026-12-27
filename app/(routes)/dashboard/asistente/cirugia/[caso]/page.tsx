import type { Metadata } from "next";
import { verCaso } from "../../paquetes/acciones";
import CasoCirugia from "./caso-cirugia";

export const metadata: Metadata = { title: "Preparar cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Requisitos, documentos y «Listo para operar» de un caso. Strapi decide quién lo ve. */
export default async function CirugiaCasoPage({ params }: { params: Promise<{ caso: string }> }) {
  const { caso } = await params;
  const v = await verCaso(caso);
  if (!v.ok) return <p className="mx-auto max-w-xl px-1 py-6 text-sm text-slate-600">{v.error}</p>;
  return <CasoCirugia key={v.data.caso.documentId} inicial={v.data} />;
}
