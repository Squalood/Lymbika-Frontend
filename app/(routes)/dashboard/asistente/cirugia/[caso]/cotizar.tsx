"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { emitirCotizacion, type FilaPrecio } from "../../paquetes/acciones";
import type { VistaCaso } from "../../paquetes/tipos";

/**
 * Cotizar un caso (1-ene-2027, Dr. Parra): de 1 a 4 hospitales en una sola cotización. El que tiene
 * precio autorizado en el paquete sale con él; al que no, se le escribe el precio. Un precio escrito a
 * mano solo lo emite dirección: lo de los demás le llega como propuesta y lo autoriza de un toque.
 */

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const numero = (t: string) => Number(t.replace(/[^\d.]/g, "")) || 0;
const campo = "mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-[15px] text-[#102443]";
const MAX = 4;

type Fila = { hospital: string; autorizado: number | null; precio: string; puesto: boolean };

function filasDe(v: VistaCaso): Fila[] {
  const con = v.hospitalesConPrecio ?? [];
  const propuesta = v.propuesta?.precios ?? [];
  const h = v.solicitud?.hoja.hospital;
  const pedidos = (h?.opciones?.length ? h.opciones.map((o) => o.nombre) : [h?.nombre, v.hospital?.nombre]).filter((x): x is string => Boolean(x));
  const nombres = [...new Set([...propuesta.map((p) => p.hospital), ...pedidos, ...con.map((x) => x.nombre)])];
  // Marcados: lo propuesto; si no hay, lo que pidió el médico; si no pidió, los que tienen precio.
  const elegidos = (propuesta.length ? propuesta.map((p) => p.hospital) : pedidos.length ? pedidos : nombres).slice(0, MAX);
  return nombres.map((hospital) => ({
    hospital,
    autorizado: con.find((x) => x.nombre === hospital)?.precio ?? null,
    precio: propuesta.find((p) => p.hospital === hospital)?.importe.toString() ?? "",
    puesto: elegidos.includes(hospital),
  }));
}

