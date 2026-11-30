import { getAuthToken } from "./get-token";
import type { ConfiguracionOperacion } from "@/types/configuracion";

export type CargaConfiguracion =
  | { estado: "ok"; data: ConfiguracionOperacion }
  | { estado: "sin-sesion" }
  | { estado: "sin-permiso" }
  | { estado: "error" };

/**
 * Datos de /dashboard/configuracion (Strapi: GET /api/operacion/configuracion
 * con la sesión del usuario). Strapi decide quién entra: solo nivelEquipo
 * direccion o direccion_medica; a cualquier otro le responde 403. Nunca lanza:
 * si Strapi falla, la página muestra un aviso en vez de dar 500.
 */
export async function cargarConfiguracion(): Promise<CargaConfiguracion> {
  const token = await getAuthToken();
  if (!token) return { estado: "sin-sesion" };
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/operacion/configuracion`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 401) return { estado: "sin-sesion" };
    if (res.status === 403) return { estado: "sin-permiso" };
    if (!res.ok) {
      console.error("[configuracion] /operacion/configuracion respondió", res.status);
      return { estado: "error" };
    }
    const json = await res.json();
    if (!json?.data || !Array.isArray(json.data.equipo)) {
      console.error("[configuracion] respuesta inesperada de /operacion/configuracion");
      return { estado: "error" };
    }
    return { estado: "ok", data: json.data as ConfiguracionOperacion };
  } catch (e) {
    console.error("[configuracion] /operacion/configuracion falló", e);
    return { estado: "error" };
  }
}
