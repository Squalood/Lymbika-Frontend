import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { redirect } from "next/navigation";
import { esSoloDoctor, verificarAcceso } from "@/app/data/services/case-admin-service";
import Navs from "./components/navs";

export default async function DashboardLayout({ searchParams }: { searchParams: Promise<{ entrada?: string }> }) {
  // Strapi decide quién opera casos: los roles con permiso para leerlos.
  const [user, acceso, soloDoctor, q] = await Promise.all([getUserMeLoader(), verificarAcceso(), esSoloDoctor(), searchParams]);
  // El médico de la red tiene su entorno profesional (Lymbika OS): este panel de cuenta de
  // consumidor (membresía, tarjeta de cerrar sesión) ya no es para él.
  void q;
  if (soloDoctor) redirect("/dashboard/asistente/inicio");

  // Configuración del equipo: solo dirección (Dr. Parra y Dra. Calleros). Strapi
  // lo vuelve a verificar en cada lectura y escritura.
  const nivel = (user.data as { nivelEquipo?: string | null } | null)?.nivelEquipo;
  const puedeConfigurar = acceso === "ok" && (nivel === "direccion" || nivel === "direccion_medica");

  return (
    <div className="flex flex-col w-full h-full items-center justify-center bg-gray-100 dark:bg-gray-900">
      <Navs userData={user.data} puedeOperar={acceso === "ok" && !soloDoctor} esDoctor={soloDoctor} puedeConfigurar={puedeConfigurar} />
    </div>
  );
}
