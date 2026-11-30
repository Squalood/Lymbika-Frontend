"use client";

import { cn } from "@/lib/utils";
import { useAvisos } from "./avisos-store";

/**
 * Pastilla roja con los pendientes del equipo (menú de escritorio, menú móvil y
 * tarjeta del asistente en el dashboard). Si llegó algo que aún no se ve en el
 * panel "Hoy", un punto que pulsa. No se muestra a quien no es del equipo.
 */
export function ContadorAvisos({ className }: { className?: string }) {
  const disponible = useAvisos((s) => s.disponible);
  const pendientes = useAvisos((s) => s.pendientes);
  const nuevos = useAvisos((s) => s.nuevos.length);
  if (!disponible || (!pendientes && !nuevos)) return null;

  const etiqueta = `${pendientes} ${pendientes === 1 ? "pendiente" : "pendientes"}${nuevos ? `, ${nuevos} ${nuevos === 1 ? "nuevo" : "nuevos"}` : ""}`;
  return (
    <span className={cn("relative inline-flex shrink-0", className)} role="status" aria-label={etiqueta} title={etiqueta}>
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold leading-none text-white">
        {pendientes > 99 ? "99+" : pendientes}
      </span>
      {nuevos > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />
        </span>
      )}
    </span>
  );
}