export default function Cotizar({ v, ocupado, correr }: { v: VistaCaso; ocupado: boolean; correr: (f: () => ReturnType<typeof emitirCotizacion>) => void }) {
  const [filas, setFilas] = useState(() => filasDe(v));
  // 15 días es lo que se usa en las cotizaciones; quien emite lo puede cambiar.
  const [vigencia, setVigencia] = useState(() => v.propuesta?.vigenteHasta || new Date(Date.now() + 15 * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Ciudad_Juarez" }));
  const [motivo, setMotivo] = useState("");
  const [incluye, setIncluye] = useState(() => (v.propuesta?.incluye ?? []).join("\n"));
  const [otro, setOtro] = useState("");

  const puestos = filas.filter((f) => f.puesto);
  const aMano = puestos.some((f) => f.autorizado == null);
  const faltaPrecio = puestos.some((f) => f.autorizado == null && !numero(f.precio));
  const lleno = puestos.length >= MAX;
  const cambiar = (hospital: string, c: Partial<Fila>) => setFilas((xs) => xs.map((x) => (x.hospital === hospital ? { ...x, ...c } : x)));

  function agregar() {
    const hospital = otro.trim();
    if (hospital.length < 2) return;
    setFilas((xs) => (xs.some((x) => x.hospital.toLowerCase() === hospital.toLowerCase()) ? xs : [...xs, { hospital, autorizado: null, precio: "", puesto: !lleno }]));
    setOtro("");
  }

  const mandar = () =>
    correr(async () => {
      const precios: FilaPrecio[] = puestos.map((f) => ({ hospital: f.hospital, importe: f.autorizado == null ? numero(f.precio) : null }));
      const r = await emitirCotizacion(v.caso.documentId, { vigenteHasta: vigencia, precios, motivo: motivo.trim(), incluye: incluye.split("\n").map((x) => x.trim()).filter(Boolean) });
      if (r.ok) setMotivo("");
      return r;
    });

  const cuantas = puestos.length > 1 ? `${puestos.length} opciones` : "";
  const texto = aMano ? (v.puedeAutorizar ? `Autorizar y cotizar ${cuantas}` : "Mandar a dirección para autorizar") : `Cotizar ${cuantas}`;

  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-4" open={!v.cotizacion}>
      <summary className="cursor-pointer text-[17px] font-semibold text-[#102443]">{v.cotizacion ? "Hacer otra cotización" : "Cotizar"}</summary>
      {v.propuesta && (
        <p role="status" className="mt-2 rounded-xl bg-[#E9F0FF] px-3 py-2 text-[14px] text-[#102443]">
          {v.puedeAutorizar ? `${v.propuesta.por} propuso estos precios. Revísalos y autoriza.` : "Ya se mandó a dirección. Falta que la autorice; si cambias algo, mándala otra vez."}
        </p>
      )}
      <div className="mt-3 space-y-2" role="group" aria-label="Hospitales de la cotización">
        {filas.map((f) => (
          <div key={f.hospital} className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-[15px] text-[#102443] ${f.puesto ? "border-[#2459E8] bg-[#F3F7FF]" : "border-slate-200"}`}>
            <label className="flex min-h-12 min-w-0 flex-1 items-center gap-3">
              <input type="checkbox" checked={f.puesto} disabled={!f.puesto && lleno} onChange={() => cambiar(f.hospital, { puesto: !f.puesto })} className="h-5 w-5 shrink-0" />
              <span className="min-w-0">{f.hospital}</span>
            </label>
            {f.autorizado != null ? (
              <b>{pesos(f.autorizado)}</b>
            ) : (
              f.puesto && <input inputMode="decimal" aria-label={`Precio en ${f.hospital}`} placeholder="$ Precio" value={f.precio} onChange={(e) => cambiar(f.hospital, { precio: e.target.value })} onBlur={() => numero(f.precio) && cambiar(f.hospital, { precio: numero(f.precio).toLocaleString("es-MX") })} className="h-10 w-28 shrink-0 rounded-lg border border-slate-300 bg-white px-2 text-right text-[16px] font-semibold" />
            )}
          </div>
        ))}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); agregar(); }}>
          <input aria-label="Otro hospital" placeholder="Otro hospital" value={otro} onChange={(e) => setOtro(e.target.value)} className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-[16px]" />
          <button type="submit" disabled={otro.trim().length < 2} className="inline-flex h-11 items-center gap-1 rounded-xl border border-slate-200 px-3 text-[14px] font-semibold text-[#2459E8] disabled:opacity-50"><Plus className="h-4 w-4" /> Agregar</button>
        </form>
      </div>
      {aMano && (
        <label className="mt-3 block text-[13px] text-slate-600">
          Qué incluye (uno por línea, lo ve el paciente)
          <textarea rows={3} value={incluye} onChange={(e) => setIncluye(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-[16px] text-[#102443]" />
        </label>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-[13px] text-slate-600">Vale hasta<input type="date" value={vigencia} onChange={(e) => setVigencia(e.target.value)} className={campo} /></label>
        {v.cotizacion && <label className="text-[13px] text-slate-600">Por qué cambia<input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} /></label>}
      </div>
      <button type="button" onClick={mandar} disabled={ocupado || !vigencia || !puestos.length || faltaPrecio || (Boolean(v.cotizacion) && !motivo.trim())} className="mt-3 h-12 w-full rounded-xl bg-[#2459E8] px-3 text-[15px] font-semibold text-white disabled:opacity-50">{texto.trim()}</button>
      {faltaPrecio && <p className="mt-1 text-[13px] text-slate-600">Escribe el precio total de cada hospital marcado, o desmárcalo.</p>}
      {(v.cotizaciones ?? []).length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 text-[13px] text-slate-600">
          {v.cotizaciones!.map((c) => (
            <li key={c.version} className="flex justify-between gap-2 py-1.5">
              <span>v{c.version} · {c.hospital} · {c.emitidaPor}{c.motivo ? ` · ${c.motivo}` : ""}</span>
              <span className={c.estado === "vigente" ? "font-semibold text-[#102443]" : "text-slate-400 line-through"}>{(c.opciones?.length ?? 0) > 1 && !c.elegida ? "desde " : ""}{pesos(c.importe)}</span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
