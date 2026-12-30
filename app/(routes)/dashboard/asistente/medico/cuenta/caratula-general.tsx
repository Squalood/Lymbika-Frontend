"use client";

/**
 * Carátula del médico general (30-dic-2026). Un médico de R+C con más de 20 consultas al día se hizo
 * su propia app porque la nuestra se le hizo difícil. En este orden: dónde está, iniciar consulta,
 * procedimientos y hoy. Iniciar = 1 toque; sumar un procedimiento = 1 toque.
 *
 * Lymbika: la consulta se abre en el consultorio y el dinero sale de la caja; nada se captura dos
 * veces. Lugar ajeno o consulta privada: solo cuenta y cobra, sin datos del paciente.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronRight, CloudOff, LoaderCircle, Play } from "lucide-react";
import { abrirPractica, cerrarPractica } from "../../consulta/acciones";
import { anotarLugar, RUTA_CONSULTA, rutaNuevaConsulta } from "../nueva-consulta";
import { PREFIJO_CUENTA } from "@/lib/datos-locales";
import { guardarLugar, miCuenta } from "./acciones";
import Cronometro from "./cronometro";
import Procedimientos from "./procedimientos";
import { horarioCorto, pesos, type Cuenta, type Lugar } from "./tipos";
import { usePorCerrar } from "./por-cerrar";
import { useContador } from "./use-contador";

const tarjeta = "rounded-[1.4rem] bg-white p-4 ring-1 ring-slate-200/70";
const grande = "flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl text-[18px] font-semibold text-white shadow-[0_14px_30px_-14px_rgba(36,89,232,0.9)] transition active:scale-[0.99] disabled:opacity-60";

type Abierta = { lugar: string; desde: number };

export default function CaratulaGeneral({ inicial, nombre, practicaAbierta }: { inicial: Cuenta; nombre: string; practicaAbierta: boolean }) {
  const [cuenta, setCuenta] = useState(inicial);
  const [elegido, setElegido] = useState<string | null>(null);
  const [metodo, setMetodo] = useState<"efectivo" | "tarjeta">("efectivo");
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [precio, setPrecio] = useState("");
  const [yendo, setYendo] = useState(false);
  const [practica, setPractica] = useState(practicaAbierta);
  // Si salió del consultorio con una hoja a medio guardar, aquí se termina de mandar.
  const { porCerrar } = usePorCerrar();

  const refrescar = useCallback(async () => {
    const r = await miCuenta().catch(() => null);
    if (r?.ok) setCuenta(r.data);
  }, []);
  const { vigentes, porMandar, sumar, deshacer } = useContador({ usuario: cuenta.usuario, movimientos: cuenta.movimientosHoy, alGuardar: refrescar, alFallar: (e) => toast.error(e) });

  // Lo que eligió vale mientras no cambie el turno que le toca.
  const kLugar = `${PREFIJO_CUENTA}lugar:u${cuenta.usuario}`;
  const kAbierta = `${PREFIJO_CUENTA}abierta:u${cuenta.usuario}`;
  useEffect(() => {
    try {
      const l = JSON.parse(localStorage.getItem(kLugar) ?? "null");
      if (l?.dia === inicial.hoy && l.toca === inicial.tocaAhora) setElegido(l.clave);
      const a = JSON.parse(localStorage.getItem(kAbierta) ?? "null");
      if (a?.lugar && Date.now() - a.desde < 12 * 3600_000) {
        setAbierta(a);
        setElegido(a.lugar);
      }
    } catch {}
  }, [kLugar, kAbierta, inicial.hoy, inicial.tocaAhora]);
  // El turno cambia solo aunque deje la pantalla abierta.
  useEffect(() => {
    const id = setInterval(() => void refrescar(), 5 * 60_000);
    return () => clearInterval(id);
  }, [refrescar]);

  const lugar = cuenta.lugares.find((l) => l.clave === elegido) ?? cuenta.lugares.find((l) => l.clave === cuenta.tocaAhora) ?? cuenta.lugares[0];
  const farmaciaAqui = lugar.farmacia;
  useEffect(() => anotarLugar(farmaciaAqui), [farmaciaAqui]);
  const orden = [...cuenta.lugares].sort((a, b) => Number(b.clave === cuenta.tocaAhora) - Number(a.clave === cuenta.tocaAhora));
  const elegir = (l: Lugar) => {
    if (abierta) return toast.info("Termina la consulta abierta antes de cambiar de lugar.");
    setElegido(l.clave);
    setPrecio("");
    try {
      localStorage.setItem(kLugar, JSON.stringify({ clave: l.clave, dia: cuenta.hoy, toca: cuenta.tocaAhora }));
    } catch {}
  };
  const guardarAbierta = (a: Abierta | null) => {
    setAbierta(a);
    try {
      if (a) localStorage.setItem(kAbierta, JSON.stringify(a));
      else localStorage.removeItem(kAbierta);
    } catch {}
  };

  function iniciar() {
    setPrecio(lugar.precio == null ? "" : String(lugar.precio));
    guardarAbierta({ lugar: lugar.clave, desde: Date.now() });
  }
  function terminar(con: "efectivo" | "tarjeta") {
    if (!abierta) return;
    const libre = lugar.tipo === "privada";
    const n = Number(precio.replace(/[$,\s]/g, ""));
    if (libre && (!precio.trim() || !Number.isFinite(n) || n < 0)) {
      document.getElementById("precio-libre")?.focus();
      return toast.error("Escribe cuánto cobraste.");
    }
    const k = sumar({ tipo: "consulta", lugar: lugar.clave, metodo: con, minutos: Math.min(600, Math.round((Date.now() - abierta.desde) / 60_000)), ...(libre ? { precio: n } : {}) });
    guardarAbierta(null);
    if (k) toast.success("Consulta contada", { action: { label: "Deshacer", onClick: () => deshacer(k) } });
  }
  function sumarProcedimiento(n: string) {
    // Sin aviso encima: el número cambia al tocar y el − de al lado lo deshace.
    sumar({ tipo: "procedimiento", lugar: lugar.clave, nombre: n, metodo });
  }
  async function agregar(n: string, p: string): Promise<string | null> {
    if (!n.trim()) return "Escribe el procedimiento.";
    const r = await guardarLugar(lugar.clave, { ...(lugar.tipo === "lymbika" ? {} : { nombre: lugar.nombre, precio: lugar.precio, comisionTipo: lugar.comisionTipo, comisionValor: lugar.comisionValor, horario: lugar.horario }), procedimientos: [...lugar.procedimientos, { nombre: n, precio: p.trim() || null }] }).catch(() => null);
    if (!r?.ok) return r?.error ?? "Sin conexión. Intenta de nuevo.";
    setCuenta((c) => ({ ...c, lugares: r.data.lugares }));
    return null;
  }

  const t = cuenta.total;
  const contadas = vigentes.filter((m) => m.tipo === "consulta").length - cuenta.movimientosHoy.filter((m) => m.tipo === "consulta").length;
  const procs = vigentes.filter((m) => m.tipo === "procedimiento").length;
  const enLymbika = cuenta.renglones.filter((r) => r.caja && (r.consultas !== r.caja.consultas || r.procedimientos !== r.caja.procedimientos));

  return (
    <div className="space-y-4">
      <section aria-labelledby="donde">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <h1 id="donde" className="text-[1.3rem] font-semibold tracking-tight text-[#102443]"><span className="sr-only">{nombre}: </span>¿Dónde estás consultando?</h1>
          <Link href="/dashboard/asistente/mi-cuenta#lugares" className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-[#2459E8]">Mis lugares</Link>
        </div>
        <div className="-mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {orden.map((l) => {
            const on = l.clave === lugar.clave;
            return (
              <button key={l.clave} type="button" aria-pressed={on} onClick={() => elegir(l)} className={`flex min-h-[7.5rem] w-[13.5rem] shrink-0 snap-start flex-col rounded-2xl bg-white p-3 text-left ring-1 transition ${on ? "ring-2 ring-[#2459E8]" : "ring-slate-200"}`}>
                <span className="flex w-full items-start justify-between gap-2">
                  <span className="line-clamp-2 text-[15px] font-semibold leading-tight text-[#102443]">{l.nombre}</span>
                  {l.clave === cuenta.tocaAhora && <span className="shrink-0 rounded-full bg-[#00B7AD]/15 px-2 py-0.5 text-[11px] font-bold text-[#00716b]">Te toca ahora</span>}
                </span>
                <span className="mt-0.5 text-xs text-slate-500">{horarioCorto(l)}</span>
                <span className="mt-auto pt-2 text-[13px] text-slate-600">
                  {l.precio != null ? <>Consulta {pesos(l.precio)}</> : l.tipo === "privada" ? "Precio libre" : l.tipo === "lymbika" ? "Precio: lo define dirección" : "Sin precio"}
                  {l.tipo !== "privada" && <> · {l.comision != null ? <>comisión {pesos(l.comision)}</> : "comisión por definir"}</>}
                </span>
                {l.gana != null && <span className="text-[15px] font-semibold text-[#00716b]">Ganas {pesos(l.gana)}</span>}
              </button>
            );
          })}
        </div>
      </section>

      {abierta ? (
        <section className={`${tarjeta} space-y-3`} aria-label="Consulta abierta">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-semibold text-[#102443]">En consulta · {lugar.nombre}</p>
            <Cronometro desde={abierta.desde} />
          </div>
          {lugar.tipo === "privada" && <input id="precio-libre" value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="decimal" placeholder="¿Cuánto cobraste?" aria-label="Cuánto cobraste" className="h-12 w-full rounded-xl border border-slate-200 px-3 text-lg text-[#102443] outline-none focus:border-[#2459E8]" />}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => terminar("efectivo")} className="min-h-14 rounded-2xl bg-[#2459E8] text-[15px] font-semibold text-white">Terminar · efectivo</button>
            <button type="button" onClick={() => terminar("tarjeta")} className="min-h-14 rounded-2xl bg-[#102443] text-[15px] font-semibold text-white">Terminar · tarjeta</button>
          </div>
          <button type="button" onClick={() => guardarAbierta(null)} className="min-h-11 text-sm font-semibold text-slate-500">Cancelar sin contar</button>
        </section>
      ) : (
        <div>
          {lugar.tipo === "lymbika" ? (
            // Enlace con precarga completa: al tocar, el consultorio ya está en el teléfono.
            <Link href={`${RUTA_CONSULTA}?nueva=1`} prefetch role="button" aria-disabled={yendo} onClick={(e) => { if (yendo) return e.preventDefault(); setYendo(true); rutaNuevaConsulta({ lugar: lugar.farmacia ?? undefined }); }} className={grande} style={{ background: "linear-gradient(135deg, #2459E8, #1E4FD0)" }}>
              {yendo ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <Play className="h-6 w-6 fill-current" />} Iniciar consulta
            </Link>
          ) : (
            <button type="button" onClick={iniciar} className={grande} style={{ background: "linear-gradient(135deg, #2459E8, #1E4FD0)" }}>
              <Play className="h-6 w-6 fill-current" /> Iniciar consulta
            </button>
          )}
          {lugar.tipo !== "lymbika" ? (
            <p className="mt-1.5 px-1 text-center text-xs text-slate-500">Aquí solo se cuenta. Nadie más lo ve y no se guardan datos del paciente.</p>
          ) : (
            <p className="mt-0.5 flex items-center justify-center gap-1 text-xs text-slate-500">
              {practica ? "Tu práctica está abierta." : "Tu práctica está cerrada en la página."}
              <button
                type="button"
                className="min-h-11 px-1 font-semibold text-[#2459E8]"
                onClick={async () => {
                  const r = await (practica ? cerrarPractica() : abrirPractica("consultorio", null)).catch(() => null);
                  if (!r?.ok) return toast.error(r?.error ?? "Sin conexión. Intenta de nuevo.");
                  setPractica(!practica);
                }}
              >
                {practica ? "Cerrarla" : "Abrirla"}
              </button>
            </p>
          )}
        </div>
      )}

      <section className={tarjeta} aria-labelledby="procedimientos">
        <div className="flex items-center justify-between gap-2">
          <h2 id="procedimientos" className="text-[15px] font-semibold text-[#102443]">Procedimientos</h2>
          {lugar.tipo !== "lymbika" && (
            <div className="flex rounded-full bg-slate-100 p-0.5" role="group" aria-label="Cómo te pagaron">
              {(["efectivo", "tarjeta"] as const).map((x) => <button key={x} type="button" aria-pressed={metodo === x} onClick={() => setMetodo(x)} className={`h-11 rounded-full px-4 text-[13px] font-semibold capitalize ${metodo === x ? "bg-white text-[#102443] shadow-sm" : "text-slate-500"}`}>{x}</button>)}
            </div>
          )}
        </div>
        <Procedimientos key={lugar.clave} lugar={lugar} vigentes={vigentes} onSumar={sumarProcedimiento} onQuitar={deshacer} onAgregar={agregar} />
        {lugar.tipo === "lymbika" && <p className="pt-2 text-xs text-slate-500">Es tu conteo: no cobra. El cobro lo hace la caja.</p>}
      </section>

      <section className={tarjeta} aria-labelledby="hoy">
        <div className="flex items-center justify-between">
          <h2 id="hoy" className="text-[15px] font-semibold text-[#102443]">Hoy</h2>
          <Link href="/dashboard/asistente/mi-cuenta" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#2459E8]">Semana e historial <ChevronRight className="h-4 w-4" /></Link>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          <Cifra t="Consultas" v={String(t.consultas + contadas)} />
          <Cifra t="Procedimientos" v={String(procs)} />
          <Cifra t="Efectivo" v={pesos(t.efectivo)} />
          <Cifra t="Tarjeta" v={pesos(t.tarjeta)} />
          {t.otros > 0 && <Cifra t="Otros pagos" v={pesos(t.otros)} />}
        </dl>
        <Neta neta={t.neta} renglones={cuenta.renglones} />
        {enLymbika.map((r) => <Diferencia key={r.lugar} r={r} />)}
        {porCerrar.length > 0 && <p className="mt-3 text-xs font-semibold text-amber-700" role="status">Guardando la consulta de {porCerrar.map((x) => x.nombre).join(", ")}…</p>}
        {porMandar > 0 && <p className="mt-3 flex items-center gap-2 text-xs font-semibold text-amber-700" role="status"><CloudOff className="h-4 w-4" /> {porMandar} por guardar. Se manda solo al volver la conexión.</p>}
      </section>
    </div>
  );
}

const Cifra = ({ t, v }: { t: string; v: string }) => (
  <div>
    <dt className="text-xs text-slate-500">{t}</dt>
    <dd className="text-[1.35rem] font-semibold tabular-nums leading-tight text-[#102443]">{v}</dd>
  </div>
);

/** Sin acuerdo o sin precio no se inventa la ganancia: se dice qué falta. */
export function Neta({ neta, renglones }: { neta: number | null; renglones: Cuenta["renglones"] }) {
  const falta = renglones.filter((r) => r.neta == null);
  const sabida = renglones.reduce((s, r) => s + (r.neta ?? 0), 0);
  return (
    <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-slate-100 pt-3">
      <span className="text-sm font-semibold text-[#102443]">Ganancia neta</span>
      {neta != null ? (
        <span className="text-[1.5rem] font-semibold tabular-nums text-[#00716b]">{pesos(neta)}</span>
      ) : (
        <span className="text-right text-[13px] text-amber-700">
          {sabida > 0 && <b className="block text-[1.25rem] font-semibold tabular-nums text-[#00716b]">{pesos(sabida)} <span className="text-[13px] font-medium text-amber-700">y más</span></b>}
          Por calcular: {falta.some((r) => r.tipo === "lymbika") ? "falta tu acuerdo con Lymbika" : "falta un precio o comisión"} ({[...new Set(falta.map((r) => r.nombre))].join(", ")})
        </span>
      )}
    </div>
  );
}

/** Su cuenta contra la caja, sin decir quién tiene razón. */
export function Diferencia({ r }: { r: Cuenta["renglones"][number] }) {
  const linea = (que: string, mia: number, caja: number) => (mia === caja ? null : `${que}: tú ${mia}, caja ${caja} (${mia > caja ? `${mia - caja === 1 ? "falta" : "faltan"} ${mia - caja} en caja` : `${caja - mia} más en caja`})`);
  const partes = r.caja ? [linea("Consultas", r.consultas, r.caja.consultas), linea("Procedimientos", r.procedimientos, r.caja.procedimientos)].filter(Boolean) : [];
  if (!partes.length) return null;
  return (
    <div className="mt-3 rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">
      <b>{r.nombre}: tu cuenta y la caja no coinciden.</b>
      {partes.map((p) => <span key={p} className="block">{p}</span>)}
    </div>
  );
}
