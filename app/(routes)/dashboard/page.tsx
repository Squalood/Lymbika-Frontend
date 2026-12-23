import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { redirect } from "next/navigation";
import { esSoloDoctor, verificarAcceso } from "@/app/data/services/case-admin-service";
import Navs from "./components/navs";
import { vistaMedico } from "./asistente/medico/vista";

export default async function DashboardLayout({ searchParams }: { searchParams: Promise<{ entrada?: string }> }) {
  // Strapi decide quién opera casos: los roles con permiso para leerlos.
  const [user, acceso, soloDoctor, q] = await Promise.all([getUserMeLoader(), verificarAcceso(), esSoloDoctor(), searchParams]);
  // El médico de la red tiene su entorno profesional (Lymbika OS): este panel de cuenta de
  // consumidor (membresía, tarjeta de cerrar sesión) ya no es para él.
  void q;
  if (soloDoctor) redirect("/dashboard/asistente/inicio");
  // El equipo entra directo a su trabajo (23-dic-2026, Dr. Parra): configuración, cuenta,
  // membresía y cerrar sesión están en el menú de su barra (asistente/components/menu-equipo.tsx).
  if (acceso === "ok") redirect((await vistaMedico()).activa ? "/dashboard/asistente/inicio" : "/dashboard/asistente");

  // Aquí ya solo llega quien no opera casos (cliente): su panel de cuenta y membresía.
  return (
    <div className="flex flex-col w-full h-full items-center justify-center bg-gray-100 dark:bg-gray-900">
      <Navs userData={user.data} puedeOperar={false} esDoctor={false} puedeConfigurar={false} />
    </div>
  );
}
