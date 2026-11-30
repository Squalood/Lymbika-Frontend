import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { verificarAcceso } from "@/app/data/services/case-admin-service";
import Navs from "./components/navs";

export default async function DashboardLayout() {
  // Strapi decide quién opera casos: los roles con permiso para leerlos.
  const [user, acceso] = await Promise.all([getUserMeLoader(), verificarAcceso()]);

  // Configuración del equipo: solo dirección (Dr. Parra y Dra. Calleros). Strapi
  // lo vuelve a verificar en cada lectura y escritura.
  const nivel = (user.data as { nivelEquipo?: string | null } | null)?.nivelEquipo;
  const puedeConfigurar = acceso === "ok" && (nivel === "direccion" || nivel === "direccion_medica");

  return (
    <div className="flex flex-col w-full h-full items-center justify-center bg-gray-100 dark:bg-gray-900">
      <Navs userData={user.data} puedeOperar={acceso === "ok"} puedeConfigurar={puedeConfigurar} />
    </div>
  );
}
