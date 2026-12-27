import type { Metadata } from "next";
import NoDisponible from "./components/no-disponible";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import ArmarPaquete from "./components/armar-paquete";
import { miPerfil, misPaquetes, opciones, verPlantilla } from "./acciones";

export const metadata: Metadata = { title: "Paquetes de cirugía | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ESTADO = { borrador: "Borrador", en_revision: "En revisión", aprobado: "Aprobado", rechazado: "Con observaciones" } as const;
const pesos = (n: number | null | undefined) => (n == null ? null : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));

/**
 * Paquetes de cirugía del cirujano (26-dic-2026). Solo el perfil cirujano ve paquetes completos;
 * el general y el especialista ven por qué no. Los paquetes ya existen en la página: aquí se arma
 * su ficha interna (no se capturan otra vez).
 */
export default async function PaquetesPage() {
  const perfil = await miPerfil();
  if (!perfil.ok) return <NoDisponible titulo="Paquetes de cirugía" error={perfil.error} />;
  if (perfil.data.perfil !== "cirujano") {
    return (
      <div className="mx-auto max-w-xl space-y-3 px-1 py-6">
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443]">Paquetes de cirugía</h1>
        <p className="text-sm text-slate-600">
          Los paquetes completos son para cirujanos. Si operas y no ves tus paquetes, pide a dirección que revise tu perfil.
        </p>
      </div>
    );
  }
  const [lista, ops] = await Promise.all([misPaquetes(), opciones()]);
  const plantilla = ops.ok && ops.data[0] ? await verPlantilla(ops.data[0].cirugia.slug) : null;
  const mios = lista.ok ? lista.data : [];
  return (
    <div className="space-y-8">
      {mios.some((f) => !f.esPlantilla) && (
        <div className="mx-auto max-w-xl">
          <Link href="/dashboard/asistente/paquetes/preparar" className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2459E8] text-sm font-semibold text-white hover:bg-[#1d4ac4]">
            Preparar cirugía
          </Link>
        </div>
      )}
      {mios.length > 0 && (
        <section className="mx-auto max-w-xl" aria-labelledby="mis-paquetes">
          <h2 id="mis-paquetes" className="mb-2 px-1 text-[13px] font-semibold text-slate-500">Tus paquetes</h2>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {mios.map((f) => (
              <li key={f.documentId}>
                <Link href={`/dashboard/asistente/paquetes/${f.documentId}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm text-[#102443]">{f.publicado?.paquete ?? f.nombre ?? f.cirugia?.nombre}</b>
                    <span className="block text-xs text-slate-500">{[f.cirugia?.nombre, pesos(f.publicado?.precio), ESTADO[f.estado]].filter(Boolean).join(" · ")}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ops.ok ? <ArmarPaquete opciones={ops.data} ficha={null} plantilla={plantilla?.ok ? plantilla.data : null} /> : <p className="text-sm text-red-700">{ops.error}</p>}
    </div>
  );
}
