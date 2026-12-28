"use client";
import Image from "next/image";
import { useState } from "react";
import { Building2, Check, ChevronDown, Columns3, Headset } from "lucide-react";
import { formatPrice } from "@/lib/format-price";
import { mensualidadMinima } from "@/lib/financiamiento";
import { HOSPITAL_POR_CONFIRMAR, type OpcionCaso } from "@/lib/case/opciones";
import { mismoHospital } from "@/lib/hospitales-red";
import { cn } from "@/lib/utils";
import { ComparadorOpciones } from "./comparador-opciones";

type Props = {
  opciones: OpcionCaso[];
  onElegir: (o: OpcionCaso | null) => void;
  pedido?: string | null;
  ciudad: string;
  /** Con sede elegida: suelta la sede para ver las demás. */
  onCompararTodos?: () => void;
};

/** Los resultados, como los vuelos: hospital, precio y «Elegir». Marca la de menor precio y, si llegó desde un hospital, «Tu hospital». */
export function ListaOpciones({ opciones, onElegir, pedido = null, ciudad, onCompararTodos }: Props) {
  const [comparando, setComparando] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(null);
  const conPrecio = opciones.filter((x) => x.precio);
  const masBarata = conPrecio.length > 1 ? conPrecio.reduce((a, b) => (b.precio! < a.precio! ? b : a)).id : null;
  const esPedido = (o: OpcionCaso) => !!pedido && mismoHospital(o.lugar, pedido);
  return (
    <>
    {conPrecio.length > 1 && (
      <button
        type="button"
        aria-expanded={comparando}
        onClick={() => setComparando((v) => !v)}
        className="mb-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-primary/30 bg-white px-5 text-sm font-semibold text-primary hover:bg-primary/5"
      >
        <Columns3 className="h-4 w-4" aria-hidden /> {comparando ? "Volver a la lista" : "Comparar lado a lado"}
      </button>
    )}
    {comparando && conPrecio.length > 1 ? <ComparadorOpciones opciones={conPrecio} onElegir={onElegir} /> : (
    <ul className="space-y-3">
      {opciones.map((o) => {
        const mensual = o.precio ? mensualidadMinima(o.precio) : null;
        const verIncluye = abierta === o.id;
        return (
          <li key={o.id} className="rounded-3xl border bg-white p-4 shadow-sm">
            <div className="flex gap-3">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-primary/10">
                {o.foto ? (
                  <Image src={o.foto} alt="" fill sizes="64px" className="object-cover" />
                ) : (
                  <Building2 className="absolute inset-0 m-auto h-7 w-7 text-primary" aria-hidden />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="flex flex-wrap gap-1">
                  {esPedido(o) && (
                    <span className="mb-1 inline-block rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-white">Tu hospital</span>
                  )}
                  {o.id === masBarata && (
                    <span className="mb-1 inline-block rounded-full bg-[#c8f031] px-2 py-0.5 text-xs font-bold text-navy">Menor precio</span>
                  )}
                </span>
                <p className="font-semibold leading-tight text-navy">{o.lugar}</p>
                <p className="text-xs text-muted-foreground">{ciudad}</p>
                {!!o.doctores?.length && <p className="mt-0.5 text-sm text-navy">Con {o.doctores.join(" o ")}</p>}
              </div>
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                {o.precio ? (
                  <p className="text-2xl font-bold tracking-tight text-navy">
                    {o.desde && <span className="text-sm font-medium text-muted-foreground">desde </span>}
                    {formatPrice(o.precio, 0)}
                  </p>
                ) : (
                  <p className="font-semibold text-navy">
                    Precio por confirmar
                    {esPedido(o) && <span className="block text-xs font-normal text-slate-600">Todavía no hay precio publicado en este hospital.</span>}
                  </p>
                )}
                {mensual && (
                  <p className="text-xs font-medium text-primary">
                    o {formatPrice(mensual.monthly, 0)} al mes a {mensual.meses} meses
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onElegir(o)}
                aria-label={`Elegir ${o.lugar}`}
                className="min-h-11 rounded-full bg-primary px-6 text-sm font-semibold text-white hover:brightness-110"
              >
                Elegir
              </button>
            </div>
            {o.lugar === HOSPITAL_POR_CONFIRMAR && o.incluye.length === 0 && (
              <p className="mt-2 text-xs text-muted-foreground">Te confirmamos por escrito el hospital y qué incluye el precio.</p>
            )}
            {o.incluye.length > 0 && (
              <>
                <button
                  type="button"
                  aria-expanded={verIncluye}
                  onClick={() => setAbierta(verIncluye ? null : o.id)}
                  className="mt-1 flex min-h-11 items-center gap-1 text-sm font-semibold text-primary"
                >
                  Qué incluye <ChevronDown className={cn("h-4 w-4 transition", verIncluye && "rotate-180")} aria-hidden />
                </button>
                {verIncluye && (
                  <ul className="space-y-1.5 pb-1 text-sm">
                    {o.incluye.map((c, j) => (
                      <li key={j} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {c}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </li>
        );
      })}
      {onCompararTodos && (
        <li>
          <button type="button" onClick={onCompararTodos} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-primary/30 bg-white px-5 text-sm font-semibold text-primary hover:bg-primary/5">
            <Columns3 className="h-4 w-4" aria-hidden /> Comparar con otros hospitales
          </button>
        </li>
      )}
      <li>
        <button
          type="button"
          onClick={() => onElegir(null)}
          className="flex w-full items-center gap-3 rounded-3xl border border-dashed border-primary/40 p-4 text-left hover:bg-primary/5"
        >
          <Headset className="h-6 w-6 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="block font-semibold text-navy">{opciones.length ? "Que me recomienden" : "Continuar con un coordinador"}</span>
            <span className="block text-sm text-muted-foreground">
              {opciones.length ? "Un coordinador te dice cuál te conviene." : "Te mandamos hospitales y precio por escrito."}
            </span>
          </span>
        </button>
      </li>
    </ul>
    )}
    </>
  );
}
