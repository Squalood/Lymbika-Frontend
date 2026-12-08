import { getAuthToken } from "./get-token";
import type { Aprendizaje, ConfiguracionOperacion, DatosAprendizajes, DatosContexto, DatosSemana, ResumenMejoras } from "@/types/configuracion";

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

/**
 * Aprendizajes del asistente para la pestaña de Configuración (solo
 * dirección: Strapi responde 403 a los demás) y el último resumen de mejoras
 * del viernes que le llegó a quien entra. Nunca lanza: null si falla o si el
 * backend aún no tiene la ruta, y la pestaña lo avisa.
 */
export async function cargarAprendizajes(): Promise<DatosAprendizajes | null> {
  const token = await getAuthToken();
  if (!token) return null;
  const base = process.env.NEXT_PUBLIC_BACKEND_URL;
  const pedir = (ruta: string) =>
    fetch(`${base}/api${ruta}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  try {
    const [lista, entregas] = await Promise.all([pedir("/aprendizajes"), pedir("/entregas?tipo=mejoras").catch(() => null)]);
    if (!lista.ok) {
      if (lista.status !== 404) console.error("[configuracion] /aprendizajes respondió", lista.status);
      return null;
    }
    const json = await lista.json();
    if (!Array.isArray(json?.data)) return null;
    let resumen: ResumenMejoras | null = null;
    if (entregas?.ok) {
      const e = (await entregas.json())?.data?.[0];
      const c = e?.contenido;
      if (c && Array.isArray(c.items)) {
        resumen = {
          fecha: String(e.fecha ?? ""),
          items: c.items,
          notas: Array.isArray(c.notas) ? c.notas : [],
          aprobarConUnClic: Array.isArray(c.datos?.aprobarConUnClic) ? c.datos.aprobarConUnClic : [],
          necesitanCodigo: Array.isArray(c.datos?.necesitanCodigo) ? c.datos.necesitanCodigo : [],
          preguntasSinRespuesta: Array.isArray(c.datos?.preguntasSinRespuesta) ? c.datos.preguntasSinRespuesta : [],
        };
      }
    }
    return {
      lista: json.data as Aprendizaje[],
      aprobados: Number(json.meta?.aprobados ?? 0),
      maximo: Number(json.meta?.maximo ?? 40),
      resumen,
    };
  } catch (e) {
    console.error("[configuracion] /aprendizajes falló", e);
    return null;
  }
}

/**
 * Contexto de empresa para la pestaña de Configuración (solo dirección;
 * Strapi responde 403 a los demás). Con `version`, esa versión en vez de la
 * vigente. Nunca lanza: null si falla o si el backend aún no tiene la ruta.
 */
export async function cargarContexto(version?: number): Promise<DatosContexto | null> {
  const token = await getAuthToken();
  if (!token) return null;
  try {
    const q = version ? `?version=${encodeURIComponent(String(version))}` : "";
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/contexto-empresa${q}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      if (res.status !== 404) console.error("[configuracion] /contexto-empresa respondió", res.status);
      return null;
    }
    const json = await res.json();
    return json?.data && Array.isArray(json.data.versiones) ? (json.data as DatosContexto) : null;
  } catch (e) {
    console.error("[configuracion] /contexto-empresa falló", e);
    return null;
  }
}

/**
 * Reparto del lunes y propuestas del viernes (solo dirección; Strapi
 * responde 403 a los demás). Nunca lanza: null si falla o si el backend aún
 * no tiene la ruta.
 */
export async function cargarSemana(): Promise<DatosSemana | null> {
  const token = await getAuthToken();
  if (!token) return null;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/operacion/semana`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      if (res.status !== 404) console.error("[configuracion] /operacion/semana respondió", res.status);
      return null;
    }
    const json = await res.json();
    return json?.data && Array.isArray(json.data.equipo) ? (json.data as DatosSemana) : null;
  } catch (e) {
    console.error("[configuracion] /operacion/semana falló", e);
    return null;
  }
}
