import type { Metadata } from "next";
import Link from "next/link";
import { hoyEnJuarez } from "@/lib/case/operations";
import { datosConsultorio, listarConsultas, miPractica, verConsulta } from "./acciones";
import type { CitaDelDia } from "./tipos";
import Consultorio from "./components/consultorio";
import { miPerfil } from "../paquetes/acciones";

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
  const [datos, lista, inicial, practica, perfil] = await Promise.all([
    datosConsultorio(),
    listarConsultas(),
    typeof id === "string" && /^[a-z0-9]{20,32}$/.test(id) ? verConsulta(id) : Promise.resolve(null),
    miPractica(),
    miPerfil().catch(() => null),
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

  // El consultorio abre con el siguiente paciente de hoy (citas del modo práctica o valoraciones),
  // no con un cuadro vacío (28-dic-2026, Dr. Parra).
  const hoy = hoyEnJuarez();
  const p = practica.ok ? practica.data : null;
  const desde = Date.now() - 30 * 60e3;
  const deHoy = (c: CitaDelDia) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Ciudad_Juarez" }).format(new Date(c.inicio)) === hoy;
  const siguientes = [...(p?.dia?.citas ?? []), ...(p?.porCita?.proximas ?? [])]
    .filter((c, i, xs) => xs.findIndex((x) => x.caso === c.caso && x.inicio === c.inicio) === i)
    .filter((c) => Date.parse(c.inicio) > desde && deHoy(c))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));

  return <Consultorio datos={datos.data} lista={lista.ok ? lista.data : []} inicial={inicial?.ok ? inicial.data : null} hoy={hoy} siguientes={siguientes} cirujano={perfil?.ok ? perfil.data.perfil === "cirujano" : null} />;
}
