import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { redirect } from "next/navigation";
import { esSoloDoctor, miAcceso, verificarAcceso } from "@/app/data/services/case-admin-service";
import { getSiteConfig } from "@/lib/strapi/pages";
import { CuentaNoCargo, MedicoEnRevision } from "@/components/features/cuenta/pantallas-entrada";
import Navs from "./components/navs";
import { vistaMedico } from "./asistente/medico/vista";

/**
 * A dónde entra cada cuenta (26-dic-2026, «activo a un doctor y al entrar ve el panel de
 * paciente»). Cuatro destinos, y un error nunca cae en el panel de paciente:
 * - médico activo → su Inicio;
 * - equipo → su trabajo;
 * - médico en revisión o a medio activar → «Tu cuenta de médico está en revisión»;
 * - Strapi falló → «No pudimos cargar tu cuenta» con Reintentar;
 * - paciente → su panel de cuenta y membresía.
 * Quién es cada uno lo decide Strapi (`/cases` y `/operacion/mi-acceso`), no esta página.
 */
export default async function DashboardLayout({ searchParams }: { searchParams: Promise<{ entrada?: string }> }) {
  const [user, acceso, soloDoctor] = await Promise.all([getUserMeLoader(), verificarAcceso(), esSoloDoctor(), searchParams]);
  if (acceso === "sin-sesion") redirect("/signin?callbackUrl=/dashboard");
  if (acceso === "error") return <CuentaNoCargo />;
  // El médico de la red tiene su entorno profesional; este panel de consumidor no es para él.
  if (soloDoctor) redirect("/dashboard/asistente/inicio");
  // El equipo entra directo a su trabajo (23-dic-2026, Dr. Parra).
  if (acceso === "ok") redirect((await vistaMedico()).activa ? "/dashboard/asistente/inicio" : "/dashboard/asistente");

  // `/cases` no lo deja pasar: ¿paciente, o médico al que aún le falta algo?
  const cuenta = await miAcceso();
  if (cuenta.estado === "sin-sesion") redirect("/signin?callbackUrl=/dashboard");
  if (cuenta.estado === "error" || !user.ok) return <CuentaNoCargo />;
  if (cuenta.estado === "en_revision" || cuenta.estado === "medico_pendiente" || cuenta.estado === "medico_activo") {
    // «Activo» aquí no debería pasar (/cases lo habría dejado entrar): mejor revisión que el panel de paciente.
    const sitio = await getSiteConfig();
    return <MedicoEnRevision whatsapp={sitio.whatsappNumber?.replace(/\D/g, "") || null} casiLista={cuenta.estado !== "en_revision"} />;
  }

  return (
    <div className="flex flex-col w-full h-full items-center justify-center bg-gray-100 dark:bg-gray-900">
      <Navs userData={user.data} puedeOperar={false} esDoctor={false} puedeConfigurar={false} />
    </div>
  );
}
