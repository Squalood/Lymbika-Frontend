import Image from "next/image";
import { Building2, MapPin } from "lucide-react";
import { formatPrice } from "@/lib/format-price";
import { nombreCiudad, type FichaHospital } from "@/lib/hospitales-directorio";
import AccionesHospital from "./acciones-hospital";

/** Ficha comercial: foto, sede, tarifas publicadas y acciones. Sin estrellas ni nivel. */
export default function TarjetaHospital({ hospital: h, servicio, nivel = "h3", ejemplos = 3 }: { hospital: FichaHospital; servicio?: string | null; nivel?: "h3" | "h4"; ejemplos?: number }) {
  const Titulo = nivel;
  const pedida = servicio ? h.cirugias.find((c) => c.slug === servicio) : null;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl border bg-white">
      <div className="relative aspect-[2/1] bg-navy sm:aspect-[16/9]">
        {h.foto ? (
          <Image src={h.foto} alt={`Hospital ${h.nombre.replace(/^Hospital /, "")}, ${nombreCiudad(h)}`} fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        ) : (
          <Building2 className="absolute inset-0 m-auto h-10 w-10 text-white/70" aria-hidden />
        )}
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Titulo className="text-lg font-bold leading-tight text-navy">{h.nombre}</Titulo>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {[h.direccion, nombreCiudad(h)].filter(Boolean).join(", ")}
        </p>
        {servicio ? (
          <p className="mt-3 text-sm font-semibold text-navy">{pedida ? `${pedida.nombre}: ${pedida.desde ? "desde " : ""}${formatPrice(pedida.precio, 0)}` : "Precio por confirmar para tu cirugía"}</p>
        ) : h.cirugias.length > 0 ? (
          <>
            <p className="mt-3 text-sm font-semibold text-navy">
              {h.cirugias.length} {h.cirugias.length === 1 ? "cirugía con precio publicado" : "cirugías con precio publicado"}
            </p>
            {ejemplos > 0 && (
              <ul className="mt-1.5 space-y-1 text-sm text-slate-600">
                {h.cirugias.slice(0, ejemplos).map((c) => (
                  <li key={c.slug} className="flex justify-between gap-3">
                    <span className="truncate">{c.nombre}</span>
                    <span className="shrink-0 font-medium text-navy">{c.desde && "desde "}{formatPrice(c.precio, 0)}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-600">Precio por confirmar: un coordinador te cotiza por escrito.</p>
        )}
        <div className="mt-auto pt-4">
          <AccionesHospital nombre={h.nombre} ciudad={h.ciudad} unidad={h.unidad} servicio={servicio} />
        </div>
      </div>
    </article>
  );
}
