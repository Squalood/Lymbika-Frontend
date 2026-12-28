"use client";
import { useState } from "react";
import { Check, Minus } from "lucide-react";
import { sinAcentos, type OpcionCaso } from "@/lib/case/opciones";
import { mensualidadMinima } from "@/lib/financiamiento";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";

const MAXIMO = 3;

/**
 * Dos o tres hospitales lado a lado: precio, mensualidad con su total, especialista y conceptos.
 * Solo compara lo capturado en cada tarifa: un guion es «no aparece en su lista», no «no incluido».
 */
export function ComparadorOpciones({ opciones, onElegir }: { opciones: OpcionCaso[]; onElegir: (o: OpcionCaso) => void }) {
  const [ids, setIds] = useState(() => opciones.slice(0, MAXIMO).map((o) => o.id));
  const elegidas = opciones.filter((o) => ids.includes(o.id));
  const alternar = (id: string) =>
    setIds((v) => (v.includes(id) ? (v.length > 2 ? v.filter((x) => x !== id) : v) : [...v.slice(-(MAXIMO - 1)), id]));

  const conceptos = new Map<string, string>();
  elegidas.forEach((o) => o.incluye.forEach((c) => conceptos.set(sinAcentos(c), conceptos.get(sinAcentos(c)) ?? c)));
  const tiene = (o: OpcionCaso, clave: string) => o.incluye.some((c) => sinAcentos(c) === clave);
  const celda = "border-t px-2.5 py-3 align-top";

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      {opciones.length > MAXIMO && (
        <fieldset className="mb-4">
          <legend className="text-sm font-semibold text-navy">Elige 2 o 3 hospitales</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {opciones.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={ids.includes(o.id)}
                onClick={() => alternar(o.id)}
                className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", ids.includes(o.id) ? "border-primary bg-primary text-white" : "bg-white text-navy")}
              >
                {o.lugar}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full table-fixed text-left text-sm text-navy" style={{ minWidth: `${elegidas.length * 8.5}rem` }}>
          <caption className="sr-only">Comparación de hospitales</caption>
          <thead>
            <tr>
              {elegidas.map((o) => (
                <th key={o.id} scope="col" className="px-2.5 pb-3 align-top text-base font-bold leading-tight">{o.lugar}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {elegidas.map((o) => {
                const plan = mensualidadMinima(o.precio!);
                return (
                  <td key={o.id} className={celda}>
                    <span className="block text-xs text-muted-foreground">{o.desde ? "Desde" : "Precio de referencia"}</span>
                    <span className="block text-lg font-bold">{formatPrice(o.precio!, 0)}</span>
                    {plan && (
                      <span className="mt-1 block text-xs text-primary">
                        {plan.meses} meses de {formatPrice(plan.monthly, 0)}
                        <span className="block text-muted-foreground">Total financiado {formatPrice(plan.total, 0)}</span>
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
            <tr>
              {elegidas.map((o) => (
                <td key={o.id} className={celda}>
                  <span className="block text-xs text-muted-foreground">Especialista</span>
                  {o.doctores?.length ? o.doctores.join(" o ") : "Por confirmar"}
                </td>
              ))}
            </tr>
            {[...conceptos].map(([clave, texto]) => (
              <tr key={clave}>
                {elegidas.map((o) => (
                  <td key={o.id} className={celda}>
                    <span className={cn("flex gap-1.5 text-xs leading-snug", !tiene(o, clave) && "text-slate-500")}>
                      {tiene(o, clave) ? <Check className="h-4 w-4 shrink-0 text-primary" aria-label="Incluye" /> : <Minus className="h-4 w-4 shrink-0" aria-label="No aparece en su lista:" />}
                      {texto}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              {elegidas.map((o) => (
                <td key={o.id} className={celda}>
                  <button type="button" onClick={() => onElegir(o)} aria-label={`Elegir ${o.lugar}`} className="min-h-11 w-full rounded-full bg-primary px-3 text-sm font-semibold text-white hover:brightness-110">
                    Elegir
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">El guion indica que el concepto no aparece en la lista de ese hospital; confírmalo con tu coordinador.</p>
    </div>
  );
}
