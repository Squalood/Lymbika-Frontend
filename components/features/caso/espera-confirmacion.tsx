"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** Cada cuánto vuelve a preguntar y cuántas veces (4 s × 30 = 2 min; el webhook suele tardar segundos). */
const CADA_MS = 4000;
const INTENTOS = 30;

/**
 * Vuelta de Stripe con `?pago=ok` antes de que llegue el webhook: «Mi caso» se refresca solo
 * (la página no usa caché) y cambia a «Primer pago recibido» sin que el paciente recargue.
 */
export function EsperaConfirmacion() {
  const router = useRouter();
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (intento >= INTENTOS) return;
    const t = window.setTimeout(() => {
      router.refresh();
      setIntento((n) => n + 1);
    }, CADA_MS);
    return () => window.clearTimeout(t);
  }, [intento, router]);

  const esperando = intento < INTENTOS;
  return (
    <p className="flex items-center gap-3 rounded-3xl bg-white p-5 font-semibold text-navy shadow-sm" role="status" aria-live="polite">
      {esperando && <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-hidden />}
      {esperando
        ? "Estamos confirmando tu pago con el banco. Esta página se actualiza sola."
        : "Tu pago sigue en confirmación con el banco. En unos minutos se verá aquí; si pagaste por transferencia, puede tardar más."}
    </p>
  );
}
