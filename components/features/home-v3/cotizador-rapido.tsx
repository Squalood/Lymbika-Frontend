"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { IconoCapsula, IconoEstetoscopio, IconoLampara, IconoMatraz } from "@/components/features/marca/iconos-red";
import { useSiteConfig } from "@/components/site-config-provider";
import { whatsappLink } from "@/lib/site-config";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";
import { medir } from "@/lib/embudo";
import Orientacion from "./orientacion";

export type CirugiaRapida = {
  slug: string;
  nombre: string;
  href: string;
  precio: number;
  /** Mensualidad más baja y su plazo; null si el precio no alcanza el piso de financiamiento. */
  mensual: { monto: number; meses: number } | null;
};

type Pestana = "cirugia" | "especialista" | "estudios" | "farmacia";

// Los íconos 3D de la marca que antes iban en la fila de tarjetas de abajo (ya fusionada aquí).
const PESTANAS: { clave: Pestana; texto: string; icono: typeof IconoLampara }[] = [
  { clave: "cirugia", texto: "Cirugía", icono: IconoLampara },
  { clave: "especialista", texto: "Especialista", icono: IconoEstetoscopio },
  { clave: "estudios", texto: "Estudios", icono: IconoMatraz },
  { clave: "farmacia", texto: "Farmacia", icono: IconoCapsula },
];

/**
 * Cotizador del inicio: el paciente elige qué necesita y ve el precio o la acción sin bajar.
 * Cirugía: precio «desde» y mensualidad de las destacadas (calculados en el servidor con
 * `lib/financiamiento.ts`) y «Quiero esta cotización» abre el intake con `?servicio=<slug>`,
 * que ya entiende /case/start. Especialista (23-dic-2026): orientación por necesidad
 * (`orientacion.tsx`), con el buscador de siempre como respaldo. Estudios: /case/start solo cotiza
 * procedimientos, así que sigue por WhatsApp, con un mensaje que dice de dónde viene y nada clínico.
 * Farmacia (25-dic-2026, Dr. Parra: «arriba dice lo mismo, fusiónalo»): el cotizador es la única
 * entrada a los cuatro servicios; ya no hay una fila de tarjetas debajo que repita lo mismo.
 * Empresa salió de las pestañas: tiene su enlace justo debajo del cotizador.
 *
 * Analítica: `acceso_inicio` sale una sola vez por clic en la acción que lleva al servicio (no al
 * cambiar de pestaña), con `destino` y, si hace falta, `resultado`. Recupera los destinos que
 * medían las tarjetas que se quitaron (cirugías y especialistas: ver `necesidades.tsx`).
 */
