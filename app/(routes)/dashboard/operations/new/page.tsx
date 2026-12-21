import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  catalogosDelCaso,
  doctorAsignado,
  esSoloDoctor,
  listarEquipo,
} from "@/app/data/services/case-admin-service";
import { NuevoCasoForm } from "../components/nuevo-caso-form";

export default async function NuevoCasoPage() {
  if (await esSoloDoctor()) redirect("/dashboard/asistente/consulta");
  const [{ procedimientos }, doctor, equipo] = await Promise.all([
    catalogosDelCaso(),
    doctorAsignado(),
    listarEquipo(),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        href="/dashboard/operations"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Bandeja
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Nuevo caso</h1>
        <p className="text-sm text-muted-foreground">
          Solo nombre y teléfono son obligatorios; lo demás se completa cuando se necesite. El
          enlace de Mi caso se genera solo.
          {doctor && " El caso queda asignado a ti."}
        </p>
      </div>
      <NuevoCasoForm
        procedimientos={procedimientos}
        equipo={equipo}
        puedeAsignarCoordinador={!doctor}
      />
    </div>
  );
}
