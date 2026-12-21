"use client";

import { Check } from "lucide-react";

/**
 * Fila de opciones de un toque. Una opción ya puesta sale marcada y, si se
 * vuelve a tocar, se quita. onMouseDown evita que el campo pierda el foco.
 */
export default function OpcionesRapidas({ opciones, marcada, onElegir, titulo }: { opciones: string[]; marcada: (o: string) => boolean; onElegir: (o: string) => void; titulo?: string }) {
  if (!opciones.length) return null;
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible" role="group" aria-label={titulo ?? "Opciones rápidas"}>
      {opciones.map((o) => {
        const si = marcada(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={si}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onElegir(o)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
              si
                ? "border-[var(--tema,#0E9AA7)] bg-[var(--tema,#0E9AA7)] font-semibold text-white"
                : "border-slate-200 bg-white text-navy hover:border-[var(--tema,#0E9AA7)]"
            }`}
          >
            {si && <Check className="h-3.5 w-3.5" />}
            {o}
          </button>
        );
      })}
    </div>
  );
}
