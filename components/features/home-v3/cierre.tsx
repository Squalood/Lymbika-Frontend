"use client";

import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { useSeleccion } from "@/hooks/use-seleccion";
import { medir } from "@/lib/embudo";
import { NOMBRE_CIUDAD, rutaCotizar } from "@/lib/hospitales-red";
import { whatsappLink } from "@/lib/site-config";
import BarraMovil from "./barra-movil";

/**
 * Continuidad: retomar lo que se estaba cotizando en esta visita o recuperar una cotización. La
 * página nunca busca casos por teléfono (cualquiera vería los de otro): por WhatsApp, el número
 * comprueba quién es.
 */
export default function Cierre({ whatsapp }: { whatsapp: string }) {
  const seleccion = useSeleccion();
  return (
    <>
      <section id="mi-caso" className="mx-auto max-w-6xl scroll-mt-4 px-5 pb-6 sm:pb-20" aria-labelledby="mi-caso-titulo">
        <div className="rounded-3xl bg-slate-50 p-5 text-navy sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8">
          <div>
            <h2 id="mi-caso-titulo" className="text-2xl font-bold">¿Ya empezaste con nosotros?</h2>
            <p className="mt-1 text-sm text-slate-700 sm:text-base">En el enlace de tu caso ves tu cotización, tus pagos y subes estudios. Si no lo encuentras, te lo mandamos.</p>
          </div>
          <div className="mt-4 grid shrink-0 gap-2 sm:mt-0">
            {seleccion && (
              <Link href={rutaCotizar({ servicio: seleccion.servicio, hospital: seleccion.hospital, ciudad: seleccion.ciudad })} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-center text-sm font-semibold text-white">
                Seguir con {seleccion.nombre}, {seleccion.hospital ?? NOMBRE_CIUDAD[seleccion.ciudad]} <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </Link>
            )}
            <a
              href={whatsappLink(whatsapp, "Hola, vengo de lymbika.com (inicio), ya tengo una cotización con Lymbika y quiero recuperarla.")}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => medir({ tipo: "acceso", destino: "orientacion", resultado: "whatsapp_inicio_cierre" })}
              className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary/30 bg-white px-5 font-semibold text-primary"
            >
              <MessageCircle className="h-5 w-5" aria-hidden /> Recuperar mi cotización
            </a>
          </div>
        </div>
      </section>
      <BarraMovil whatsapp={whatsapp} />
    </>
  );
}
