"use client";

import * as gtag from "@/lib/gtag";
import { BOTON } from "@/components/features/clinics/clinic-buttons";
import {
  enlaceWhatsapp, mensualidadDe, pesos, plantilla, precioDe, tienePrecio, tituloDePaquete, whatsappDe,
} from "@/lib/clinic-catalog";
import { usePaquete } from "./paquete-context";

type Textos = {
  precioTotal: string;
  oDesdeMensual: string;
  sinPrecio: string;
  respuestaRapida: string;
  apartar: string;
  agendar: string;
  saberMas: string;
  mensajeApartar: string;
  mensajeSinPrecio: string;
};

/**
 * Barra fija al pie con el precio del paquete elegido y el botón de WhatsApp.
 * El mensaje ya lleva paquete, precio y hospital para que el agente no tenga
 * que preguntar. El número y el nombre son los de la clínica del paquete
 * elegido (con varias clínicas, cada paquete escribe a la suya).
 */
export default function BarraPrecio({
  textos,
  procedimiento,
  tipo,
  whatsappGlobal,
}: {
  textos: Textos;
  procedimiento: string;
  tipo: "consultation" | "procedure" | "study";
  /** Número de site-config, por si la clínica no tiene WhatsApp propio. */
  whatsappGlobal: string;
}) {
  const { paquete, hospital } = usePaquete();
  const clinica = paquete.clinic?.title?.trim() ?? "Lymbika";
  const whatsapp = whatsappDe(paquete.clinic, whatsappGlobal);
  const conPrecio = tienePrecio(paquete);
  const precio = precioDe(paquete);
  const mensual = mensualidadDe(paquete);

  const mensaje = conPrecio
    ? plantilla(textos.mensajeApartar, {
        paquete: tituloDePaquete(paquete),
        procedimiento,
        clinica,
        precio: ` · ${pesos(precio)}${paquete.periodo ? ` ${paquete.periodo}` : ""}`,
        hospital: hospital ? ` · Hospital: ${hospital}` : "",
      })
    : plantilla(textos.mensajeSinPrecio, { procedimiento, clinica });

  const boton = !conPrecio ? textos.saberMas : tipo === "consultation" ? textos.agendar : textos.apartar;
  const detalle = !conPrecio
    ? paquete.detallePrecio || textos.respuestaRapida
    : mensual
      ? plantilla(textos.oDesdeMensual, { monto: pesos(mensual.monthly) })
      : paquete.detallePrecio || textos.precioTotal;

  return (
    <div className="sticky bottom-3 z-20 mt-6 flex items-center gap-2.5 rounded-[22px] border border-[#DCE5F7] bg-white py-2 pl-4 pr-2 shadow-[0_10px_30px_rgba(30,50,120,.12)] md:ml-auto md:max-w-[560px]">
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <b className="text-[19px] font-extrabold text-navy">
          {conPrecio ? pesos(precio) : paquete.textoSinPrecio || textos.sinPrecio}
          {conPrecio && paquete.periodo && (
            <small className="ml-1 text-xs font-medium text-muted-foreground">{paquete.periodo}</small>
          )}
        </b>
        <small className="truncate text-xs text-muted-foreground">{detalle}</small>
      </span>
      <a
        href={enlaceWhatsapp(whatsapp, mensaje)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          gtag.event({ action: "clinica_apartar", category: "clinica", label: `${procedimiento} · ${tituloDePaquete(paquete)}` })
        }
        className={`${BOTON.whatsapp} shrink-0 px-4 text-[15px]`}
      >
        {boton}
      </a>
    </div>
  );
}
