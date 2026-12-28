"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";

/** «Ver el precio de mi cirugía en cada sede»: cambia `?servicio=` sin perder la posición. */
export default function ComparaCirugia({ opciones, elegida }: { opciones: { slug: string; nombre: string }[]; elegida: string | null }) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  if (!opciones.length) return null;
  return (
    <div className="mt-5 max-w-xl">
      <label htmlFor="compara-cirugia" className="text-sm font-semibold">Mi cirugía</label>
      <div className="relative mt-1.5">
        <select
          id="compara-cirugia"
          value={elegida ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            iniciar(() => router.replace(v ? `/hospitals?servicio=${encodeURIComponent(v)}` : "/hospitals", { scroll: false }));
          }}
          className="h-14 w-full rounded-2xl border-0 bg-white px-4 text-base text-navy outline-none focus:ring-4 focus:ring-[#c8f031]/60"
        >
          <option value="">Ver todos los hospitales</option>
          {opciones.map((o) => <option key={o.slug} value={o.slug}>{o.nombre}</option>)}
        </select>
        {cargando && <Loader2 className="absolute right-10 top-4 h-6 w-6 animate-spin text-primary" aria-label="Actualizando precios" />}
      </div>
    </div>
  );
}
