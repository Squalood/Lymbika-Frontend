"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { guardarLugar } from "../medico/cuenta/acciones";
import { DIAS, DIA_CORTO, horarioCorto, pesos, type Lugar } from "../medico/cuenta/tipos";

const campo = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-[#102443] outline-none focus:border-[#2459E8]";
type Turno = { dias: string[]; inicio: string; fin: string };

/** Días con el mismo horario en un solo renglón. */
const aTurnos = (l: Lugar | null): Turno[] => {
  const t: Turno[] = [];
  for (const b of l?.horario ?? []) {
    const x = t.find((y) => y.inicio === b.inicio && y.fin === b.fin);
    if (x) x.dias.push(b.dia);
    else t.push({ dias: [b.dia], inicio: b.inicio, fin: b.fin });
  }
  return t;
};

export default function MisLugares({ lugares, onCambio }: { lugares: Lugar[]; onCambio: (l: Lugar[]) => void }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const alGuardar = (nuevos: Lugar[]) => {
    // El precio publicado de Lymbika que ya se mostraba se conserva.
    onCambio(nuevos.map((n) => (n.tipo === "lymbika" && n.precio == null ? { ...n, precio: lugares.find((l) => l.clave === n.clave)?.precio ?? null } : n)));
    setAbierto(null);
  };
  return (
    <section id="lugares" className="scroll-mt-20 space-y-2" aria-labelledby="lugares-t">
      <h2 id="lugares-t" className="px-1 text-[15px] font-semibold text-[#102443]">Mis lugares</h2>
      {lugares.map((l) => (
        <div key={l.clave} className="rounded-[1.4rem] bg-white p-4 ring-1 ring-slate-200/70">
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[#102443]">{l.nombre}</span>
              <span className="block text-xs text-slate-500">{horarioCorto(l)}{l.precio != null ? ` · ${pesos(l.precio)}` : l.tipo === "privada" ? " · precio libre" : ""}{l.gana != null ? ` · ganas ${pesos(l.gana)}` : ""}</span>
            </span>
            {l.tipo === "lymbika" ? <span className="shrink-0 text-xs text-slate-500">Lo define dirección</span> : <button type="button" onClick={() => setAbierto(abierto === l.clave ? null : l.clave)} aria-expanded={abierto === l.clave} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-[#2459E8]">{abierto === l.clave ? "Cerrar" : "Editar"}</button>}
          </div>
          {abierto === l.clave && <Editor lugar={l} clave={l.clave} onGuardado={alGuardar} />}
        </div>
      ))}
      {abierto === "nuevo" ? (
        <div className="rounded-[1.4rem] bg-white p-4 ring-1 ring-slate-200/70"><Editor lugar={null} clave={null} onGuardado={alGuardar} /></div>
      ) : (
        <button type="button" onClick={() => setAbierto("nuevo")} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#2459E8]/40 text-sm font-semibold text-[#2459E8]"><Plus className="h-4 w-4" /> Agregar lugar</button>
      )}
    </section>
  );
}

function Editor({ lugar, clave, onGuardado }: { lugar: Lugar | null; clave: string | null; onGuardado: (l: Lugar[]) => void }) {
  // La clave nace una vez: reintentar sin conexión no crea dos lugares.
  const [id] = useState(() => clave ?? `ajeno:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  const [nombre, setNombre] = useState(lugar?.nombre ?? "");
  const [precio, setPrecio] = useState(lugar?.precio?.toString() ?? "");
  const [tipo, setTipo] = useState<"porcentaje" | "fijo">(lugar?.comisionTipo ?? "porcentaje");
  const [comision, setComision] = useState(lugar?.comisionValor?.toString() ?? "");
  const [turnos, setTurnos] = useState<Turno[]>(() => (aTurnos(lugar).length ? aTurnos(lugar) : lugar?.tipo === "privada" ? [] : [{ dias: [], inicio: "09:00", fin: "14:00" }]));
  const [procs, setProcs] = useState((lugar?.procedimientos ?? [{ nombre: "Inyección", precio: null }, { nombre: "Certificado", precio: null }]).map((p) => ({ nombre: p.nombre, precio: p.precio?.toString() ?? "" })));
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (i: number, c: Partial<Turno>) => setTurnos((t) => t.map((x, j) => (j === i ? { ...x, ...c } : x)));

  async function guardar(activo = true) {
    setOcupado(true);
    setError(null);
    const r = await guardarLugar(id, {
      nombre, precio: precio.trim(), comisionTipo: tipo, comisionValor: comision.trim(), activo,
      horario: turnos.flatMap((t) => t.dias.map((dia) => ({ dia, inicio: t.inicio, fin: t.fin }))),
      procedimientos: procs.map((p) => ({ nombre: p.nombre, precio: p.precio.trim() })),
    }).catch(() => null);
    setOcupado(false);
    if (!r?.ok) return setError(r?.error ?? "Sin conexión. Intenta de nuevo.");
    toast.success(activo ? "Lugar guardado" : "Lugar quitado. Su historial se conserva.");
    onGuardado(r.data.lugares);
  }

  return (
    <form className="mt-3 space-y-4" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <label className="block text-xs font-medium text-slate-500">Nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} placeholder="Farmacia o consultorio" className={`mt-1 ${campo}`} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs font-medium text-slate-500">Precio de consulta<input value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="decimal" placeholder={lugar?.tipo === "privada" ? "Libre" : "$"} className={`mt-1 ${campo}`} /></label>
        <label className="block text-xs font-medium text-slate-500">Se queda, de cada cobro
          <span className="mt-1 flex gap-1">
            <input value={comision} onChange={(e) => setComision(e.target.value)} inputMode="decimal" placeholder="Ej. 30" className={campo} />
            <button type="button" onClick={() => setTipo(tipo === "fijo" ? "porcentaje" : "fijo")} aria-label={tipo === "fijo" ? "En pesos; cambiar a porcentaje" : "En porcentaje; cambiar a pesos"} className="h-11 w-12 shrink-0 rounded-xl bg-slate-100 text-base font-semibold text-[#102443]">{tipo === "fijo" ? "$" : "%"}</button>
          </span>
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-500">Horario (para elegirlo solo)</p>
        {turnos.map((t, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-slate-50 p-2">
            <div className="grid grid-cols-7 gap-1">
              {DIAS.map((d) => <button key={d} type="button" aria-pressed={t.dias.includes(d)} aria-label={d} onClick={() => cambiar(i, { dias: t.dias.includes(d) ? t.dias.filter((x) => x !== d) : [...t.dias, d] })} className={`h-11 rounded-lg text-[12px] font-semibold ${t.dias.includes(d) ? "bg-[#2459E8] text-white" : "bg-white text-slate-500 ring-1 ring-slate-200"}`}>{DIA_CORTO[d]}</button>)}
            </div>
            <div className="flex items-center gap-2">
              <input type="time" value={t.inicio} onChange={(e) => cambiar(i, { inicio: e.target.value })} aria-label="Desde" className={`${campo} min-w-0 !px-2`} />
              <span className="text-slate-400">a</span>
              <input type="time" value={t.fin} onChange={(e) => cambiar(i, { fin: e.target.value })} aria-label="Hasta" className={`${campo} min-w-0 !px-2`} />
              <button type="button" aria-label="Quitar horario" onClick={() => setTurnos((x) => x.filter((_, j) => j !== i))} className="grid h-11 w-11 shrink-0 place-items-center text-slate-400"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setTurnos((t) => [...t, { dias: [], inicio: "16:00", fin: "20:00" }])} className="min-h-11 text-sm font-semibold text-[#2459E8]">+ Otro horario</button>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium text-slate-500">Procedimientos y su precio aquí</p>
        {procs.map((p, i) => (
          <div key={i} className="flex gap-2">
            <input value={p.nombre} onChange={(e) => setProcs((x) => x.map((y, j) => (j === i ? { ...y, nombre: e.target.value } : y)))} aria-label="Procedimiento" maxLength={60} className={`${campo} min-w-0 flex-1`} />
            <input value={p.precio} onChange={(e) => setProcs((x) => x.map((y, j) => (j === i ? { ...y, precio: e.target.value } : y)))} aria-label={`Precio de ${p.nombre || "procedimiento"}`} inputMode="decimal" placeholder="$" className="h-11 w-24 shrink-0 rounded-xl border border-slate-200 px-3 text-base" />
            <button type="button" aria-label={`Quitar ${p.nombre || "procedimiento"}`} onClick={() => setProcs((x) => x.filter((_, j) => j !== i))} className="grid h-11 w-11 shrink-0 place-items-center text-slate-400"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        <button type="button" onClick={() => setProcs((x) => [...x, { nombre: "", precio: "" }])} className="min-h-11 text-sm font-semibold text-[#2459E8]">+ Otro procedimiento</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <button disabled={ocupado} className="h-12 flex-1 rounded-2xl bg-[#2459E8] text-[15px] font-semibold text-white disabled:opacity-60">Guardar</button>
        {lugar?.tipo === "ajeno" && <button type="button" disabled={ocupado} onClick={() => void guardar(false)} className="h-12 rounded-2xl px-4 text-sm font-semibold text-red-700 ring-1 ring-red-200">Quitar</button>}
      </div>
    </form>
  );
}
