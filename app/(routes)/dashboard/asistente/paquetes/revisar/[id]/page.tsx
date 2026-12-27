import type { Metadata } from "next";
import NoDisponible from "../../components/no-disponible";
import RevisarPaquete from "../../components/revisar-paquete";
import { miPerfil, verPaquete, verPermisosCostos } from "../../acciones";

export const metadata: Metadata = { title: "Revisar paquete de cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Pantalla del equipo y de dirección (26-dic-2026): se llega desde la tarea «Paquete de …» o
 * «Decisión de precio». Qué ve y qué puede hacer cada quien lo decide Strapi.
 */
export default async function RevisarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [perfil, f] = await Promise.all([miPerfil(), verPaquete(id)]);
  if (!perfil.ok) return <NoDisponible titulo="Revisar paquete" error={perfil.error} />;
  if (!perfil.data.equipo) return <p className="mx-auto max-w-3xl px-1 py-6 text-sm text-slate-600">Esta pantalla es del equipo de Lymbika y de dirección.</p>;
  if (!f.ok) return <p className="mx-auto max-w-3xl px-1 py-6 text-sm text-slate-600">{f.error}</p>;
  // Solo dirección (permiso de publicar) ve y cambia quién más captura costos.
  const autorizados = f.data.permisos?.publicar ? await verPermisosCostos() : null;
  return <RevisarPaquete ficha={f.data} autorizados={autorizados?.ok ? autorizados.data : null} />;
}
