import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { miPractica } from "../consulta/acciones";
import { miCuenta } from "../medico/cuenta/acciones";
import { conPrecioPublicado } from "../medico/cuenta/caratula-servidor";
import MiCuenta from "./mi-cuenta";

export const metadata: Metadata = { title: "Mi cuenta | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Semana, historial y lugares del médico general (30-dic-2026). Solo la ve él: Strapi lo exige. */
export default async function MiCuentaPage() {
  const [r, practica] = await Promise.all([miCuenta(), miPractica()]);
  const slug = (practica.ok && practica.data?.doctor?.slug) || null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/dashboard/asistente/inicio" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#2459E8]"><ChevronLeft className="h-4 w-4" /> Inicio</Link>
      <header>
        <h1 className="text-[1.45rem] font-semibold tracking-tight text-[#102443]">Mi cuenta</h1>
        <p className="text-sm text-slate-500">Solo la ves tú. Ni dirección ni el equipo tienen acceso.</p>
      </header>
      {r.ok ? <MiCuenta inicial={conPrecioPublicado(r.data, slug)} /> : <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{r.error}</p>}
    </div>
  );
}