export const MENSAJE_RECETA = "Hola, vengo de lymbika.com (inicio) y quiero cotizar los medicamentos de mi receta.";
export const MENSAJE_ESTUDIOS = "Hola, vengo de lymbika.com (inicio) y quiero cotizar unos estudios.";
export default function CotizadorRapido({
  cirugias,
  buscador,
}: {
  cirugias: CirugiaRapida[];
  buscador?: { placeholder?: string; boton?: string; sugerencias?: string[] | null };
}) {
  const { whatsappNumber } = useSiteConfig();
  const [pestana, setPestana] = useState<Pestana>(cirugias.length ? "cirugia" : "especialista");
  const [slug, setSlug] = useState(cirugias[0]?.slug ?? "");
  const elegida = cirugias.find((c) => c.slug === slug) ?? cirugias[0];

  return (
    <div className="rounded-[1.75rem] bg-white p-2 text-navy shadow-[0_1px_0_rgba(16,36,67,0.04),0_28px_60px_-28px_rgba(36,89,232,0.55)] ring-1 ring-slate-200/70">
      <div role="tablist" aria-label="¿Qué necesitas?" className="grid grid-cols-4 gap-1 rounded-[1.25rem] bg-slate-100/80 p-1">
        {PESTANAS.filter((p) => p.clave !== "cirugia" || cirugias.length).map(({ clave, texto, icono: Icono }) => (
          <button
            key={clave}
            type="button"
            role="tab"
            id={`cot-${clave}`}
            aria-selected={pestana === clave}
            onClick={() => setPestana(clave)}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-2 text-xs font-semibold transition sm:flex-row sm:gap-1.5 sm:text-sm",
              pestana === clave ? "bg-white text-primary shadow-[0_6px_16px_-8px_rgba(36,89,232,0.5)]" : "text-navy/60 hover:text-navy"
            )}
          >
            <Icono tam={32} className="h-7 w-7 sm:h-8 sm:w-8" />
            {texto}
          </button>
        ))}
      </div>

      <div className="p-4 sm:p-5" role="tabpanel" aria-labelledby={`cot-${pestana}`}>
        {pestana === "cirugia" && elegida && (
          <>
            <label htmlFor="cot-cirugia" className="text-sm font-semibold">
              ¿Qué cirugía te indicaron?
            </label>
            <select
              id="cot-cirugia"
              value={elegida.slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              {cirugias.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Paquete desde</p>
                <p className="text-3xl font-bold tracking-tight">{formatPrice(elegida.precio, 0)}</p>
                {elegida.mensual && (
                  <p className="text-sm font-medium text-primary">
                    o {formatPrice(elegida.mensual.monto, 0)} al mes a {elegida.mensual.meses} meses
                  </p>
                )}
              </div>
              <Link href={elegida.href} onClick={() => medir({ tipo: "acceso", destino: "cirugias", resultado: "paquete" })} className="text-sm font-semibold text-primary hover:underline">
                Qué incluye
              </Link>
            </div>
            <Link
              href={`/case/start?servicio=${encodeURIComponent(elegida.slug)}`}
              onClick={() => medir({ tipo: "acceso", destino: "cirugias", resultado: "cotizacion" })}
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 font-semibold text-white shadow-[0_12px_26px_-12px_rgba(36,89,232,0.9)] transition hover:brightness-110"
            >
              Quiero esta cotización <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <p className="mt-2 text-center text-xs text-muted-foreground">Sin costo. Un coordinador te confirma el precio final por escrito.</p>
          </>
        )}

        {pestana === "especialista" && <Orientacion placeholder={buscador?.placeholder} boton={buscador?.boton} sugerencias={buscador?.sugerencias} />}

        {pestana === "estudios" && (
          <>
            <p className="text-sm font-semibold">Laboratorio, ultrasonido, rayos X, tomografía y resonancia</p>
            <p className="mt-1 text-sm text-muted-foreground">Mándanos foto de tu orden por WhatsApp y un coordinador te responde con precio y lugar.</p>
            <a
              href={whatsappLink(whatsappNumber, MENSAJE_ESTUDIOS)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => medir({ tipo: "acceso", destino: "estudios" })}
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 font-semibold text-white transition hover:brightness-110"
            >
              Cotizar estudios por WhatsApp <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </>
        )}

        {pestana === "farmacia" && (
          <>
            <p className="text-sm font-semibold">Medicamentos con precio de miembro</p>
            <p className="mt-1 text-sm text-muted-foreground">Compra en línea o mándanos foto de tu receta y te decimos precio y dónde recogerla.</p>
            <Link
              href="/shop"
              onClick={() => medir({ tipo: "acceso", destino: "farmacia" })}
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3.5 font-semibold text-white transition hover:brightness-110"
            >
              Ir a la farmacia en línea <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href={whatsappLink(whatsappNumber, MENSAJE_RECETA)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => medir({ tipo: "acceso", destino: "receta" })}
              className="mt-2 flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-primary ring-1 ring-primary/25 transition hover:bg-primary/5"
            >
              Cotizar mi receta por WhatsApp
            </a>
          </>
        )}
      </div>
    </div>
  );
}
