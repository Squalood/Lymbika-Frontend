"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, FlaskConical, HeartPulse, Stethoscope } from "lucide-react";
import HeroSearchBar from "@/components/hero-search-bar";
import { useSiteConfig } from "@/components/site-config-provider";
import { whatsappLink } from "@/lib/site-config";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";

export type CirugiaRapida = {
  slug: string;
  nombre: string;
  href: string;
  precio: number;
  /** Mensualidad más baja y su plazo; null si el precio no alcanza el piso de financiamiento. */
  mensual: { monto: number; meses: number } | null;
};

type Pestana = "cirugia" | "especialista" | "estudios" | "empresa";

const PESTANAS: { clave: Pestana; texto: string; icono: typeof HeartPulse }[] = [
  { clave: "cirugia", texto: "Cirugía", icono: HeartPulse },
  { clave: "especialista", texto: "Especialista", icono: Stethoscope },
  { clave: "estudios", texto: "Estudios", icono: FlaskConical },
  { clave: "empresa", texto: "Empresa", icono: Building2 },
];

/**
 * Cotizador del inicio: el paciente elige qué necesita y ve el precio o la acción sin bajar.
 * Cirugía: precio «desde» y mensualidad de las destacadas (calculados en el servidor con
 * `lib/financiamiento.ts`) y «Quiero esta cotización» abre el intake con `?servicio=<slug>`,
 * que ya entiende /case/start. Especialista: el buscador de siempre (`use-search`).
 */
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
    <div className="rounded-3xl bg-white p-2 text-navy shadow-2xl shadow-navy/30">
      <div role="tablist" aria-label="¿Qué necesitas?" className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-100 p-1">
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
              pestana === clave ? "bg-white text-[#1f4fd8] shadow" : "text-navy/60 hover:text-navy"
            )}
          >
            <Icono className="h-4 w-4" aria-hidden />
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
                  <p className="text-sm font-medium text-[#1f4fd8]">
                    o {formatPrice(elegida.mensual.monto, 0)} al mes a {elegida.mensual.meses} meses
                  </p>
                )}
              </div>
              <Link href={elegida.href} className="text-sm font-semibold text-primary hover:underline">
                Qué incluye
              </Link>
            </div>
            <Link
              href={`/case/start?servicio=${encodeURIComponent(elegida.slug)}`}
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-[#1f4fd8] px-5 py-3.5 font-semibold text-white transition hover:brightness-110"
            >
              Quiero esta cotización <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <p className="mt-2 text-center text-xs text-muted-foreground">Sin costo. Un coordinador te confirma el precio final por escrito.</p>
          </>
        )}

        {pestana === "especialista" && (
          <>
            <p className="text-sm font-semibold">Busca por especialidad, cirugía o síntoma</p>
            <HeroSearchBar
              className="mt-3"
              placeholder={buscador?.placeholder}
              buttonText={buscador?.boton}
              suggestions={buscador?.sugerencias ?? undefined}
            />
            <Link href="/doctor-catalog" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Ver todo el directorio <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </>
        )}

        {pestana === "estudios" && (
          <>
            <p className="text-sm font-semibold">Laboratorio, ultrasonido, rayos X, tomografía y resonancia</p>
            <p className="mt-1 text-sm text-muted-foreground">Mándanos tu orden y te respondemos con precio y lugar.</p>
            <a
              href={whatsappLink(whatsappNumber, "Hola, quiero cotizar unos estudios.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-[#1f4fd8] px-5 py-3.5 font-semibold text-white transition hover:brightness-110"
            >
              Cotizar estudios por WhatsApp <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </>
        )}

        {pestana === "empresa" && (
          <>
            <p className="text-sm font-semibold">Salud para tus colaboradores o afiliados</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Empresas, maquiladoras, gobierno, aseguradoras y hospitales: consulta, farmacia, estudios y cirugía con un solo coordinador.
            </p>
            <a
              href="#organizaciones"
              className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-navy px-5 py-3.5 font-semibold text-white transition hover:brightness-110"
            >
              Solicitar propuesta <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </>
        )}
      </div>
    </div>
  );
}
