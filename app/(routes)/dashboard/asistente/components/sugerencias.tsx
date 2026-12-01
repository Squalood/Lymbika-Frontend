"use client";

import { useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import IsotipoLymbika from "./isotipo-lymbika";
import { cn } from "@/lib/utils";
import { CATEGORIAS, type Accion, type Categoria } from "./acciones-rapidas";

/**
 * Tarjeta "¿Qué necesitas?" del chat vacío: chips por categoría que cambian la
 * tarjeta de abajo (frase del asistente + preguntas con flecha). Los chips son
 * un grupo de opciones: se recorren con las flechas del teclado.
 */

type Props = {
  acciones: Accion[];
  deshabilitado: boolean;
  onAccion: (a: Accion) => void;
};

export default function Sugerencias({ acciones, deshabilitado, onAccion }: Props) {
  const categorias = [...new Set(acciones.map((a) => a.categoria))];
  const [actual, setActual] = useState<Categoria>(categorias[0]);
  const chips = useRef<Array<HTMLButtonElement | null>>([]);
  const info = CATEGORIAS[actual];
  const deCategoria = acciones.filter((a) => a.categoria === actual);

  function elegir(i: number) {
    const n = (i + categorias.length) % categorias.length;
    setActual(categorias[n]);
    chips.current[n]?.focus();
  }

  function alTeclear(e: React.KeyboardEvent, i: number) {
    const mover: Record<string, number> = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: categorias.length - 1 };
    if (e.key in mover) {
      e.preventDefault();
      elegir(mover[e.key]);
    }
  }

  return (
    <div className="space-y-3 duration-300 animate-in fade-in">
      <h3 id="titulo-sugerencias" className="text-lg font-extrabold tracking-tight text-slate-900">
        ¿Qué necesitas?
      </h3>

      <div role="radiogroup" aria-labelledby="titulo-sugerencias" className="flex flex-wrap gap-2">
        {categorias.map((c, i) => {
          const elegida = c === actual;
          return (
            <button
              key={c}
              ref={(el) => {
                chips.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={elegida}
              tabIndex={elegida ? 0 : -1}
              onClick={() => setActual(c)}
              onKeyDown={(e) => alTeclear(e, i)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.97]",
                elegida
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-slate-200 bg-background text-slate-800 hover:border-blue-300 hover:bg-blue-50"
              )}
            >
              {CATEGORIAS[c].etiqueta}
            </button>
          );
        })}
      </div>

      <div
        key={actual}
        className="rounded-3xl border-2 border-primary/25 bg-background p-4 shadow-sm duration-300 animate-in fade-in slide-in-from-bottom-1 sm:p-5"
      >
        <div className="flex items-start gap-3 rounded-2xl bg-blue-50 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-sm" aria-hidden>
            <IsotipoLymbika className="h-4 w-4" />
          </span>
          <p className="pt-1 text-[15px] font-medium leading-snug text-slate-900">“{info.frase}”</p>
        </div>

        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-primary">Pregúntame</p>
        <ul className="mt-1 divide-y divide-slate-100">
          {deCategoria.map((a) => {
            const Icono = a.icono;
            return (
              <li key={a.etiqueta}>
                <button
                  type="button"
                  onClick={() => onAccion(a)}
                  disabled={deshabilitado && !a.plantilla}
                  className="group flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left transition-colors hover:bg-blue-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", info.ficha)} aria-hidden>
                    <Icono className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">{a.etiqueta}</span>
                    <span className="block text-xs text-slate-600">{a.descripcion}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
