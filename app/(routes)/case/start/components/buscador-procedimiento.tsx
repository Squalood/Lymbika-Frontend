"use client";
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format-price";
import { buscarProcedimientos, nombreSencillo } from "@/lib/case/buscar-procedimiento";
import type { ProcedimientoCaso } from "@/lib/case/opciones";

type Props = {
  procedimientos: ProcedimientoCaso[];
  elegido: ProcedimientoCaso | null;
  onElegir: (p: ProcedimientoCaso | null) => void;
  onNoSe: () => void;
  /** Precio que se muestra en la lista según la sede o ciudad elegida; null = «Precio por confirmar». */
  precioDe: (p: ProcedimientoCaso) => { precio: number; desde: boolean } | null;
};

const MAX_RESULTADOS = 6;

/** El «¿a dónde viajas?»: escribe y elige; sin escribir salen los más pedidos. */
export function BuscadorProcedimiento({ procedimientos, elegido, onElegir, onNoSe, precioDe }: Props) {
  const [texto, setTexto] = useState("");
  const resultados = useMemo(() => {
    if (!texto.trim()) return procedimientos.filter((p) => p.popular).slice(0, MAX_RESULTADOS);
    return buscarProcedimientos(procedimientos, texto).slice(0, MAX_RESULTADOS);
  }, [texto, procedimientos]);

  if (elegido) {
    return (
      <div className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-primary bg-primary/5 px-4 py-2">
        <span className="font-semibold text-navy">{elegido.nombre}</span>
        <button
          type="button"
          onClick={() => onElegir(null)}
          aria-label="Cambiar procedimiento"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy hover:bg-primary/10"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden />
        <Input
          id="caso-procedimiento"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ej. vesícula, hernia, rodilla"
          autoComplete="off"
          className="h-14 rounded-2xl pl-12 text-base"
        />
      </div>
      {!texto && resultados.length > 0 && <p className="mt-3 text-xs font-semibold text-muted-foreground">Los más pedidos</p>}
      <ul className="mt-2 divide-y rounded-2xl border">
        {resultados.map((p) => {
          const tarifa = precioDe(p);
          const sencillo = nombreSencillo(p);
          return (
          <li key={p.slug}>
            <button
              type="button"
              onClick={() => onElegir(p)}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-slate-50"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-navy">{sencillo}</span>
                {sencillo !== p.nombre && <span className="block text-xs text-muted-foreground">{p.nombre}</span>}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {tarifa ? `${tarifa.desde ? "desde " : ""}${formatPrice(tarifa.precio, 0)}` : "Precio por confirmar"}
              </span>
            </button>
          </li>
          );
        })}
        <li>
          <button type="button" onClick={onNoSe} className="min-h-12 w-full px-4 py-2 text-left text-sm font-semibold text-primary hover:bg-slate-50">
            {texto && !resultados.length ? "No lo encontré: lo cuento con mis palabras" : "No sé qué necesito, quiero orientación"}
          </button>
        </li>
      </ul>
    </div>
  );
}
