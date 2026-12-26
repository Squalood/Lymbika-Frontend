"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Barra fija del celular («Cotizar mi cirugía»). Se oculta mientras el cotizador de la portada
 * está en pantalla: antes lo tapaba (el selector de cirugía quedaba debajo de la barra). Sin JS o
 * si el navegador no tiene IntersectionObserver, se queda visible como antes.
 */
export default function BarraMovil({ objetivo = "cotizador-inicio" }: { objetivo?: string }) {
  const [oculta, setOculta] = useState(false);
  useEffect(() => {
    const el = document.getElementById(objetivo);
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOculta(e.isIntersecting), { rootMargin: "0px 0px -80px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [objetivo]);

  return (
    // A la derecha quedan libres los botones flotantes globales (WhatsApp y el recomendador).
    <div
      aria-hidden={oculta}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 py-3 pl-4 pr-20 backdrop-blur transition-transform duration-300 motion-reduce:transition-none sm:hidden",
        oculta && "pointer-events-none translate-y-full"
      )}
    >
      <Link href="/case/start" tabIndex={oculta ? -1 : undefined} className="flex w-full items-center justify-center rounded-full bg-navy py-3 text-sm font-semibold text-white">
        Cotizar mi cirugía
      </Link>
    </div>
  );
}
