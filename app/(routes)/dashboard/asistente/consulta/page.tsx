import type { Metadata } from "next";
import Link from "next/link";
import { hoyEnJuarez } from "@/lib/case/operations";
import { datosConsultorio, listarConsultas, verConsulta } from "./acciones";
import Consultorio from "./components/consultorio";

export const metadata: Metadata = {
  title: "Consultorio | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente/consulta" },
};

export const dynamic = "force-dynamic";

/**
 * Consultorio del doctor: nota, receta conectada a la farmacia (POS), documentos imprimibles
 * con el logo de Lymbika, calculadoras y seguimiento. Solo atender: la práctica y las citas
 * están en Agenda y el resumen en Mi práctica (Lymbika OS, dic-2026). Lo ve el doctor (sus
 * consultas) y dirección médica; Strapi decide.
 */
export default async function ConsultaPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const [datos, lista, inicial] = await Promise.all([
    datosConsultorio(),
    listarConsultas(),
    typeof id === "string" && /^[a-z0-9]{20,32}$/.test(id) ? verConsulta(id) : Promise.resolve(null),
  ]);

  if (!datos.ok) {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-2xl border bg-background p-6 text-center">
        <p className="text-lg font-semibold">El consultorio es para médicos</p>
        <p className="text-sm text-muted-foreground">{datos.error} Si eres médico de la red, pide que liguen tu usuario a tu ficha de doctor.</p>
        <Link href="/dashboard/asistente" className="text-sm text-primary underline underline-offset-4">Volver</Link>
      </div>
    );
  }

  return <Consultorio datos={datos.data} lista={lista.ok ? lista.data : []} inicial={inicial?.ok ? inicial.data : null} hoy={hoyEnJuarez()} />;
}
