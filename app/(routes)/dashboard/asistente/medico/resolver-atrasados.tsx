"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { responderRealizada } from "@/app/data/actions/cirugia-realizada-actions";
import { hoyJuarez } from "@/lib/dia-juarez";
import { resolverAtrasados, type QueAtrasado } from "../consulta/acciones";
import type { SituacionCaso } from "./resuelve-lymbika";

/**
 * Pacientes atrasados del médico, para resolverlos aquí mismo (1-ene-2027, Dr. Parra: «ya fueron
 * atendidos, quiero poder modificar o darle visto»). Un toque por paciente o todos juntos, con
 * «Deshacer». Las reglas (qué pendientes se cierran) viven en Strapi; cobro, cotización y estudios
 * se quedan con el equipo, pero al médico ya no le salen atrasados.
 */

const dia = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
type Hecho = { caso: SituacionCaso; texto: string; deshacer: boolean };
type Eligiendo = { caso: string; que: "operado" | "mover"; fecha: string } | null;
const clave = () => `web:${crypto.randomUUID()}`;

export default function ResolverAtrasados({ casos, cirujano }: { casos: SituacionCaso[]; cirujano: boolean }) {
  const router = useRouter();
  const [hechos, setHechos] = useState<Record<string, Hecho>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [eligiendo, setEligiendo] = useState<Eligiendo>(null);
  const [confirmarTodos, setConfirmarTodos] = useState(false);
  const [verTodos, setVerTodos] = useState(false);

  const pendientes = casos.filter((c) => c.atrasado && !hechos[c.caso]);
  const listos = Object.values(hechos);
  if (!pendientes.length && !listos.length) return null;
  const visibles = verTodos ? pendientes : pendientes.slice(0, 5);
  const conCirugia = pendientes.filter((c) => c.atrasado!.cirugia).length;

  /** Aplica y marca lo que Strapi confirmó; lo que no, se queda con su motivo. */
  async function aplicar(lista: SituacionCaso[], que: QueAtrasado, fecha: string | null, texto: string) {
    const r = await resolverAtrasados(lista.map((c) => c.caso), que, fecha, clave());
    const res = r.ok ? r.data.resultados : lista.map((c) => ({ caso: c.caso, ok: false, error: r.error }));
    setErrores((e) => ({ ...e, ...Object.fromEntries(res.map((x) => [x.caso, x.ok ? "" : (x.error ?? "No se pudo.")])) }));
    setHechos((h) => {
      const n = { ...h };
      for (const x of res) {
        if (!x.ok) continue;
        if (que === "deshacer") delete n[x.caso];
        else n[x.caso] = { caso: lista.find((c) => c.caso === x.caso)!, texto, deshacer: !(que === "mover" && lista[0].atrasado?.cirugia) };
      }
      return n;
    });
  }

  async function correr(id: string, fn: () => Promise<void>) {
    if (ocupado) return; // doble toque
    setOcupado(id);
    try {
      await fn();
    } catch {
      setErrores((e) => ({ ...e, [id]: "Sin conexión. Intenta de nuevo." }));
    }
    setOcupado(null);
    setEligiendo(null);
    setConfirmarTodos(false);
    router.refresh();
  }

  const uno = (c: SituacionCaso, que: QueAtrasado, fecha: string | null, texto: string) => correr(c.caso, () => aplicar([c], que, fecha, texto));
  const operado = (c: SituacionCaso, fecha: string) => uno(c, "operado", fecha, `Operado el ${dia(fecha)}`);

  const todos = () =>
    correr("todos", async () => {
      const sinCirugia = pendientes.filter((c) => !c.atrasado!.cirugia);
      if (sinCirugia.length) await aplicar(sinCirugia, "atendido", null, "Atendido");
      // Las cirugías, cada una con el día en que estaba programada.
      for (const f of new Set(pendientes.filter((c) => c.atrasado!.cirugia).map((c) => c.atrasado!.desde)))
        await aplicar(pendientes.filter((c) => c.atrasado!.cirugia && c.atrasado!.desde === f), "operado", f, `Operado el ${dia(f)}`);
    });

  const cancelada = (c: SituacionCaso) =>
    correr(c.caso, async () => {
      const r = await responderRealizada(c.caso, "cancelada");
      if (r.ok) setHechos((h) => ({ ...h, [c.caso]: { caso: c, texto: "Se canceló: ya le avisé a Lymbika", deshacer: false } }));
      else setErrores((e) => ({ ...e, [c.caso]: r.error }));
    });

  const suave = "inline-flex h-11 items-center rounded-full bg-white px-3 text-[14px] font-medium text-[#102443] ring-1 ring-slate-200 disabled:opacity-50";
  const fuerte = "inline-flex h-11 items-center gap-1.5 rounded-full bg-[#102443] px-3.5 text-[14px] font-semibold text-white disabled:opacity-50";

  return (
    <section id="atrasados" aria-labelledby="atrasados-t" className="overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-slate-200/70">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-2 pt-3.5 sm:px-5">
        <h2 id="atrasados-t" className="text-[15px] font-semibold text-[#102443]">
          {pendientes.length ? `${pendientes.length} ${pendientes.length === 1 ? "paciente atrasado" : "pacientes atrasados"}` : "Sin atrasados"}
        </h2>
        {pendientes.length > 1 && !confirmarTodos && (
          <button type="button" disabled={Boolean(ocupado)} onClick={() => setConfirmarTodos(true)} className="h-11 text-[14px] font-semibold text-[#2459E8]">
            Ya los atendí a todos
          </button>
        )}
      </div>
      {confirmarTodos && pendientes.length > 1 && (
        <div className="space-y-2 bg-[#F3F6FD] px-4 py-3 text-[14px] text-[#102443] sm:px-5">
          <p>
            Se marcan {pendientes.length} pacientes.
            {conCirugia > 0 && ` ${conCirugia === 1 ? "En 1 queda registrada la cirugía" : `En ${conCirugia} queda registrada la cirugía`} el día que estaba programada.`}
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={Boolean(ocupado)} onClick={todos} className={fuerte}>{ocupado === "todos" ? "Guardando…" : "Sí, marcar todos"}</button>
            <button type="button" disabled={Boolean(ocupado)} onClick={() => setConfirmarTodos(false)} className={suave}>No</button>
          </div>
        </div>
      )}
      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {visibles.map((c) => {
          const a = c.atrasado!;
          const fila = eligiendo?.caso === c.caso ? eligiendo : null;
          return (
            <li key={c.caso} className="space-y-2.5 px-4 py-3 sm:px-5">
              <div>
                <p className="truncate text-[15px] font-medium text-[#102443]">{c.paciente}</p>
                <p className="text-[13px] leading-snug text-slate-600">
                  {a.cirugia ? `Cirugía programada para el ${dia(a.desde)}` : `${a.motivo} · desde el ${dia(a.desde)}`}
                </p>
              </div>
              {fila ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-[13px] text-slate-600" htmlFor={`f-${c.caso}`}>{fila.que === "operado" ? "¿Qué día se operó?" : "¿Para cuándo?"}</label>
                  <input
                    id={`f-${c.caso}`}
                    type="date"
                    value={fila.fecha}
                    max={fila.que === "operado" ? hoyJuarez() : undefined}
                    min={fila.que === "mover" ? hoyJuarez() : undefined}
                    onChange={(e) => setEligiendo({ ...fila, fecha: e.target.value })}
                    className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-base"
                  />
                  <button
                    type="button"
                    disabled={!fila.fecha || Boolean(ocupado)}
                    onClick={() => (fila.que === "operado" ? operado(c, fila.fecha) : uno(c, "mover", fila.fecha, a.cirugia ? `Le avisé a Lymbika: cirugía para el ${dia(fila.fecha)}` : `Pasó al ${dia(fila.fecha)}`))}
                    className={fuerte}
                  >
                    {ocupado === c.caso ? "Guardando…" : "Guardar"}
                  </button>
                  <button type="button" onClick={() => setEligiendo(null)} className="h-11 px-2 text-[14px] text-slate-600">Cancelar</button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" disabled={Boolean(ocupado)} onClick={() => (a.cirugia ? operado(c, a.desde) : uno(c, "atendido", null, "Atendido"))} className={fuerte}>
                    <Check className="h-4 w-4" aria-hidden /> {ocupado === c.caso ? "Guardando…" : a.cirugia ? "Sí se operó" : "Ya lo atendí"}
                  </button>
                  {(a.cirugia || (cirujano && c.etapa !== "En seguimiento")) && (
                    <button type="button" disabled={Boolean(ocupado)} onClick={() => setEligiendo({ caso: c.caso, que: "operado", fecha: "" })} className={suave}>{a.cirugia ? "Se operó otro día" : "Ya lo operé"}</button>
                  )}
                  <button type="button" disabled={Boolean(ocupado)} onClick={() => setEligiendo({ caso: c.caso, que: "mover", fecha: "" })} className={suave}>Otra fecha</button>
                  {a.cirugia && <button type="button" disabled={Boolean(ocupado)} onClick={() => cancelada(c)} className={suave}>Se canceló</button>}
                </div>
              )}
              {errores[c.caso] && <p role="alert" className="text-[13px] text-red-700">{errores[c.caso]}</p>}
            </li>
          );
        })}
        {listos.map((h) => (
          <li key={h.caso.caso} className="flex min-h-14 items-center gap-3 px-4 py-2 sm:px-5">
            <Check className="h-5 w-5 shrink-0 text-[#007f78]" aria-hidden />
            <span className="min-w-0 flex-1" role="status">
              <span className="block truncate text-[15px] text-[#102443]">{h.caso.paciente}</span>
              <span className="block text-[13px] text-slate-600">{h.texto}</span>
              {errores[h.caso.caso] && <span role="alert" className="block text-[13px] text-red-700">{errores[h.caso.caso]}</span>}
            </span>
            {h.deshacer && (
              <button type="button" disabled={Boolean(ocupado)} onClick={() => uno(h.caso, "deshacer", null, "")} className="h-11 shrink-0 px-2 text-[14px] font-semibold text-[#2459E8] disabled:opacity-50">
                Deshacer
              </button>
            )}
          </li>
        ))}
      </ul>
      {pendientes.length > 5 && (
        <button type="button" onClick={() => setVerTodos((v) => !v)} className="h-11 w-full border-t border-slate-100 text-[14px] font-semibold text-[#2459E8]">
          {verTodos ? "Ver menos" : `Ver los ${pendientes.length}`}
        </button>
      )}
    </section>
  );
}
