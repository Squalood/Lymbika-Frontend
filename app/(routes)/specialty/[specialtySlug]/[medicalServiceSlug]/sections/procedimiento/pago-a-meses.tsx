"use client";

import { useState } from "react";
import ClinicSection from "@/components/features/clinics/clinic-section";
import { FINANCIAMIENTO_MIN_PRICE, MAX_MESES, planesFinanciamiento } from "@/lib/financiamiento";
import { pesos, plantilla, precioDe } from "@/lib/clinic-catalog";
import { usePaquete } from "./paquete-context";

type Textos = { aMeses: string; aMesesTexto: string; mensualidadesDe: string; aMesesNota: string };

/**
 * Calculadora de meses del paquete elegido (fórmula de lib/financiamiento.ts).
 * No aparece en paquetes recurrentes (`periodo`) ni por debajo del piso.
 */
export default function PagoAMeses({ textos }: { textos: Textos }) {
  const { paquete } = usePaquete();
  const [meses, setMeses] = useState(MAX_MESES);
  const precio = precioDe(paquete);
  if (paquete.periodo || precio < FINANCIAMIENTO_MIN_PRICE) return null;

  const planes = planesFinanciamiento(precio);
  const plan = planes.find((p) => p.meses === meses) ?? planes[planes.length - 1];

  return (
    <ClinicSection titulo={textos.aMeses}>
      <div className="rounded-3xl border bg-white p-4 shadow-sm md:p-6">
        <p className="text-sm text-muted-foreground">
          {plantilla(textos.aMesesTexto, { meses: MAX_MESES, precio: pesos(precio) })}
        </p>
        <div role="tablist" className="mt-3 flex gap-0.5 rounded-2xl bg-[#F1F3FA] p-1">
          {planes.map((p) => (
            <button
              key={p.meses}
              type="button"
              role="tab"
              aria-selected={p.meses === plan.meses}
              onClick={() => setMeses(p.meses)}
              className={`min-h-[42px] flex-1 rounded-xl text-[13px] font-extrabold transition-colors ${
                p.meses === plan.meses ? "bg-white text-primary shadow-sm" : "text-muted-foreground hover:text-navy"
              }`}
            >
              {p.meses}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted-foreground">
            {plantilla(textos.mensualidadesDe, { meses: plan.meses })}
          </span>
          <b className="text-[26px] font-extrabold tracking-tight text-navy">{pesos(plan.monthly)}</b>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {plantilla(textos.aMesesNota, { meses: plan.meses, total: pesos(plan.total) })}
        </p>
      </div>
    </ClinicSection>
  );
}
