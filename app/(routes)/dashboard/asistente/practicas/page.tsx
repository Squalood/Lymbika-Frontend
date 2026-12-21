import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { esSoloDoctor } from "@/app/data/services/case-admin-service";
import { practicasEquipo } from "../consulta/acciones";
import PanelPracticas from "./panel-practicas";

export const metadata: Metadata = {
  title: "Prácticas de los doctores | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente/practicas" },
};

export const dynamic = "force-dynamic";

/**
 * Panel del equipo (dic-2026): a qué hora abre y cierra su práctica cada doctor, a qué hora
 * dijo que llegaba y cuándo llegó. Lo decide Strapi: entra el equipo, no los doctores (cada
 * doctor ve lo suyo en su consultorio).
 */
export default async function PracticasPage() {
  if (await esSoloDoctor()) redirect("/dashboard/asistente/consulta");
  const r = await practicasEquipo();
  if (!r.ok) {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-2xl border bg-background p-6 text-center">
        <p className="text-lg font-semibold">Prácticas de los doctores</p>
        <p className="text-sm text-muted-foreground">{r.error}</p>
        <Link href="/dashboard/asistente" className="text-sm text-primary underline underline-offset-4">Volver a Mi trabajo</Link>
      </div>
    );
  }
  return <PanelPracticas inicial={r.data} />;
}
