import type { Metadata } from "next";
import NoDisponible from "../../paquetes/components/no-disponible";
import { misPaquetes, verCaso } from "../../paquetes/acciones";
import { casosDelMedico, verConsulta } from "../../consulta/acciones";
import CasoCirugia from "./caso-cirugia";
import DatosClinicos from "./datos-clinicos";
import { leerClinico } from "../../medico/avisos-acciones";
import type { SituacionCaso } from "../../medico/resuelve-lymbika";

export const metadata: Metadata = { title: "Preparar cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Requisitos, documentos y «Listo para operar» de un caso. Strapi decide quién lo ve. */
export default async function CirugiaCasoPage({ params }: { params: Promise<{ caso: string }> }) {
  const { caso } = await params;
  const v = await verCaso(caso);
  if (!v.ok) return <NoDisponible titulo="Preparar cirugía" error={v.error} />;
  // Asistente quirúrgico: solo para el cirujano del caso (quien puede dar la autorización clínica).
  let asistente = null;
  // Datos que confirma el cirujano: solo con su interruptor del agente proactivo (si no, Strapi da 404).
  let clinico = null;
  if (v.data.puedeConfirmar) {
    const [consulta, fichas, casos, datos] = await Promise.all([v.data.consulta ? verConsulta(v.data.consulta.documentId) : null, misPaquetes(), casosDelMedico(), leerClinico(caso)]);
    clinico = datos.ok ? datos.data : null;
    const rate = v.data.paquete?.documentId;
    asistente = {
      consulta: consulta?.ok ? consulta.data : null,
      ficha: fichas.ok ? (fichas.data.find((f) => !f.esPlantilla && (f.publicado?.documentId === rate || f.hospitales.some((h) => h.serviceRate === rate))) ?? null) : null,
      situacion: casos.ok ? ((casos.data as SituacionCaso[]).find((c) => c.caso === v.data.caso.documentId) ?? null) : null,
      hoy: new Date().toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" }),
    };
  }
  // La llave cambia cuando cambian requisitos o documentos (p. ej. «Igual que la última vez»): así
  // la pantalla del caso se vuelve a leer en vez de quedarse con lo de antes.
  const huella = JSON.stringify([v.data.requisitos?.map((r) => r.estado), v.data.documentos?.map((d) => d.estado)]).length + ":" + JSON.stringify(v.data.documentos ?? []).length;
  const casoCirugia = <CasoCirugia key={`${v.data.caso.documentId}:${huella}`} inicial={v.data} asistente={asistente} />;
  if (!clinico) return casoCirugia;
  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-xl">
        <DatosClinicos inicial={clinico} />
      </div>
      {casoCirugia}
    </div>
  );
}
