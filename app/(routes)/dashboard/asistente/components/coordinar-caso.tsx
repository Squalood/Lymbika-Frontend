"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { coordinarCaso } from "@/app/data/actions/agente-actions";
import { ARRIBA, nuevaOpKey } from "./estado-pendiente";

const OPCIONES = [
  { tipo: "disponibilidad", etiqueta: "Confirmar disponibilidad del paciente", ayuda: "Fecha u horario a confirmar" },
  { tipo: "estudio", etiqueta: "Recuperar un estudio", ayuda: "¿Cuál? p. ej. Resonancia de rodilla" },
  { tipo: "cotizacion", etiqueta: "Preparar cotización", ayuda: "Procedimiento o paquete" },
  { tipo: "agenda", etiqueta: "Agendar cita o valoración", ayuda: "Qué cita y cuándo" },
  { tipo: "cirugia", etiqueta: "Coordinar la cirugía", ayuda: "Hospital, fecha tentativa…" },
  { tipo: "seguimiento", etiqueta: "Dar seguimiento al paciente", ayuda: "Qué hay que preguntarle" },
] as const;

/**
 * «Coordinar este caso» (especialista): qué necesita del equipo. Cada cosa se
 * vuelve un pendiente en la cuenta del área que corresponde, en paralelo. La
 * opKey se conserva hasta que se confirme: reintentar no duplica.
 */
export default function CoordinarCaso({ caso, paciente, onListo, onCancelar }: { caso: string; paciente: string; onListo: () => void; onCancelar: () => void }) {
  const [elegidas, setElegidas] = useState<Record<string, string>>({});
  const [nota, setNota] = useState("");
  const [opKey, setOpKey] = useState(() => nuevaOpKey("coordinar"));
  const [error, setError] = useState<{ texto: string; reintentable: boolean } | null>(null);
  const [enviando, iniciar] = useTransition();

  const alternar = (tipo: string) =>
    setElegidas((e) => {
      const n = { ...e };
      if (tipo in n) delete n[tipo];
      else n[tipo] = "";
      return n;
    });

  function confirmar() {
    const necesidades = Object.entries(elegidas).map(([tipo, detalle]) => ({ tipo, detalle: detalle.trim() }));
    if (!necesidades.length) return setError({ texto: "Elige al menos una cosa que necesites del equipo.", reintentable: false });
    setError(null);
    iniciar(async () => {
      const r = await coordinarCaso({ caso, opKey, necesidades, nota: nota.trim() });
      if (!r.ok) {
        setError({ texto: r.error, reintentable: r.reintentable });
        if (!r.reintentable) setOpKey(nuevaOpKey("coordinar"));
        return;
      }
      toast.success(`Listo: el equipo ya tiene ${necesidades.length === 1 ? "el pendiente" : `${necesidades.length} pendientes`} de ${paciente.replace(/\.$/, "")}.`, ARRIBA);
      onListo();
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-bold text-slate-900">¿Qué necesitas del equipo?</h3>
        <p className="text-sm text-slate-500">Cada cosa llega a la persona que corresponde. Lo independiente se trabaja en paralelo.</p>
      </div>
      <div className="grid gap-2">
        {OPCIONES.map((o) => {
          const activa = o.tipo in elegidas;
          return (
            <div key={o.tipo} className={cn("rounded-2xl ring-1 transition", activa ? "bg-navy/[0.04] ring-navy/40" : "bg-white ring-slate-200")}>
              <button type="button" onClick={() => alternar(o.tipo)} aria-pressed={activa} className="flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left">
                <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md ring-1", activa ? "bg-navy text-white ring-navy" : "bg-white ring-slate-300")} aria-hidden>
                  {activa && <Check className="h-4 w-4" />}
                </span>
                <span className="text-[15px] font-semibold text-slate-900">{o.etiqueta}</span>
              </button>
              {activa && (
                <div className="px-3 pb-3 pl-12">
                  <input
                    value={elegidas[o.tipo]}
                    onChange={(e) => setElegidas((x) => ({ ...x, [o.tipo]: e.target.value.slice(0, 200) }))}
                    placeholder={o.ayuda}
                    aria-label={`Detalle: ${o.etiqueta}`}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[15px] focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Nota para el equipo (opcional)</span>
        <textarea
          value={nota}
          onChange={(e) => setNota(e.target.value.slice(0, 500))}
          rows={2}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-[15px] focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20"
        />
      </label>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
          <span className="flex-1">{error.texto}</span>
          {error.reintentable && (
            <button type="button" onClick={confirmar} className="inline-flex items-center gap-1 font-semibold underline">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reintentar
            </button>
          )}
        </div>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancelar} className="h-12 rounded-full px-5 text-[15px] font-semibold text-slate-600 hover:bg-slate-100">
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={enviando}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-navy px-6 text-[15px] font-semibold text-white shadow-sm hover:bg-navy/90 disabled:opacity-60"
        >
          {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          Enviar al equipo
        </button>
      </div>
    </div>
  );
}
