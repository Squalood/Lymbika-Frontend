"use client";

/**
 * «Datos que confirmas tú» (fase 1 del agente proactivo, 28-dic-2026, Dr. Parra: «el médico no
 * llena, confirma»). Lado, nivel, alergias, medicamentos y dosis: lo que escribió o dictó ya viene
 * acomodado y solo confirma; lo que falta se pregunta una cosa a la vez, con botones y máximo 3
 * seguidas. «Igual que la última vez» copia solo lo que no es crítico. Todo se guarda al tocar.
 * Nada se supone: vacío es «Falta» y «Ninguna» solo si él la elige. Strapi decide y valida.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Mic, Square } from "lucide-react";
import { useDictado } from "../../components/use-dictado";
import { guardarClinico } from "../../medico/avisos-acciones";
import { CLAVE_CLINICO, type CambioClinico, type CampoClinico, type DatosClinicos as Datos } from "../../medico/avisos-tipos";

const NAVY = "#102443";
const fecha = (f: string | null) => (f ? new Date(`${f.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
const MAX_SEGUIDAS = 3;

export default function DatosClinicos({ inicial }: { inicial: Datos }) {
  const router = useRouter();
  const [d, setD] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [escrito, setEscrito] = useState("");
  const [seguidas, setSeguidas] = useState(0);
  const [copiado, setCopiado] = useState(false);
  const voz = useDictado((t) => setTexto((x) => [x, t].filter(Boolean).join(" ")));
  const leido = useRef(false);

  async function mandar(cambio: CambioClinico, contar = false) {
    if (ocupado) return; // doble toque
    setOcupado(true);
    setError(null);
    let r: Awaited<ReturnType<typeof guardarClinico>>;
    try {
      r = await guardarClinico(d.caso, cambio);
    } catch {
      r = { ok: false, error: "Sin conexión. No se guardó nada; intenta de nuevo." };
    }
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    setD(r.data);
    if (contar) setSeguidas((n) => n + 1);
    const partes = [...(r.data.avisos ?? [])];
    if (r.data.copiado?.length) partes.unshift(`Copié ${r.data.copiado.join(" y ")}. Medicamentos y dosis no se copian.`);
    if (r.data.copiado?.length) setCopiado(true);
    setNota(partes.join(" ") || null);
    // Lo copiado cambia indicaciones y estudios del caso: se vuelve a leer la pantalla.
    if (r.data.copiado?.length || r.data.encargado) router.refresh();
  }

  // Lo que escribió o dictó en Inicio o en «Preparar»: se acomoda solo, una vez, y se borra del teléfono.
  useEffect(() => {
    if (leido.current) return;
    leido.current = true;
    let t: string | null = null;
    try {
      t = sessionStorage.getItem(CLAVE_CLINICO + inicial.caso);
      sessionStorage.removeItem(CLAVE_CLINICO + inicial.caso);
    } catch {}
    if (t) void mandar({ texto: t.slice(0, 2000) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inicial.caso]);

  // Medicamentos y dosis ya encargados no se vuelven a preguntar: los revisa cuando lleguen.
  const pendientes = d.preguntas.filter((p) => !(d.encargo && (p.clave === "medicamentos" || p.clave === "dosis")));
  const pregunta = seguidas < MAX_SEGUIDAS ? pendientes[0] : undefined;
  const pausa = seguidas >= MAX_SEGUIDAS && pendientes.length > 0;
  const confirmados = d.campos.filter((c) => c.estado === "confirmado").length;

  return (
    <section aria-labelledby="datos-clinicos" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4" aria-busy={ocupado}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="datos-clinicos" className="text-[15px] font-semibold text-[#102443]">Datos que confirmas tú</h2>
        <span className="text-xs text-slate-500">
          {confirmados} de {d.campos.length} confirmados
        </span>
      </div>

      <div className="flex gap-2">
        <textarea
          rows={2}
          value={voz.escuchando && voz.provisional ? `${texto} ${voz.provisional}` : texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribe o dicta: L4-L5 izquierda, alérgica a penicilina"
          aria-label="Escribe o dicta los datos de la cirugía"
          className="min-w-0 flex-1 rounded-xl border border-slate-200 p-3 text-base text-[#102443]"
        />
        <div className="flex flex-col gap-1.5">
          {voz.disponible && (
            <button type="button" onClick={voz.alternar} aria-label={voz.escuchando ? "Dejar de dictar" : "Dictar"} className={`grid h-11 w-11 place-items-center rounded-full ${voz.escuchando ? "bg-red-600 text-white" : "bg-[#E9F0FF] text-[#2459E8]"}`}>
              {voz.escuchando ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>
      {texto.trim() && (
        <Boton principal disabled={ocupado} onClick={() => mandar({ texto }).then(() => setTexto(""))}>
          {ocupado ? "Acomodando…" : "Acomodar"}
        </Boton>
      )}

      <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-100">
        {d.campos.map((c) => (
          <Fila key={c.clave} c={c} />
        ))}
      </ul>

      {d.porConfirmar.length > 0 && (
        <Boton principal disabled={ocupado} onClick={() => mandar({ confirmar: d.porConfirmar })}>
          {ocupado ? "Guardando…" : `Confirmar ${d.porConfirmar.length === 1 ? (d.campos.find((c) => c.clave === d.porConfirmar[0])?.nombre.toLowerCase() ?? "") : `los ${d.porConfirmar.length}`}`}
        </Boton>
      )}

      {pregunta && (
        <div className="space-y-2 rounded-xl bg-[#F3F7FF] p-3">
          <p className="text-[14px] font-semibold text-[#102443]">{pregunta.texto}</p>
          {pregunta.clave === "medicamentos" || pregunta.clave === "dosis" ? (
            <div className="flex flex-wrap gap-1.5">
              <Chip onClick={() => document.getElementById("indicaciones")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Las escribo yo</Chip>
              {d.asistente && !d.encargo && <Chip disabled={ocupado} onClick={() => mandar({ quien: "asistente" }, true)}>{`Que lo llene ${d.asistente}`}</Chip>}
              {!d.encargo && <Chip disabled={ocupado} onClick={() => mandar({ quien: "lymbika" }, true)}>Que lo llene Lymbika</Chip>}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {pregunta.opciones.map((o) => (
                  // Lo que él elige con un botón queda confirmado en el mismo toque.
                  <Chip key={o.valor} disabled={ocupado} onClick={() => mandar({ [pregunta.clave]: o.valor, confirmar: [pregunta.clave] } as CambioClinico, true)}>
                    {o.texto}
                  </Chip>
                ))}
              </div>
              {pregunta.escribir && (
                <form
                  className="flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!escrito.trim()) return;
                    void mandar({ [pregunta.clave]: escrito.trim(), confirmar: [pregunta.clave] } as CambioClinico, true).then(() => setEscrito(""));
                  }}
                >
                  <input value={escrito} onChange={(e) => setEscrito(e.target.value)} placeholder={pregunta.clave === "nivel" ? "Otro nivel, p. ej. L2-L3" : "Escríbelas"} className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-base" />
                  <button type="submit" disabled={ocupado || !escrito.trim()} className="h-10 rounded-xl px-3 text-[13px] font-bold text-white disabled:opacity-50" style={{ background: NAVY }}>
                    Listo
                  </button>
                </form>
              )}
            </>
          )}
          {pendientes.length > 1 && <p className="text-[11px] text-slate-500">Luego: {pendientes.slice(1, MAX_SEGUIDAS - seguidas).map((p) => p.clave === "dosis" ? "dosis" : p.texto.replace(/[¿?]/g, "").toLowerCase()).join(" · ")}</p>}
        </div>
      )}
      {pausa && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-[13px] text-slate-600">
          <span>Lo demás queda como «Falta».</span>
          <button type="button" onClick={() => setSeguidas(0)} className="font-semibold text-[#2459E8]">
            Seguir
          </button>
        </div>
      )}

      {d.encargo && (
        <p className="text-[13px] font-medium text-[#2459E8]">
          {d.encargo.estado === "hecha" ? (d.encargo.revision === "aprobada" ? "Revisaste las indicaciones." : `${d.encargo.quien} llenó las indicaciones: revísalas abajo.`) : `Las indicaciones las llena ${d.encargo.quien}${d.encargo.vence ? ` · para el ${fecha(d.encargo.vence)}` : ""}.`}
        </p>
      )}

      {d.igual && !copiado && (
        <button type="button" disabled={ocupado} onClick={() => mandar({ igual: true })} className="w-full rounded-xl border border-dashed border-slate-300 p-3 text-left disabled:opacity-50">
          <span className="block text-[14px] font-semibold text-[#102443]">Igual que la última vez</span>
          <span className="block text-[12px] text-slate-500">{`De ${d.igual.desde}: ${d.igual.copia.join(" y ") || "lo que no es crítico"}. Medicamentos, dosis, alergias, lado y nivel no se copian.`}</span>
        </button>
      )}

      {nota && <p className="text-[13px] font-medium text-[#007f78]">{nota}</p>}
      {error && (
        <p role="alert" className="text-[13px] font-medium text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}

function Fila({ c }: { c: CampoClinico }) {
  const pill =
    c.estado === "confirmado" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E6FAF8] px-2 py-0.5 text-[11px] font-semibold text-[#007f78]">
        <Check className="h-3 w-3" aria-hidden /> Confirmado
      </span>
    ) : c.estado === "por_confirmar" ? (
      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Por confirmar</span>
    ) : (
      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">Falta</span>
    );
  return (
    <li className="px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="w-24 shrink-0 text-[12px] font-semibold text-slate-500">{c.nombre}</span>
        <span className={`min-w-0 flex-1 truncate text-[14px] ${c.valor ? "text-[#102443]" : "text-slate-400"}`}>{c.valor || (c.frase ? "Escríbelo tú" : "—")}</span>
        {pill}
      </div>
      {/* Siempre junto al valor: lo que dijo, tal cual, para que compare antes de confirmar. */}
      {c.frase && <p className="mt-1 pl-[108px] text-[12px] italic text-slate-500">Dijiste: «{c.frase}»</p>}
    </li>
  );
}

function Boton({ principal, children, ...p }: { principal?: boolean; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" {...p} className={`h-11 w-full rounded-xl px-3 text-[14px] font-bold transition disabled:opacity-50 ${principal ? "text-white" : "bg-white text-[#102443] ring-1 ring-slate-200"}`} style={principal ? { background: NAVY } : undefined}>
      {children}
    </button>
  );
}

function Chip({ children, ...p }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" {...p} className="h-10 rounded-full bg-white px-3.5 text-[13px] font-semibold text-[#102443] ring-1 ring-slate-200 disabled:opacity-50">
      {children}
    </button>
  );
}
