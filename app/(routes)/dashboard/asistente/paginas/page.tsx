import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { esSoloDoctor } from "@/app/data/services/case-admin-service";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import { resumenConteos } from "./acciones";
import PanelPaginas from "./panel-paginas";

export const metadata: Metadata = {
  title: "Páginas de las unidades | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente/paginas" },
};

export const dynamic = "force-dynamic";

/**
 * Cuánta gente entra a la página de cada unidad (y sus subsitios) y qué toca (dic-2026, pedido
 * del Dr. Parra). Los totales los cuenta `public/unidades/farmacia-conteo.js`; Strapi decide
 * quién los ve.
 */
export default async function PaginasPage() {
  if (await esSoloDoctor()) redirect("/dashboard/asistente/consulta");
  const r = await resumenConteos(7);
  if (!r.ok) {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-2xl border bg-background p-6 text-center">
        <p className="text-lg font-semibold">Páginas de las unidades</p>
        <p className="text-sm text-muted-foreground">{r.error}</p>
        <Link href="/dashboard/asistente" className="text-sm text-primary underline underline-offset-4">Volver a Mi trabajo</Link>
      </div>
    );
  }
  const nombres = Object.fromEntries(Object.values(FARMACIAS).map((f) => [f.ruta.replace(/^\//, ""), `${f.nombre} · ${f.ciudad}`]));
  return <PanelPaginas inicial={r.data} nombres={nombres} />;
}
