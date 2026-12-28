"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, ShieldCheck } from "lucide-react";
import { IconoCapsula, IconoEstetoscopio, IconoLampara, IconoMatraz } from "@/components/features/marca/iconos-red";
import { useSiteConfig } from "@/components/site-config-provider";
import { abrirAsistenteSalud } from "@/lib/asistente-salud";
import { medir } from "@/lib/embudo";
import { whatsappLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import BuscadorCirugia, { type CirugiaRapida } from "./buscador-cirugia";
import { MENSAJE_ESTUDIOS, MENSAJE_RECETA } from "./contenido";
import Orientacion from "./orientacion";

type Pestana = "cirugia" | "especialista" | "estudios" | "farmacia";

const PESTANAS: { clave: Pestana; texto: string; icono: typeof IconoLampara }[] = [
  { clave: "cirugia", texto: "Cirugía", icono: IconoLampara },
  { clave: "especialista", texto: "Especialista", icono: IconoEstetoscopio },
  { clave: "estudios", texto: "Estudios", icono: IconoMatraz },
  { clave: "farmacia", texto: "Farmacia", icono: IconoCapsula },
];
const ACCION = "mt-4 flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl bg-[#c8f031] px-5 font-bold text-navy transition hover:brightness-95";

/**
 * Herramienta principal de la portada: cuatro necesidades y, debajo, seguro y orientación como
 * enlaces (no como más pestañas). Cirugía busca por sinónimos (`buscador-cirugia.tsx`) y ya no
 * abre con una cirugía elegida.
 *
 * Analítica: igual que antes, `acceso_inicio` sale una vez por clic en la acción que lleva al
 * servicio (no al cambiar de pestaña).
 */
export default function CotizadorRapido({ cirugias, buscador }: { cirugias: CirugiaRapida[]; buscador?: { placeholder?: string; boton?: string; sugerencias?: string[] | null } }) {
  const { whatsappNumber } = useSiteConfig();
  const [pestana, setPestana] = useState<Pestana>("cirugia");

  return (
    <div className="rounded-[1.75rem] bg-white p-2 text-navy shadow-[0_1px_0_rgba(16,36,67,0.04),0_28px_60px_-28px_rgba(36,89,232,0.55)] ring-1 ring-slate-200/70">
      <div role="tablist" aria-label="¿Qué necesitas?" className="grid grid-cols-4 gap-1 rounded-[1.25rem] bg-slate-100/80 p-1">
        {PESTANAS.map(({ clave, texto, icono: Icono }) => (
          <button
            key={clave}
            type="button"
            role="tab"
            id={`cot-${clave}`}
            aria-selected={pestana === clave}
            aria-controls="cot-panel"
            onClick={() => setPestana(clave)}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center rounded-xl px-1 py-1 text-xs font-semibold transition sm:flex-row sm:gap-1.5 sm:py-2 sm:text-sm",
              pestana === clave ? "bg-white text-primary shadow-[0_6px_16px_-8px_rgba(36,89,232,0.5)]" : "text-navy/70 hover:text-navy"
            )}
          >
            <Icono tam={32} className="h-6 w-6 sm:h-8 sm:w-8" />
            {texto}
          </button>
        ))}
      </div>

      <div id="cot-panel" className="px-3 pb-1 pt-3 sm:p-5 sm:pb-2" role="tabpanel" aria-labelledby={`cot-${pestana}`}>
        {pestana === "cirugia" && <BuscadorCirugia cirugias={cirugias} />}

        {pestana === "especialista" && <Orientacion placeholder={buscador?.placeholder} boton={buscador?.boton} sugerencias={buscador?.sugerencias} />}

        {pestana === "estudios" && (
          <>
            <p className="font-semibold">Laboratorio, ultrasonido, rayos X, tomografía y resonancia</p>
            <p className="mt-1 text-sm text-slate-600">Manda foto de tu orden y un coordinador te responde con precio y lugar.</p>
            <a href={whatsappLink(whatsappNumber, MENSAJE_ESTUDIOS)} target="_blank" rel="noopener noreferrer" onClick={() => medir({ tipo: "acceso", destino: "estudios" })} className={ACCION}>
              Cotizar estudios por WhatsApp <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </>
        )}

        {pestana === "farmacia" && (
          <>
            <p className="font-semibold">Medicamentos con precio de miembro</p>
            <p className="mt-1 text-sm text-slate-600">Compra en línea o manda foto de tu receta.</p>
            <Link href="/shop" onClick={() => medir({ tipo: "acceso", destino: "farmacia" })} className={ACCION}>
              Ir a la farmacia en línea <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href={whatsappLink(whatsappNumber, MENSAJE_RECETA)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => medir({ tipo: "acceso", destino: "receta" })}
              className="mt-2 flex min-h-12 items-center justify-center rounded-2xl px-5 text-sm font-semibold text-primary ring-1 ring-primary/25 transition hover:bg-primary/5"
            >
              Cotizar mi receta por WhatsApp
            </a>
          </>
        )}

        <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-1 text-xs font-semibold text-primary sm:text-sm">
          <button type="button" onClick={() => abrirAsistenteSalud("seguro")} className="flex min-h-11 items-center gap-1.5 text-left leading-tight hover:underline">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden /> Tengo seguro de gastos médicos
          </button>
          <button type="button" onClick={() => abrirAsistenteSalud(null)} className="flex min-h-11 items-center justify-end gap-1.5 text-left leading-tight hover:underline">
            <Compass className="h-4 w-4 shrink-0" aria-hidden /> Necesito orientación
          </button>
        </div>
      </div>
    </div>
  );
}
