"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { buscarProcedimientos, nombreSencillo, TERMINOS_FRECUENTES } from "@/lib/case/buscar-procedimiento";
import { guardarSeleccion } from "@/lib/case/seleccion";
import { formatPrice } from "@/lib/format-price";
import { NOMBRE_CIUDAD, rutaCotizar, type CiudadRed } from "@/lib/hospitales-red";
import { medir } from "@/lib/embudo";
import { cn } from "@/lib/utils";

export type CirugiaRapida = {
  slug: string;
  nombre: string;
  especialidad: string | null;
  popular: boolean;
  /** Tarifa más baja publicada en Ciudad Juárez; null = por confirmar. */
  precio: number | null;
  /** Hospitales con tarifa publicada. */
  sedes: number;
  /** Mensualidad más baja y su plazo; null si el precio no alcanza el piso de financiamiento. */
  mensual: { monto: number; meses: number } | null;
  /** Página del procedimiento, si tiene. */
  href: string | null;
};

const EJEMPLOS = ["vesícula", "hernia inguinal"];
const CIUDADES: CiudadRed[] = ["juarez", "delicias"];

/**
 * «¿Qué cirugía te indicaron?»: busca como habla el paciente, enseña el precio y lleva a comparar
 * hospitales con cirugía y ciudad puestas. Nada viene preseleccionado. En Delicias no hay tarifas
 * capturadas: nunca se enseña ahí un precio de Juárez.
 */
export default function BuscadorCirugia({ cirugias, pago, compacto = false }: { cirugias: CirugiaRapida[]; pago?: "seguro"; compacto?: boolean }) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [ciudad, setCiudad] = useState<CiudadRed>("juarez");
  const [elegida, setElegida] = useState<CirugiaRapida | null>(null);
  const terminos = useMemo(() => TERMINOS_FRECUENTES.filter((t) => buscarProcedimientos(cirugias, t).length), [cirugias]);
  // Sin escribir: un ejemplo con precio de lo que más se busca.
  const ejemplos = useMemo(() => {
    return EJEMPLOS.flatMap((t) => buscarProcedimientos(cirugias, t).find((x) => x.precio) ?? []);
  }, [cirugias]);
  const resultados = useMemo(() => buscarProcedimientos(cirugias, texto), [cirugias, texto]);
  const lista = texto.trim() ? resultados.slice(0, 5) : ejemplos;
  const enDelicias = ciudad === "delicias";

  const recordar = (c: CirugiaRapida, donde: CiudadRed) => guardarSeleccion({ servicio: c.slug, nombre: c.nombre, ciudad: donde, hospital: null });
  const elegir = (c: CirugiaRapida) => {
    setElegida(c);
    recordar(c, ciudad);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold leading-tight">¿Qué cirugía te indicaron?</label>
        <div role="group" aria-label="Ciudad donde te quieres atender" className="flex shrink-0 rounded-full bg-slate-100 p-0.5">
          {CIUDADES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={ciudad === c}
              aria-label={NOMBRE_CIUDAD[c]}
              onClick={() => {
                setCiudad(c);
                if (elegida) recordar(elegida, c);
              }}
              className={cn("min-h-9 rounded-full px-3 text-xs font-semibold transition", ciudad === c ? "bg-white text-primary shadow-sm" : "text-navy/70")}
            >
              {c === "juarez" ? "Juárez" : "Delicias"}
            </button>
          ))}
        </div>
      </div>

      {elegida ? (
        <div className="mt-2.5" aria-live="polite">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-primary/5 py-2 pl-4 pr-1.5 ring-1 ring-primary/20">
            <span className="min-w-0">
              <span className="block font-semibold leading-tight">{nombreSencillo(elegida)}</span>
              {nombreSencillo(elegida) !== elegida.nombre && <span className="block text-xs text-slate-600">{elegida.nombre}</span>}
            </span>
            <button type="button" onClick={() => setElegida(null)} aria-label="Cambiar cirugía" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-primary/10">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            {enDelicias || !elegida.precio ? (
              <p className="text-sm text-slate-700">
                <strong className="block text-xl text-navy">Precio por confirmar</strong>
                Un coordinador te cotiza en {NOMBRE_CIUDAD[ciudad]}, por escrito.
              </p>
            ) : (
              <div>
                <p className="text-xs text-slate-600">Desde, en Ciudad Juárez</p>
                <p className="text-3xl font-bold leading-none tracking-tight">{formatPrice(elegida.precio, 0)}</p>
                {elegida.mensual && (
                  <p className="mt-1 text-sm font-medium text-primary">o {formatPrice(elegida.mensual.monto, 0)} al mes a {elegida.mensual.meses} meses</p>
                )}
              </div>
            )}
            {elegida.href && !enDelicias && (
              <Link href={elegida.href} onClick={() => medir({ tipo: "acceso", destino: "cirugias", resultado: "paquete" })} className="flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary hover:underline">
                Qué incluye
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden />
            <input
              id={id}
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 80))}
              placeholder="Ej. vesícula, hernia, rodilla"
              autoComplete="off"
              className="h-[3.25rem] w-full rounded-2xl border border-slate-300 bg-white pl-12 pr-3 text-base outline-none placeholder:text-slate-500 focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
          </div>
          {!texto && !compacto && (
            <ul className="-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Búsquedas frecuentes">
              {terminos.map((t) => (
                <li key={t} className="shrink-0">
                  <button type="button" onClick={() => setTexto(t)} className="min-h-9 rounded-full bg-slate-100 px-3 text-xs font-semibold text-navy/80 hover:bg-primary/10 hover:text-primary">{t}</button>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-2 divide-y divide-slate-100" aria-live="polite" aria-label={texto ? "Resultados" : "Ejemplos con precio"}>
            {lista.map((c) => (
              <li key={c.slug}>
                <button type="button" onClick={() => elegir(c)} className="group flex min-h-12 w-full items-center justify-between gap-3 rounded-lg px-1 py-1.5 text-left hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">{nombreSencillo(c)}</span>
                    {texto && nombreSencillo(c) !== c.nombre && <span className="block truncate text-xs text-slate-600">{c.nombre}</span>}
                  </span>
                  <span className="shrink-0 text-right text-sm font-bold">
                    {enDelicias || !c.precio ? <span className="text-xs font-medium text-slate-600">Por confirmar</span> : <><span className="text-xs font-normal text-slate-600">desde </span>{formatPrice(c.precio, 0)}</>}
                  </span>
                </button>
              </li>
            ))}
            {texto.trim() && !resultados.length && (
              <li className="py-3 text-sm text-slate-700">No la encontramos con ese nombre. Continúa y un coordinador la busca contigo.</li>
            )}
          </ul>
        </>
      )}

      <Link
        href={rutaCotizar({ servicio: elegida?.slug, ciudad, pago })}
        onClick={() => medir({ tipo: "acceso", destino: "cirugias", resultado: "cotizacion" })}
        className="mt-3 flex min-h-[3.25rem] items-center justify-center gap-2 rounded-2xl bg-[#c8f031] px-5 text-base font-bold text-navy transition hover:brightness-95"
      >
        {!elegida ? "Cotizar mi cirugía" : enDelicias || !elegida.precio ? "Pedir mi cotización" : elegida.sedes > 1 ? `Comparar ${elegida.sedes} hospitales` : "Ver mi cotización"}
        <ArrowRight className="h-5 w-5" aria-hidden />
      </Link>
    </div>
  );
}
