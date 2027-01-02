"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check, MessageCircle, Printer } from "lucide-react";
import type { Cotizacion, VistaCaso } from "../../paquetes/tipos";

/**
 * Comparativo para el paciente (1-ene-2027, Dr. Parra: la propuesta de valor es darle varias
 * opciones): cada hospital con su total, lo que incluye y hasta cuándo vale. Se manda por WhatsApp
 * (lo envía la persona) o se guarda como PDF. Solo totales: nunca honorarios ni costos.
 */

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const dia = (v: string) => new Date(`${v.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** El hospital ya es el título de la opción: «Paciente Star Médica» no se repite como concepto. */
const conceptos = (xs: string[]) => xs.filter((x) => !/^paciente\s/i.test(x));

export const opcionesDe = (c: Cotizacion) => (c.opciones?.length ? c.opciones : [{ hospital: c.hospital, importe: c.importe, conceptos: c.conceptos, noIncluye: c.noIncluye }]);

function mensaje(v: VistaCaso, c: Cotizacion) {
  const ops = opcionesDe(c);
  const cirugia = c.cirugia ?? v.paquete?.cirugia ?? v.solicitud?.hoja.cirugia ?? "tu cirugía";
  return [
    `Hola, ${v.caso.paciente}. ${ops.length > 1 ? `Estas son tus opciones para ${cirugia}` : `Esta es tu cotización para ${cirugia}`}${v.cirujano ? ` con ${v.cirujano.nombre}` : ""}:`,
    "",
    ...ops.map((o, i) => `${ops.length > 1 ? `${i + 1}. ` : ""}${o.hospital}: ${pesos(o.importe)} MXN`),
    "",
    `Precio vigente hasta el ${dia(c.vigenteHasta)}.`,
    ops.length > 1 ? "¿Cuál prefieres? Con tu respuesta apartamos el hospital." : "¿Te ayudamos a programarla?",
  ].join("\n");
}

// La hoja se cuelga de <body>: al imprimir se quita todo lo demás y no quedan páginas en blanco.
const CSS = `@media print { @page { size: letter; margin: 14mm; } body > *:not(#hoja-opciones) { display: none !important; } #hoja-opciones { display: block !important; } }`;
const sinCambios = () => () => {};

export default function OpcionesCotizadas({ v, ocupado, onElegir }: { v: VistaCaso; ocupado: boolean; onElegir: (hospital: string) => void }) {
  const c = v.cotizacion;
  const enNavegador = useSyncExternalStore(sinCambios, () => true, () => false);
  if (!c) return null;
  const ops = opcionesDe(c);
  const varias = ops.length > 1;
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4" aria-label="Cotización">
      <div>
        <h2 className="text-[17px] font-semibold text-[#102443]">{varias ? `${ops.length} opciones para tu paciente` : "Cotización para tu paciente"}</h2>
        <p className={`text-[13px] ${c.vencida ? "font-semibold text-amber-700" : "text-slate-600"}`}>{c.vencida ? "Venció el" : "Vale hasta el"} {dia(c.vigenteHasta)}</p>
      </div>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {ops.map((o) => {
          const suya = c.elegida === o.hospital;
          return (
            <li key={o.hospital} className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-3 ${suya ? "bg-[#E6F8F6]" : ""}`}>
              <span className="min-w-0">
                <span className="block text-[15px] font-medium text-[#102443]">{o.hospital}</span>
                <span className="block text-[17px] font-semibold text-[#102443]">{pesos(o.importe)}</span>
              </span>
              {suya ? (
                <span className="inline-flex items-center gap-1 text-[14px] font-semibold text-[#0b5f5a]"><Check className="h-4 w-4" /> Eligió esta</span>
              ) : (
                v.puedeElegirOpcion && <button type="button" disabled={ocupado} onClick={() => onElegir(o.hospital)} className="h-11 rounded-xl border border-slate-200 px-3 text-[14px] font-semibold text-[#2459E8] disabled:opacity-50">El paciente eligió esta</button>
              )}
            </li>
          );
        })}
      </ul>
      {!c.vencida && (
        <div className="flex gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(mensaje(v, c))}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b7a43] px-3 text-[15px] font-semibold text-white"><MessageCircle className="h-5 w-5" /> Mandar por WhatsApp</a>
          <button type="button" onClick={() => window.print()} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-[15px] font-semibold text-[#102443]"><Printer className="h-5 w-5" /> PDF</button>
        </div>
      )}

      <style>{CSS}</style>
      {enNavegador && createPortal(<div id="hoja-opciones" className="hidden bg-white text-[13px] leading-snug text-slate-900">
        <div className="flex items-start justify-between border-b-2 border-[#2459E8] pb-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- en impresión next/image no siempre alcanza a cargar */}
          <img src="/logos/logo-lymbika.svg" alt="Lymbika" className="h-12 w-auto" />
          <div className="text-right"><p className="text-[18px] font-semibold">Cotización de cirugía</p><p>{v.caso.folio} · versión {c.version}</p></div>
        </div>
        <p className="mt-5 text-[20px] font-semibold">{v.caso.paciente}</p>
        <p>{[c.cirugia ?? v.paquete?.cirugia, c.paquete].filter(Boolean).join(" · ")}</p>
        {v.cirujano && <p>Cirujano: {v.cirujano.nombre}</p>}
        <div className="mt-6 grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(ops.length, 2)}, 1fr)` }}>
          {ops.map((o) => (
            <div key={o.hospital} className="break-inside-avoid rounded-lg border border-slate-300 p-4">
              <p className="text-[15px] font-semibold">{o.hospital}</p>
              <p className="my-1 text-[22px] font-semibold">{pesos(o.importe)} <span className="text-[12px] font-normal">MXN</span></p>
              {conceptos(o.conceptos).length > 0 && <><p className="mt-2 font-semibold">Incluye</p><ul className="list-disc pl-4">{conceptos(o.conceptos).map((x) => <li key={x}>{x}</li>)}</ul></>}
              {o.noIncluye.length > 0 && <><p className="mt-2 font-semibold">No incluye</p><ul className="list-disc pl-4">{o.noIncluye.map((x) => <li key={x}>{x}</li>)}</ul></>}
            </div>
          ))}
        </div>
        <p className="mt-6">Vigente hasta el {dia(c.vigenteHasta)}. {varias ? "Para apartar, dinos qué hospital prefieres." : ""}</p>
      </div>, document.body)}
    </section>
  );
}
