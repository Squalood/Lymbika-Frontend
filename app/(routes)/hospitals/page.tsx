import type { Metadata } from "next";
import Link from "next/link";
import HospitalsSection from "@/components/features/hospitals/hospitals-section";
import ComparaCirugia from "@/components/features/hospitals/compara-cirugia";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { nombreSencillo } from "@/lib/case/buscar-procedimiento";
import { getDirectorioHospitales, nombreCiudad } from "@/lib/hospitales-directorio";
import { SITE_URL } from "@/lib/seo";
import { getProcedimientosCaso } from "@/lib/strapi/opciones-caso";

export const metadata: Metadata = {
  title: "Hospitales en Ciudad Juárez y Delicias | Lymbika Healthcare",
  description: "Compara hospitales de la red Lymbika en Ciudad Juárez y Delicias: ubicación, cirugías con precio publicado y cotización con la sede que elijas.",
  alternates: { canonical: "/hospitals" },
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Directorio: elegir sede, o comparar el precio de una cirugía entre sedes (`?servicio=`). */
export default async function Page({ searchParams }: Props) {
  const { servicio } = await searchParams;
  const [hospitales, procedimientos] = await Promise.all([getDirectorioHospitales(), getProcedimientosCaso()]);
  const elegida = procedimientos.find((p) => p.slug === servicio) ?? null;
  const conSede = new Set(hospitales.flatMap((h) => h.cirugias.map((c) => c.slug)));
  const opciones = procedimientos.filter((p) => conSede.has(p.slug)).map((p) => {
    const sencillo = nombreSencillo(p);
    return { slug: p.slug, nombre: sencillo === p.nombre ? p.nombre : `${sencillo} · ${p.nombre}` };
  });
  const datos = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Hospitales de la red Lymbika",
    itemListElement: hospitales.map((h, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "Hospital",
        name: h.nombre,
        ...(h.unidad && { url: SITE_URL + h.unidad }),
        address: { "@type": "PostalAddress", ...(h.direccion && { streetAddress: h.direccion }), addressLocality: nombreCiudad(h), addressRegion: "Chihuahua", addressCountry: "MX" },
      },
    })),
  };

  return (
    <main className="bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }} />
      <header style={FONDO_RED} className="text-white">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:py-14">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">¿Dónde quieres atenderte?</h1>
          <p className="mt-2 max-w-2xl text-blue-50 sm:text-lg">Conoce cada sede o elige tu cirugía y compara su precio entre hospitales.</p>
          <ComparaCirugia opciones={opciones} elegida={elegida?.slug ?? null} />
          <nav aria-label="Ciudad" className="mt-4 flex gap-2 text-sm font-semibold">
            <a href="#juarez" className="flex min-h-11 items-center rounded-full bg-white/15 px-4 hover:bg-white/25">Ciudad Juárez</a>
            <a href="#delicias" className="flex min-h-11 items-center rounded-full bg-white/15 px-4 hover:bg-white/25">Delicias</a>
          </nav>
        </div>
      </header>
      <HospitalsSection hospitales={hospitales} servicio={elegida?.slug ?? null} />
      <p className="mx-auto max-w-6xl px-5 pb-12 text-sm text-slate-600">
        Los precios son de referencia, en pesos, y se confirman en la valoración. ¿Prefieres que te orientemos?{" "}
        <Link href="/#asistente" className="font-semibold text-primary underline-offset-4 hover:underline">Cuéntanos qué necesitas</Link>
      </p>
    </main>
  );
}
