"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { pesos, type Lugar, type MovimientoHoy } from "./tipos";

/**
 * Procedimientos con − y + (un toque). En un lugar de Lymbika el precio lo pone dirección y el conteo
 * no es un cobro; en los suyos cuenta con su precio. `consulta`: solo los de la consulta abierta.
 */
export default function Procedimientos({ lugar, vigentes, consulta, onSumar, onQuitar, onAgregar }: {
  lugar: Lugar;
  vigentes: MovimientoHoy[];
  consulta?: string;
  onSumar: (nombre: string) => void;
  onQuitar: (opKey: string) => void;
  onAgregar?: (nombre: string, precio: string) => Promise<string | null>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const boton = "grid h-12 w-12 shrink-0 place-items-center rounded-full transition active:scale-95 disabled:opacity-30";
  return (
    <div className="divide-y divide-slate-100">
      {lugar.procedimientos.map((p) => {
        const suyos = vigentes.filter((m) => m.tipo === "procedimiento" && m.lugar === lugar.clave && m.nombre?.toLowerCase() === p.nombre.toLowerCase() && (!consulta || m.consulta === consulta));
        return (
          <div key={p.nombre} className="flex items-center gap-2 py-1.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium text-[#102443]">{p.nombre}</span>
              <span className="block text-xs text-slate-500">{p.precio != null ? pesos(p.precio) : lugar.tipo === "lymbika" ? "Precio en caja" : "Sin precio"}</span>
            </span>
            <button type="button" className={`${boton} bg-slate-100 text-[#102443]`} aria-label={`Quitar ${p.nombre}`} disabled={!suyos.length} onClick={() => onQuitar(suyos[suyos.length - 1].opKey)}><Minus className="h-5 w-5" /></button>
            <span className="w-7 text-center text-lg font-semibold tabular-nums text-[#102443]" aria-live="polite">{suyos.length}</span>
            <button type="button" className={`${boton} bg-[#2459E8] text-white`} aria-label={`Sumar ${p.nombre}`} onClick={() => onSumar(p.nombre)}><Plus className="h-5 w-5" /></button>
          </div>
        );
      })}
      {onAgregar && (abierto ? (
        <form
          className="flex flex-wrap gap-2 py-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await onAgregar(nombre, precio);
            setError(r);
            if (!r) {
              setNombre("");
              setPrecio("");
              setAbierto(false);
            }
          }}
        >
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Procedimiento" aria-label="Procedimiento" maxLength={60} className="h-11 min-w-0 flex-[2] rounded-xl border border-slate-200 px-3 text-base" />
          {lugar.tipo !== "lymbika" && <input value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="Precio" aria-label="Precio" inputMode="decimal" className="h-11 w-24 rounded-xl border border-slate-200 px-3 text-base" />}
          <button className="h-11 rounded-xl bg-[#2459E8] px-4 text-sm font-semibold text-white">Agregar</button>
          {error && <p className="w-full text-sm text-red-700" role="alert">{error}</p>}
        </form>
      ) : (
        <button type="button" onClick={() => setAbierto(true)} className="flex min-h-11 w-full items-center gap-1.5 text-sm font-semibold text-[#2459E8]"><Plus className="h-4 w-4" /> Agregar otro</button>
      ))}
    </div>
  );
}
