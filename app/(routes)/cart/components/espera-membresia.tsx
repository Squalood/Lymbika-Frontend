"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

const INTERVALO_MS = 2000;
const INTENTOS_MAX = 15;

/**
 * Al volver de Stripe con la membresía recién contratada, el webhook tarda unos segundos. Refresca
 * el carrito hasta que el servidor diga que ya es miembro, para que no pague el precio normal.
 */
export function EsperaMembresia({ activa }: { activa: boolean }) {
  const router = useRouter();
  const [intentos, setIntentos] = useState(0);
  const agotado = intentos >= INTENTOS_MAX;

  useEffect(() => {
    if (activa) {
      router.replace("/cart");
      return;
    }
    if (agotado) return;
    const id = setTimeout(() => {
      router.refresh();
      setIntentos((n) => n + 1);
    }, INTERVALO_MS);
    return () => clearTimeout(id);
  }, [activa, agotado, intentos, router]);

  if (activa) return null;
  return (
    <p role="status" className="mb-4 flex items-center gap-2 rounded-2xl bg-amber-100 p-4 text-sm text-amber-900">
      {!agotado && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />}
      {agotado
        ? "Tu membresía todavía no se refleja. Espera un minuto y recarga antes de pagar para que tengas el precio de miembro."
        : "Activando tu membresía. Espera unos segundos antes de pagar."}
    </p>
  );
}
