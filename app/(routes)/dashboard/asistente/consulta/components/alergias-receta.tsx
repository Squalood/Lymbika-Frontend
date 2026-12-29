"use client";

import { useState } from "react";
import { AlertTriangle, HelpCircle, ShieldCheck } from "lucide-react";
import type { ConflictoAlergia, LineaReceta } from "../tipos";

/**
 * Alergias contra la receta, por sustancia (28-dic-2026, Dr. Parra). Lo decide Strapi con la sal, la
 * composición y los principios activos del catálogo: aquí solo se muestran TODOS los conflictos y lo
 * que no se pudo comprobar. Para dejar un medicamento que choca, el médico escribe su motivo; sin eso
 * la receta no sale a la farmacia (Strapi lo vuelve a revisar al enviar).
 */
export default function AlergiasReceta({
  alergias,
  lineas,
  resultado,
  error,
  onPoner,
}: {
  alergias: string | null;
  lineas: LineaReceta[];
  resultado: ConflictoAlergia[] | null;
  error: string | null;
  onPoner: (lineas: LineaReceta[]) => void;
}) {
  const [dejando, setDejando] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  if (!alergias?.trim() || !lineas.length) return null;
  if (error) return <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">No pude revisar las alergias: {error}</p>;
  if (!resultado) return <p className="text-xs text-slate-500">Revisando alergias…</p>;

  const conflictos = resultado.filter((c) => c.estado === "conflicto");
  const noPude = resultado.filter((c) => c.estado === "no_pude");
  if (!conflictos.length && !noPude.length)
    return (
      <p className="flex items-center gap-1.5 text-sm text-emerald-700">
        <ShieldCheck className="h-4 w-4" aria-hidden /> Sin choques con «{alergias}».
      </p>
    );

  const dejar = (c: ConflictoAlergia) => {
    const m = motivo.trim();
    if (m.length < 3 || !c.huella) return;
    onPoner(lineas.map((l, i) => (i === c.indice ? { ...l, alergia: { motivo: m, huella: c.huella!, en: new Date().toISOString() } } : l)));
    setDejando(null);
    setMotivo("");
  };
  const deshacer = (c: ConflictoAlergia) => onPoner(lineas.map((l, i) => (i === c.indice ? { ...l, alergia: null } : l)));

  return (
    <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50/60 p-3" role="alert">
      <p className="text-sm font-semibold text-red-800">Alergias anotadas: {alergias}</p>
      <ul className="space-y-2">
        {conflictos.map((c) => (
          <li key={`c${c.indice}`} className="rounded-xl bg-white p-2.5 text-sm ring-1 ring-red-200">
            <p className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden />
              <span>
                <b>{c.nombre}</b>: {c.motivo}.
              </span>
            </p>
            {c.confirmado ? (
              <p className="mt-1 pl-6 text-[13px] text-slate-600">
                Lo dejaste: «{c.confirmado.motivo}» ·{" "}
                <button type="button" onClick={() => deshacer(c)} className="underline underline-offset-2">
                  quitar
                </button>
              </p>
            ) : dejando === c.indice ? (
              <div className="mt-2 flex flex-wrap gap-2 pl-6">
                <input
                  autoFocus
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  maxLength={300}
                  placeholder="¿Por qué lo dejas?"
                  className="h-10 min-w-0 flex-1 rounded-lg border px-3 text-sm"
                />
                <button type="button" onClick={() => dejar(c)} disabled={motivo.trim().length < 3} className="h-10 rounded-lg bg-red-700 px-3 text-sm font-bold text-white disabled:opacity-40">
                  Confirmar
                </button>
                <button type="button" onClick={() => (setDejando(null), setMotivo(""))} className="h-10 px-2 text-sm text-slate-500">
                  Cancelar
                </button>
              </div>
            ) : (
              <p className="mt-1 pl-6 text-[13px] text-slate-600">
                Quítalo de la receta o{" "}
                <button type="button" onClick={() => (setDejando(c.indice), setMotivo(""))} className="font-semibold text-red-700 underline underline-offset-2">
                  déjalo con tu motivo
                </button>
                .
              </p>
            )}
          </li>
        ))}
        {noPude.map((c) => (
          <li key={`n${c.indice}`} className="flex items-start gap-1.5 rounded-xl bg-white p-2.5 text-sm ring-1 ring-amber-200">
            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <span>
              <b>{c.nombre}</b>: No pude comprobarlo. {c.motivo} Revísalo tú.
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
