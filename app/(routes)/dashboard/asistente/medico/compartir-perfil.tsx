"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

/** Compartir el perfil público: la hoja del teléfono si existe; si no, copia el enlace. */
export default function CompartirPerfil({ url, nombre }: { url: string; nombre: string }) {
  const [copiado, setCopiado] = useState(false);
  async function compartir() {
    try {
      if (navigator.share) {
        await navigator.share({ title: nombre, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* el médico cerró la hoja de compartir */
    }
  }
  return (
    <button type="button" onClick={compartir} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-semibold text-[#102443] ring-1 ring-slate-200 transition hover:ring-[#2459E8]/40">
      {copiado ? <Check className="h-4 w-4 text-[#00B7AD]" /> : <Share2 className="h-4 w-4" />} {copiado ? "Enlace copiado" : "Compartir"}
    </button>
  );
}
