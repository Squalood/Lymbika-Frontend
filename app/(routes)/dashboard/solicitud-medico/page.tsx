import { redirect } from "next/navigation";
import { solicitarAltaMedico } from "@/app/data/services/case-admin-service";
import { getSiteConfig } from "@/lib/strapi/pages";
import { CuentaNoCargo, MedicoEnRevision } from "@/components/features/cuenta/pantallas-entrada";

export const dynamic = "force-dynamic";

/**
 * Destino de la liga para médicos (`/signup?medico=1`), igual con correo y contraseña que con
 * Google. Pide el alta (una tarea para dirección por cuenta; repetir no crea otra) y muestra
 * «Tu cuenta de médico está en revisión». No da rol, ficha ni acceso a casos: eso lo hace
 * dirección en Configuración › Doctores. Si ya está activo o es del equipo, sigue a /dashboard.
 */
export default async function SolicitudMedicoPage() {
  const r = await solicitarAltaMedico();
  if (r.estado === "sin-sesion") redirect("/signin?callbackUrl=/dashboard/solicitud-medico");
  if (r.estado === "error") return <CuentaNoCargo />;
  if (r.estado === "medico_activo" || r.estado === "equipo") redirect("/dashboard");
  const sitio = await getSiteConfig();
  return <MedicoEnRevision whatsapp={sitio.whatsappNumber?.replace(/\D/g, "") || null} casiLista={r.estado === "medico_pendiente"} />;
}
