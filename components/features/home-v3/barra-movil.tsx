"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { medir } from "@/lib/embudo";
import { whatsappLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

/**
 * Barra fija del celular («Cotizar mi cirugía»). Se oculta mientras el cotizador de la portada
 * está en pantalla: antes lo tapaba (el selector de cirugía quedaba debajo de la barra). Empieza
 * oculta para no asomarse encima del cotizador mientras carga.
 */
export default function BarraMovil({ whatsapp, objetivo = "cotizador-inicio" }: { whatsapp: string; objetivo?: string }) {
  const [oculta, setOculta] = useState(true);
  useEffect(() => {
    const el = document.getElementById(objetivo);
    if (!el || typeof IntersectionObserver === "undefined") return;
    // También cede el paso al pie de página, para no taparlo.
    const visibles = new Set<Element>();
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => (e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target)));
      setOculta(visibles.size > 0);
    }, { rootMargin: "0px 0px -80px 0px" });
    io.observe(el);
    const pie = document.querySelector("footer");
    if (pie) io.observe(pie);
    return () => io.disconnect();
  }, [objetivo]);

  return (
    // Única acción flotante de la portada en celular: lleva también WhatsApp, y los botones
    // flotantes globales no salen aquí (27-dic-2026).
    <div
      aria-hidden={oculta}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 motion-reduce:transition-none sm:hidden",
        oculta && "pointer-events-none translate-y-full"
      )}
    >
      <div className="flex gap-2">
        <Link href="/case/start" tabIndex={oculta ? -1 : undefined} className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-[#c8f031] font-bold text-navy">
          Cotizar mi cirugía
        </Link>
        <a href={whatsappLink(whatsapp, "Hola, vengo de lymbika.com (inicio) y quiero información.")} target="_blank" rel="noopener noreferrer" onClick={() => medir({ tipo: "acceso", destino: "orientacion", resultado: "whatsapp_inicio_barra" })} tabIndex={oculta ? -1 : undefined} aria-label="Escribir por WhatsApp" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-300 text-navy">
          <MessageCircle className="h-5 w-5" aria-hidden />
        </a>
      </div>
    </div>
  );
}
