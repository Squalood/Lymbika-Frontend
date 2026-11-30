import Link from "next/link";
import {
  Activity, Ambulance, Baby, Bandage, Bone, Brain, ClipboardCheck, Droplet, Heart,
  HeartHandshake, HeartPulse, Hospital, LucideIcon, Microscope, Pill, Ribbon, Route,
  ScanHeart, Scissors, Sparkles, Stethoscope, Syringe, UserRound, Venus,
} from "lucide-react";
import type { ClinicaNuevaType, EstiloTarjeta, IconoTarifa, PaqueteType } from "@/types/clinic";
import ClinicSection from "@/components/features/clinics/clinic-section";
import {
  mensualidadDe, pesos, plantilla, precioDe, rutaProcedimiento, serviciosSinTarjeta,
  tarjetasDeCatalogo, tienePrecio, tituloDeTarjeta,
} from "@/lib/clinic-catalog";

/** Enum `service_rate.icono` de Strapi → ícono de lucide. */
const ICONOS: Record<IconoTarifa, LucideIcon> = {
  Stethoscope, UserRound, Droplet, Activity, Heart, HeartPulse, HeartHandshake, Route,
  Syringe, Microscope, ClipboardCheck, Pill, Ambulance, Hospital, Scissors, Bandage,
  Baby, Brain, Bone, ScanHeart, Venus, Ribbon, Sparkles,
};

/** Tres estilos que se alternan para que el catálogo no se vea plano. */
const ESTILOS: Record<EstiloTarjeta, { tarjeta: string; icono: string; tag: string; suave: string; detalle: string }> = {
  claro: {
    tarjeta: "border-[#DCE5F7] bg-white text-navy",
    icono: "bg-primary/10 text-primary",
    tag: "bg-primary/10 text-primary",
    suave: "text-muted-foreground",
    detalle: "text-primary",
  },
  tinte: {
    tarjeta: "border-primary/15 bg-[#EAF1FF] text-navy",
    icono: "bg-white text-primary",
    tag: "bg-white text-primary",
    suave: "text-muted-foreground",
    detalle: "text-primary",
  },
  oscuro: {
    tarjeta: "border-transparent bg-gradient-to-br from-navy to-primary text-white shadow-[0_12px_28px_rgba(14,24,64,.25)]",
    icono: "bg-white/15 text-white",
    tag: "bg-white/15 text-white",
    suave: "text-[#DCE6FF]",
    detalle: "text-[#DCE6FF]",
  },
};

type Textos = { paquetes: string; otros: string; cotizar: string; oMensual: string };

function Tarjeta({ paquete, textos }: { paquete: PaqueteType; textos: Textos }) {
  const e = ESTILOS[paquete.estiloTarjeta ?? "claro"] ?? ESTILOS.claro;
  const Icono = ICONOS[paquete.icono ?? "Stethoscope"] ?? Stethoscope;
  const mensual = mensualidadDe(paquete);
  const href = rutaProcedimiento(paquete.medical_service!, paquete.id);
  const clase = `flex h-full flex-col gap-1.5 rounded-[20px] border p-3.5 shadow-[0_4px_14px_rgba(30,50,120,.08)] md:p-[18px] ${e.tarjeta}`;

  const contenido = (
    <>
      <span className={`mb-1 grid size-[38px] place-items-center rounded-xl ${e.icono}`}>
        <Icono className="size-5" aria-hidden />
      </span>
      <span
        className={`self-start rounded-lg px-2 py-1 text-xs font-extrabold ${e.tag} ${paquete.badgePrestigio ? "" : "invisible"}`}
      >
        {paquete.badgePrestigio || "·"}
      </span>
      <b className="text-[15.5px] font-bold leading-tight">{tituloDeTarjeta(paquete)}</b>
      {paquete.descripcion && <small className={`text-[12.5px] leading-snug ${e.suave}`}>{paquete.descripcion}</small>}
      <span className="mt-auto pt-1 text-xl font-extrabold tracking-tight">
        {tienePrecio(paquete) ? pesos(precioDe(paquete)) : paquete.textoSinPrecio || textos.cotizar}
        {tienePrecio(paquete) && paquete.periodo && (
          <small className={`ml-1 text-sm font-medium tracking-normal ${e.suave}`}>{paquete.periodo}</small>
        )}
      </span>
      {paquete.detallePrecio && <span className={`text-xs font-medium ${e.detalle}`}>{paquete.detallePrecio}</span>}
      {mensual && (
        <span className={`text-xs font-medium ${e.suave}`}>
          {plantilla(textos.oMensual, { monto: pesos(mensual.monthly) })}
        </span>
      )}
    </>
  );

  // Sin especialidad el servicio no tiene página: la tarjeta informa pero no enlaza.
  if (!href) return <div className={clase}>{contenido}</div>;
  return (
    <Link href={href} className={`${clase} transition-transform hover:-translate-y-0.5`}>
      {contenido}
    </Link>
  );
}

/** Tarjetas de paquetes + enlaces a los servicios que no tienen tarjeta. Todo enlaza a /specialty. */
export default function Catalogo({ clinica, textos }: { clinica: ClinicaNuevaType; textos: Textos }) {
  const tarjetas = tarjetasDeCatalogo(clinica);
  if (tarjetas.length === 0) return null;
  const otros = serviciosSinTarjeta(clinica, tarjetas).flatMap((g) => {
    const href = rutaProcedimiento(g.servicio);
    return href ? [{ nombre: g.servicio.name, href }] : [];
  });

  return (
    <ClinicSection titulo={textos.paquetes} id="paquetes">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        {tarjetas.map((p) => (
          <Tarjeta key={p.id} paquete={p} textos={textos} />
        ))}
      </div>
      {otros.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>{textos.otros}:</span>
          {otros.map((o) => (
            <Link key={o.href} href={o.href} className="font-semibold text-primary hover:underline">
              {o.nombre} ›
            </Link>
          ))}
        </p>
      )}
    </ClinicSection>
  );
}
