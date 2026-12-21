import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgePercent, MessageCircle } from "lucide-react";
import { regaloAnual, textoPrueba } from "@/lib/membresia";
import { formatPrice } from "@/lib/format-price";
import { getPlanFarmacia, getSiteConfig } from "@/lib/strapi/pages";
import { getProductosPorSlug } from "@/lib/strapi/products";
import { strapiLista } from "@/lib/strapi/client";
import { anunciable } from "@/lib/unidades/pagina-farmacia";
import { whatsappLink } from "@/lib/site-config";
import type { CategoryType } from "@/types/category";
import PortadaTienda from "./components/portada-tienda";
import ArmaTuKit from "./components/arma-tu-kit";
import FilaProductos from "./components/fila-productos";
import { FILAS } from "./seleccion";

export const metadata: Metadata = {
  title: "Farmacia | Lymbika",
  description: "Encuentra medicamentos, suplementos y productos de cuidado personal. Compra en línea con entrega a domicilio.",
  alternates: { canonical: "/shop" },
};

/** Tienda: buscar o mandar la receta, categorías y productos; la membresía va después de comprar. */
export default async function Page() {
  const [config, planFarmacia, categorias, productos] = await Promise.all([
    getSiteConfig(),
    getPlanFarmacia(),
    strapiLista<CategoryType>("categories?fields[0]=categoryName&fields[1]=slug", "tienda/categorias"),
    getProductosPorSlug([...new Set(FILAS.flatMap((f) => f.slugs))]),
  ]);
  const porSlug = new Map(
    productos.filter((p) => anunciable(p) && p.price > 0 && p.images?.[0]?.url).map((p) => [p.slug, p])
  );

  // Medicamentos primero: Strapi las devuelve por fecha y abría con minisúper.
  const ordenadas = [...categorias].sort((a, b) => Number(b.slug === "medicamentos") - Number(a.slug === "medicamentos"));
  const mayorAhorro = Math.max(
    0,
    ...[...porSlug.values()].map((p) => (p.priceMember > 0 ? Math.round((1 - p.priceMember / p.price) * 100) : 0))
  );

  return (
    <main className="pb-12 sm:pb-20">
      <PortadaTienda whatsapp={config.whatsappNumber} />

      {categorias.length > 0 && (
        <nav aria-label="Categorías de la farmacia" className="border-b bg-slate-50">
          <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 [scrollbar-width:none] lg:flex-wrap">
            {ordenadas.map((c) => (
              <li key={c.id} className="shrink-0">
                <Link
                  href={`/category/${c.slug}`}
                  className="flex min-h-11 items-center rounded-full border bg-white px-4 text-sm font-semibold text-navy hover:border-primary hover:text-primary"
                >
                  {c.categoryName.trim()}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <ArmaTuKit />

      {FILAS.map((f) => (
        <FilaProductos
          key={f.titulo}
          titulo={f.titulo}
          detalle={f.detalle}
          categoria={f.categoria}
          productos={f.slugs.flatMap((s) => porSlug.get(s) ?? [])}
        />
      ))}

      <section className="mx-auto mt-12 grid max-w-6xl gap-4 px-5 sm:mt-16 md:grid-cols-2">
        <div className="flex flex-col items-start rounded-3xl bg-navy p-6 text-white sm:p-8">
          <BadgePercent className="h-8 w-8 text-[#c8f031]" aria-hidden />
          <h2 className="mt-3 text-2xl font-bold">¿Compras medicina cada mes?</h2>
          <p className="mt-2 text-blue-100">Con membresía pagas el precio menor que ves en cada producto{mayorAhorro > 0 && <>: hasta <strong className="text-[#c8f031]">{mayorAhorro}% menos</strong></>}.</p>
          {planFarmacia && (
            <p className="mt-3 text-lg font-bold">
              {textoPrueba(planFarmacia) && <span className="block text-[#c8f031]">{textoPrueba(planFarmacia)}</span>}
              {formatPrice(planFarmacia.priceP, 0)} por persona o {formatPrice(planFarmacia.priceF, 0)} por familia al mes
              {regaloAnual(planFarmacia, false) && <span className="block text-sm font-normal text-blue-100">Si pagas el año, {regaloAnual(planFarmacia, false)}.</span>}
            </p>
          )}
          <Link href="/membership" className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#c8f031] px-6 font-semibold text-navy hover:brightness-95">
            Ver membresías <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="flex flex-col items-start rounded-3xl border bg-slate-50 p-6 sm:p-8">
          <MessageCircle className="h-8 w-8 text-primary" aria-hidden />
          <h2 className="mt-3 text-2xl font-bold text-navy">¿No lo encuentras?</h2>
          <p className="mt-2 text-muted-foreground">Dinos qué buscas o mándanos tu receta y te cotizamos por WhatsApp.</p>
          <a
            href={whatsappLink(config.whatsappNumber, "Hola, busco un medicamento y no lo encuentro en la página.")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex min-h-12 items-center rounded-full bg-primary px-6 font-semibold text-white hover:brightness-110"
          >
            Preguntar por WhatsApp
          </a>
        </div>
      </section>
    </main>
  );
}
