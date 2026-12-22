import Image from "next/image";
import { Camera, Store, Truck } from "lucide-react";
import { SearchGeneral } from "@/components/search-general";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { whatsappLink } from "@/lib/site-config";
import type { SearchableType } from "@/types/search";

// La barra de la tienda solo busca productos y doctores.
const TIPOS_BUSQUEDA: SearchableType[] = ["product", "doctor"];

type PortadaTiendaProps = {
  whatsapp: string;
  /** Del `hero` de la entrada «farmacia» de pages en Strapi; vacíos, el texto de aquí. */
  titulo?: string;
  descripcion?: string;
  foto?: string;
};

/** Inicio corto: buscar o mandar la receta, y los productos asoman en la primera pantalla. */
export default function PortadaTienda({ whatsapp, titulo, descripcion, foto }: PortadaTiendaProps) {
  return (
    <section className="relative z-10 text-white" style={FONDO_RED}>
      {foto && <Image src={foto} alt="" fill priority sizes="100vw" className="object-cover opacity-15" />}
      <div className="relative mx-auto max-w-6xl px-5 pb-7 pt-7 sm:pb-12 sm:pt-12">
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{titulo?.trim() || "¿Qué necesitas de la farmacia?"}</h1>
        <p className="mt-2 text-blue-100 sm:text-lg">{descripcion?.trim() || "Más de 2,000 productos. Pide en línea y paga con tarjeta."}</p>
        <div className="mt-5 max-w-2xl text-navy">
          <SearchGeneral include={TIPOS_BUSQUEDA} placeholder="Busca por nombre o sal, ej. paracetamol" />
        </div>
        <a
          href={whatsappLink(whatsapp, "Hola, quiero cotizar mi receta. Les mando la foto.")}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#c8f031] px-6 font-semibold text-navy hover:brightness-95 sm:w-fit"
        >
          <Camera className="h-5 w-5" aria-hidden /> Cotizar con foto de mi receta
        </a>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-blue-50">
          <li className="flex items-center gap-1.5"><Store className="h-4 w-4 text-[#c8f031]" aria-hidden /> Recoge en farmacia</li>
          <li className="flex items-center gap-1.5"><Truck className="h-4 w-4 text-[#c8f031]" aria-hidden /> Envío a domicilio</li>
        </ul>
      </div>
    </section>
  );
}
