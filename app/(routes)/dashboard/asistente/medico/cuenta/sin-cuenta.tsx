"use client";

import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { rutaNuevaConsulta } from "../nueva-consulta";

/** Si su cuenta no se lee, consultar no se detiene. */
export default function SinCuenta({ error }: { error: string }) {
  const router = useRouter();
  return (
    <div className="space-y-3">
      <div role="alert" className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
        <span className="min-w-0 flex-1">No pude leer tus lugares ni tu cuenta. {error}</span>
        <button type="button" onClick={() => router.refresh()} className="h-11 shrink-0 rounded-xl bg-white px-4 font-semibold ring-1 ring-amber-300">Reintentar</button>
      </div>
      <button type="button" onClick={() => router.push(rutaNuevaConsulta())} className="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl bg-[#2459E8] text-[18px] font-semibold text-white">
        <Play className="h-6 w-6 fill-current" /> Iniciar consulta
      </button>
    </div>
  );
}
