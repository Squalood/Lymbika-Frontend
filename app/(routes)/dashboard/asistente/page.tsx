import type { Metadata } from "next";
import { cargarBandeja, cargarPanelHoy } from "@/app/data/services/operacion-service";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { hoyEnJuarez } from "@/lib/case/operations";
import Asistente from "./components/asistente";

export const metadata: Metadata = {
  title: "Asistente | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente" },
};

// El panel "Hoy" es por usuario y cambia todo el día.
export const dynamic = "force-dynamic";

export default async function AsistentePage() {
  const [panel, bandeja, yo] = await Promise.all([cargarPanelHoy(), cargarBandeja().catch(() => null), getUserMeLoader()]);
  const persona = panel?.persona;
  // Botón "Facturas y pagos pendientes": solo para quien ve lo confidencial y atiende administración.
  const administracion = Boolean(persona?.veConfidencial && persona.areas.includes("administracion"));
  // La conversación se guarda por id del usuario de la sesión (C11); sin id no se guarda.
  const usuarioId = yo.ok && typeof yo.data?.id === "number" ? yo.data.id : null;
  return <Asistente hoyInicial={panel} bandejaInicial={bandeja} hoy={panel?.fecha ?? hoyEnJuarez()} administracion={administracion} usuarioId={usuarioId} />;
}
