import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { misCitas } from "@/app/data/services/citas-service";
import { hoyEn } from "@/lib/citas";
import { getSiteConfig } from "@/lib/strapi/pages";
import MisCitas from "./mis-citas";

export const metadata: Metadata = { title: "Mis citas | Lymbika" };
export const dynamic = "force-dynamic";

/** Citas que el paciente apartó con su cuenta o guardó en ella (dic-2026, Adrián). */
export default async function MisCitasPage() {
  const [r, sitio] = await Promise.all([misCitas(), getSiteConfig()]);
  if (r.estado === "sin-sesion") redirect("/signin?callbackUrl=/dashboard/citas");
  const citas = r.estado === "ok" ? r.citas : [];
  // La de hoy sigue en próximas todo el día, para quien va en camino.
  const esProxima = (c: (typeof citas)[number]) => (c.estado === "apartada" || c.estado === "confirmada") && c.fecha >= hoyEn(c.zona);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <Link href="/dashboard" className="text-sm font-semibold text-primary hover:underline">
        ← Mi cuenta
      </Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy">Mis citas</h1>
      {r.estado === "error" ? (
        <div role="alert" className="mt-6 rounded-3xl border bg-white p-6">
          <p className="font-semibold text-navy">No pudimos cargar tus citas. Siguen guardadas; intenta de nuevo en unos segundos.</p>
          <a href="/dashboard/citas" className="mt-2 inline-block font-semibold text-primary underline">
            Intentar de nuevo
          </a>
        </div>
      ) : (
        <MisCitas proximas={citas.filter(esProxima).reverse()} anteriores={citas.filter((c) => !esProxima(c))} whatsapp={sitio.whatsappNumber} />
      )}
    </main>
  );
}
