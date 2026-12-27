import type { Metadata } from "next";
import NoDisponible from "../../paquetes/components/no-disponible";
import { verCaso } from "../../paquetes/acciones";
import CasoCirugia from "./caso-cirugia";

export const metadata: Metadata = { title: "Preparar cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Requisitos, documentos y «Listo para operar» de un caso. Strapi decide quién lo ve. */
export default async function CirugiaCasoPage({ params }: { params: Promise<{ caso: string }> }) {
  const { caso } = await params;
  const v = await verCaso(caso);
  if (!v.ok) return <NoDisponible titulo="Preparar cirugía" error={v.error} />;
  return <CasoCirugia key={v.data.caso.documentId} inicial={v.data} />;
}
