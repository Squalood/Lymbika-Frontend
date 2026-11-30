import Image from "next/image";
import Link from "next/link";
import type { PaqueteType } from "@/types/clinic";
import type { Procedimiento } from "@/lib/clinic-catalog";
import { mensualidadDe, pesos, plantilla, precioDe, tienePrecio } from "@/lib/clinic-catalog";
import { imgUrl } from "@/lib/media";
import { BOTON } from "@/components/features/clinics/clinic-buttons";

type Textos = {
  desde: string;
  precioTotal: string;
  oDesdeMensual: string;
  sinPrecio: string;
  sinPrecioDetalle: string;
  verPaquetes: string;
  comoEmpezar: string;
};

/**
 * Precio del encabezado:
 * - sin ningún precio publicado → el texto del primer paquete ("Conoce más");
 * - si el primer paquete es recurrente → su precio con periodo ("$18,588 al mes");
 * - si no → "Desde" el más barato, con su mensualidad mínima si aplica.
 */
function titular(paquetes: PaqueteType[], t: Textos) {
  const primero = paquetes[0];
  const conPrecio = paquetes.filter(tienePrecio);
  if (conPrecio.length === 0) {
    return {
      precio: primero.textoSinPrecio || t.sinPrecio,
      detalle: primero.detallePrecio || t.sinPrecioDetalle,
    };
  }
  if (primero.periodo && tienePrecio(primero)) {
    return { precio: `${pesos(precioDe(primero))} ${primero.periodo}`, detalle: primero.detallePrecio };
  }
  const masBarato = conPrecio.reduce((a, b) => (precioDe(b) < precioDe(a) ? b : a));
  const mensual = mensualidadDe(masBarato);
  return {
    precio: plantilla(t.desde, { precio: pesos(precioDe(masBarato)) }),
    detalle: [t.precioTotal, mensual && plantilla(t.oDesdeMensual, { monto: pesos(mensual.monthly) })]
      .filter(Boolean)
      .join(" · "),
  };
}

export default function Hero({
  procedimiento,
  eyebrow,
  textos,
}: {
  procedimiento: Procedimiento;
  eyebrow: string;
  textos: Textos;
}) {
  const { servicio, paquetes } = procedimiento;
  const foto = servicio.landingHero?.hero_image?.url || servicio.image?.url;
  const parrafo = servicio.landingHero?.subtitle || servicio.description;
  const datos = (servicio.landingStat ?? []).filter((d) => d.number);
  const { precio, detalle } = titular(paquetes, textos);
  const sinPrecio = !paquetes.some(tienePrecio);

  return (
    <div className="overflow-hidden rounded-[28px] border border-[#D6E3FB] bg-gradient-to-br from-white to-[#EAF1FF] p-5 shadow-[0_8px_24px_rgba(14,24,64,.08)] md:grid md:grid-cols-[1.15fr_1fr] md:gap-10 md:p-10">
      {foto && (
        <div className="relative -mx-1.5 -mt-1.5 mb-4 h-[200px] overflow-hidden rounded-2xl md:order-2 md:m-0 md:h-full md:min-h-[320px]">
          <Image
            src={imgUrl(foto)}
            alt={servicio.name}
            fill
            priority
            sizes="(min-width: 768px) 45vw, 100vw"
            className="object-cover object-[50%_35%]"
          />
        </div>
      )}
      <div className="md:order-1 md:self-center">
        <span className="text-xs font-extrabold tracking-[0.1em] text-primary">{eyebrow}</span>
        <h1 className="mt-2 text-[29px] font-extrabold leading-[1.1] tracking-tight text-navy md:text-[42px]">
          {servicio.name}
        </h1>
        {parrafo && <p className="mt-2 text-base leading-relaxed text-muted-foreground">{parrafo}</p>}
        {datos.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {datos.slice(0, 3).map((d) => (
              <span key={d.id} className="flex flex-col rounded-2xl border border-[#D6E3FB] bg-white p-2.5 leading-tight">
                <b className="text-[15px] font-bold text-navy">{d.number}</b>
                <small className="text-[11.5px] text-muted-foreground">{d.label}</small>
              </span>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-col">
          <b className="text-[26px] font-extrabold tracking-tight text-navy">{precio}</b>
          {detalle && <span className="text-[13px] text-muted-foreground">{detalle}</span>}
        </div>
        <Link href="#paquetes" className={`${BOTON.primario} mt-3`}>
          {sinPrecio ? textos.comoEmpezar : textos.verPaquetes}
        </Link>
      </div>
    </div>
  );
}
