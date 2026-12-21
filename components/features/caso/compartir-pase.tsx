"use client";
import { useState } from "react";
import { Share2 } from "lucide-react";

/** Manda el enlace del caso a un familiar; sin menú de compartir (computadora) lo copia. */
export function CompartirPase({ token }: { token: string }) {
  const [copiado, setCopiado] = useState(false);
  async function compartir() {
    const url = `${window.location.origin}/case/${token}`;
    try {
      if (navigator.share) await navigator.share({ title: "Mi caso Lymbika", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopiado(true);
      }
    } catch {
      // Cerró el menú sin compartir: no hay nada que avisar.
    }
  }
  return (
    <button type="button" onClick={compartir} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border bg-white px-6 font-semibold text-navy hover:border-primary">
      <Share2 className="h-5 w-5" aria-hidden /> <span aria-live="polite">{copiado ? "Enlace copiado" : "Guardar o compartir mi pase"}</span>
    </button>
  );
}
