import Link from "next/link";
import { whatsappLink } from "@/lib/site-config";
import { PACIENTES_ATENDIDOS } from "./contenido";

/** Llamado final, más la barra fija del celular (sin JS: solo enlaces). */
export default function Cierre({ whatsapp }: { whatsapp: string }) {
  const wa = whatsappLink(whatsapp, "Hola, quiero cotizar mi cirugía.");
  return (
    <>
      <section className="px-5 pb-28 pt-6 sm:pb-20">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1f4fd8] to-navy px-6 py-12 text-center text-white sm:px-12">
          <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#c8f031]/15 blur-3xl" aria-hidden />
          <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">
            Más de {PACIENTES_ATENDIDOS} pacientes ya confiaron en Lymbika
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-blue-100">
            Cuéntanos qué te indicaron. Te respondemos con opciones, precio y el siguiente paso.
          </p>
          <div className="relative mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/case/start" className="rounded-full bg-[#c8f031] px-6 py-3.5 font-semibold text-navy hover:brightness-95">
              Cotizar mi cirugía
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-white/30 px-6 py-3.5 font-semibold text-white hover:bg-white/10"
            >
              Escribir por WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Celular: barra fija a la izquierda; a la derecha quedan libres los botones flotantes
          globales (WhatsApp a 24 px y el recomendador a 84 px del borde inferior, 12 px a la derecha). */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 py-3 pl-4 pr-20 backdrop-blur sm:hidden">
        <Link
          href="/case/start"
          className="flex w-full items-center justify-center rounded-full bg-navy py-3 text-sm font-semibold text-white"
        >
          Cotizar mi cirugía
        </Link>
      </div>
    </>
  );
}
