"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { miCuenta } from "../medico/cuenta/acciones";
import { Diferencia, Neta } from "../medico/cuenta/caratula-general";
import { pesos, type Cuenta, type Renglon, type Totales } from "../medico/cuenta/tipos";
import MisLugares from "./mis-lugares";

const tarjeta = "rounded-[1.4rem] bg-white p-4 ring-1 ring-slate-200/70";
const mas = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const lunes = (dia: string) => mas(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
const fecha = (dia: string) => new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));

const PERIODOS = [
  { id: "hoy", t: "Hoy", rango: (h: string) => [h, h] },
  { id: "semana", t: "Semana", rango: (h: string) => [lunes(h), h] },
  { id: "anterior", t: "Semana pasada", rango: (h: string) => [mas(lunes(h), -7), mas(lunes(h), -1)] },
  { id: "mes", t: "Mes", rango: (h: string) => [`${h.slice(0, 7)}-01`, h] },
] as const;

function sumar(rs: Renglon[]): Totales {
  const t: Totales = { consultas: 0, procedimientos: 0, efectivo: 0, tarjeta: 0, otros: 0, neta: 0, sinPrecio: 0 };
  for (const r of rs) {
    for (const k of ["consultas", "procedimientos", "efectivo", "tarjeta", "otros", "sinPrecio"] as const) t[k] = Math.round((t[k] + r[k]) * 100) / 100;
    t.neta = t.neta == null || r.neta == null ? null : Math.round((t.neta + r.neta) * 100) / 100;
  }
  return t;
}

export default function MiCuenta({ inicial }: { inicial: Cuenta }) {
  const [cuenta, setCuenta] = useState(inicial);
  const [periodo, setPeriodo] = useState<string>("semana");
  const [por, setPor] = useState<"dia" | "lugar">("dia");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    let vigente = true;
    const p = PERIODOS.find((x) => x.id === periodo)!;
    const [desde, hasta] = p.rango(inicial.hoy);
    setCargando(true);
    void miCuenta(desde, hasta)
      .catch(() => ({ ok: false as const, error: "Sin conexión." }))
      .then((r) => {
        if (!vigente) return;
        setCargando(false);
        setError(r.ok ? null : r.error);
        // Los lugares se quedan como están: traen el precio publicado y lo que acaba de editar.
        if (r.ok) setCuenta((c) => ({ ...r.data, lugares: c.lugares }));
      });
    return () => {
      vigente = false;
    };
  }, [periodo, inicial.hoy]);

  const grupos = useMemo(() => {
    const m = new Map<string, Renglon[]>();
    for (const r of cuenta.renglones) m.set(por === "dia" ? r.dia : r.lugar, [...(m.get(por === "dia" ? r.dia : r.lugar) ?? []), r]);
    return [...m.entries()].map(([k, rs]) => ({ k, titulo: por === "dia" ? fecha(k) : rs[0].nombre, detalle: por === "dia" ? [...new Set(rs.map((r) => r.nombre))].join(" · ") : `${rs.length} ${rs.length === 1 ? "día" : "días"}`, t: sumar(rs) }));
  }, [cuenta.renglones, por]);
  const difs = cuenta.renglones.filter((r) => r.caja && (r.consultas !== r.caja.consultas || r.procedimientos !== r.caja.procedimientos));
  const t = cuenta.total;
  const chip = (on: boolean) => `h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${on ? "bg-[#102443] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`;

  return (
    <>
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        {PERIODOS.map((p) => <button key={p.id} type="button" aria-pressed={periodo === p.id} onClick={() => setPeriodo(p.id)} className={chip(periodo === p.id)}>{p.t}</button>)}
      </div>
      {error && <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">{error}</p>}
      <section className={tarjeta} aria-busy={cargando}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Consultas", String(t.consultas)], ["Procedimientos", String(t.procedimientos)], ["Efectivo", pesos(t.efectivo)], ["Tarjeta", pesos(t.tarjeta)], ...(t.otros ? [["Otros pagos", pesos(t.otros)]] : [])].map(([k, v]) => (
            <div key={k}><p className="text-xs text-slate-500">{k}</p><p className="text-[1.35rem] font-semibold tabular-nums leading-tight text-[#102443]">{v}</p></div>
          ))}
        </div>
        <Neta neta={t.neta} renglones={cuenta.renglones} />
      </section>

      <section className={tarjeta} aria-labelledby="historial">
        <div className="flex items-center justify-between gap-2">
          <h2 id="historial" className="flex items-center gap-2 text-[15px] font-semibold text-[#102443]">Historial {cargando && <LoaderCircle className="h-4 w-4 animate-spin text-slate-400" />}</h2>
          <div className="flex rounded-full bg-slate-100 p-0.5" role="group" aria-label="Agrupar">
            {(["dia", "lugar"] as const).map((x) => <button key={x} type="button" aria-pressed={por === x} onClick={() => setPor(x)} className={`h-11 rounded-full px-4 text-[13px] font-semibold ${por === x ? "bg-white text-[#102443] shadow-sm" : "text-slate-500"}`}>{x === "dia" ? "Por día" : "Por lugar"}</button>)}
          </div>
        </div>
        {!grupos.length && !cargando && <p className="py-4 text-sm text-slate-500">Sin consultas ni procedimientos en este periodo.</p>}
        <ul className="divide-y divide-slate-100">
          {grupos.map((g) => (
            <li key={g.k} className="flex items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-[#102443] first-letter:uppercase">{g.titulo}</span>
                <span className="block truncate text-xs text-slate-500">{g.detalle}</span>
                <span className="block text-[13px] text-slate-600">{g.t.consultas} {g.t.consultas === 1 ? "consulta" : "consultas"} · {g.t.procedimientos} {g.t.procedimientos === 1 ? "procedimiento" : "procedimientos"}</span>
              </span>
              <span className="text-right">
                <span className="block text-[15px] font-semibold tabular-nums text-[#102443]">{pesos(g.t.efectivo + g.t.tarjeta + g.t.otros)}</span>
                <span className="block text-xs text-[#00716b]">{g.t.neta == null ? "neta por calcular" : `neta ${pesos(g.t.neta)}`}</span>
              </span>
            </li>
          ))}
        </ul>
        {difs.map((r) => <Diferencia key={r.dia + r.lugar} r={{ ...r, nombre: `${fecha(r.dia)}, ${r.nombre}` }} />)}
      </section>

      <MisLugares lugares={cuenta.lugares} onCambio={(lugares) => setCuenta((c) => ({ ...c, lugares }))} />
    </>
  );
}
