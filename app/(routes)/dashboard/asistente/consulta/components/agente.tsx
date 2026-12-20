"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUp, CalendarClock, CornerDownRight, Loader2, MessageCircle, Mic, Printer, Square, Stethoscope, Undo2 } from "lucide-react";
import { preguntarAgente, programarSeguimiento, referirPaciente } from "../acciones";
import { sumarDiasIso } from "../calculos";
import { fechaLarga } from "../plantillas";
import { aplicarPlan, type Hecho } from "../plan";
import type { Consulta, PlanAgente } from "../tipos";
import { constructorVoz, type Reconocedor } from "../voz";

type Mensaje =
  | { de: "doctor"; texto: string }
  | { de: "agente"; plan: PlanAgente; hechos: Hecho[]; antes: Partial<Consulta>; deshecho?: boolean; segHecho?: boolean; refHecha?: boolean };

const SUGERENCIAS = [
  "Receta: paracetamol 500 c/8h por 3 días",
  "Incapacidad 3 días",
  "Constancia de asistencia",
  "Certificado médico para trabajo",
  "Estudios: BH, QS, EGO",
  "Revisión en una semana",
];

/** Etiqueta de cada renglón de la hoja; el clic lleva a su paso. */
const RENGLON: Record<Hecho["tipo"], string> = {
  paciente: "Paciente",
  signos: "Signos",
  nota: "Nota",
  receta: "Receta",
  documento: "Documento",
};

/**
 * El agente de la consulta: el doctor le escribe o dicta como le salga y él lo
 * ordena en la consulta (se aplica al momento, con deshacer). Seguimiento y
 * referencia quedan como propuesta con su botón: nada sale al paciente solo.
 */
export default function Agente({
  consulta,
  hoy,
  farmacia,
  onCambiar,
  onIr,
  onImprimir,
  antes,
  onActualizada,
}: {
  consulta: Consulta;
  hoy: string;
  farmacia: string | null;
  onCambiar: (cambios: Partial<Consulta>) => void;
  onIr: (pestana: "nota" | "receta" | "documentos" | "farmacia") => void;
  onImprimir: (d: { titulo: string; texto: string }) => void;
  antes: () => Promise<boolean>;
  onActualizada: (c: Consulta) => void;
}) {
  const [hilo, setHilo] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [pista, setPista] = useState<string | null>(null);
  const voz = useRef<Reconocedor | null>(null);
  const caja = useRef<HTMLTextAreaElement | null>(null);
  // La consulta más reciente, para aplicar el plan sobre lo último que hay en pantalla.
  const actual = useRef(consulta);
  actual.current = consulta;

  useEffect(() => {
    setHayVoz(Boolean(constructorVoz()));
    caja.current?.focus();
    return () => voz.current?.stop();
  }, []);

  function dictar() {
    const C = constructorVoz();
    if (!C) return;
    if (escuchando) return voz.current?.stop();
    const r = new C();
    r.lang = "es-MX";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      let nuevo = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) nuevo += e.results[i][0].transcript;
      if (nuevo) setTexto((d) => `${d}${d && !d.endsWith(" ") ? " " : ""}${nuevo.trim()}`);
    };
    r.onend = () => setEscuchando(false);
    voz.current = r;
    r.start();
    setEscuchando(true);
  }

  async function enviar(mensaje = texto) {
    const m = mensaje.trim();
    if (!m || pensando) return;
    voz.current?.stop();
    setTexto("");
    setPista(null);
    setHilo((h) => [...h, { de: "doctor", texto: m }]);
    setPensando(true);
    const r = await preguntarAgente(consulta.documentId, m, farmacia);
    setPensando(false);
    if (!r.ok) {
      toast.error(r.error);
      setTexto(m);
      setHilo((h) => h.slice(0, -1));
      return;
    }
    const { cambios, antes: previo, hechos } = aplicarPlan(actual.current, r.data, hoy);
    if (Object.keys(cambios).length) onCambiar(cambios);
    setHilo((h) => [...h, { de: "agente", plan: r.data, hechos, antes: previo }]);
  }

  function deshacer(i: number) {
    const m = hilo[i];
    if (m?.de !== "agente" || m.deshecho) return;
    onCambiar(m.antes);
    setHilo((h) => h.map((x, j) => (j === i && x.de === "agente" ? { ...x, deshecho: true } : x)));
    toast.success("Listo, lo regresé como estaba.");
  }

  async function seguimiento(i: number, s: NonNullable<PlanAgente["seguimiento"]>) {
    const pila = (actual.current.pacienteNombre ?? "").split(/\s+/)[0] || "";
    const doctor = actual.current.membrete?.nombre ?? "tu médico";
    const mensaje = `Hola${pila ? ` ${pila}` : ""}, soy ${doctor}. ¿Cómo te has sentido desde la consulta?${s.motivo ? ` Quedamos en revisar: ${s.motivo.charAt(0).toLowerCase()}${s.motivo.slice(1)}.` : ""} Cuéntame cómo vas.`;
    setOcupado(`seg${i}`);
    if (!(await antes())) return setOcupado(null);
    const r = await programarSeguimiento(consulta.documentId, sumarDiasIso(hoy, s.dias), mensaje);
    setOcupado(null);
    if (!r.ok) return toast.error(r.error);
    onActualizada(r.data);
    setHilo((h) => h.map((x, j) => (j === i && x.de === "agente" ? { ...x, segHecho: true } : x)));
    const wa = typeof r.extra?.whatsapp === "string" ? r.extra.whatsapp : null;
    if (wa) window.open(wa, "_blank", "noopener");
    toast.success(wa ? "Seguimiento guardado. Se abrió WhatsApp para que lo mandes tú." : "Seguimiento guardado. Falta el WhatsApp del paciente para mandarlo.");
  }

  async function referir(i: number, ref: NonNullable<PlanAgente["referencia"]>) {
    setOcupado(`ref${i}`);
    if (!(await antes())) return setOcupado(null);
    const r = await referirPaciente(consulta.documentId, ref.especialidad, ref.motivo || actual.current.diagnostico || "Valoración", false);
    setOcupado(null);
    if (!r.ok) return toast.error(r.error);
    onActualizada(r.data);
    setHilo((h) => h.map((x, j) => (j === i && x.de === "agente" ? { ...x, refHecha: true } : x)));
    toast.success("Referencia hecha: está en Documentos y coordinación tiene la tarea.");
  }

  const docsNuevos = (m: Extract<Mensaje, { de: "agente" }>) => (consulta.documentos ?? []).slice(-m.plan.documentos.length);
  const ultimo = hilo.length - 1;
  // Lo más nuevo arriba, pegado a la caja: es un escritorio, no un chat.
  const turnos = hilo.map((m, i) => ({ m, i })).reverse();

  return (
    <section className="relative overflow-hidden rounded-3xl bg-white text-navy shadow-lg shadow-navy/10 ring-1 ring-[#E3EAF7]">
      {/* Franja del color del punto donde atiende el doctor (naranja, azul cielo… o verdeazul de Lymbika). */}
      <div aria-hidden className="h-1.5 w-full bg-[var(--tema,#0E9AA7)]" />
      {/* Halo del anillo del logo, fijo: nada animado con blur (se traba en celulares). */}
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[28px] border-[color:var(--tema,#0E9AA7)] opacity-10" />
      <div className="relative p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <MarcaLymbika girando={pensando} />
          <div className="min-w-0">
            <p className="text-xl font-extrabold leading-tight">¿Cómo te asisto, doctor?</p>
            <p className="text-sm text-slate-500">{pensando ? "Acomodando lo que me dijiste…" : escuchando ? "Te escucho. Habla con naturalidad." : "Escríbeme o díctame revuelto. Yo lo pongo en su lugar."}</p>
          </div>
        </div>

        <div className={`mt-4 rounded-2xl bg-[#F4F8FF] p-2 ring-2 transition ${escuchando ? "ring-[#D7F53B]" : "ring-[#DCE6FA] focus-within:ring-[color:var(--tema,#0E9AA7)]"}`}>
          <textarea
            ref={caja}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void enviar();
              }
            }}
            rows={Math.min(6, Math.max(2, texto.split("\n").length + Math.floor(texto.length / 70)))}
            placeholder={escuchando ? "…" : pista ?? "juan pérez 45 años, garganta desde el lunes, 38.5, dx faringitis, paracetamol 500 c/8 3 días, incapacidad 3 días, lo reviso en una semana"}
            className="block w-full resize-none bg-transparent px-3 py-2 text-lg leading-snug text-navy caret-[color:var(--tema,#0E9AA7)] outline-none placeholder:text-slate-400"
          />
          <div className="flex items-center gap-2 px-1 pb-1">
            {hayVoz && (
              <button
                type="button"
                onClick={dictar}
                aria-label={escuchando ? "Detener dictado" : "Dictar con voz"}
                className={`relative flex h-12 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-bold transition ${escuchando ? "bg-white text-navy" : "bg-[#D7F53B] text-navy hover:brightness-105"}`}
              >
                {escuchando ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}
                {escuchando ? "Listo" : "Dictar"}
                {escuchando && <Onda />}
              </button>
            )}
            <span className="flex-1" />
            <span className="hidden text-xs text-slate-400 sm:inline">Enter para mandar</span>
            <button
              type="button"
              onClick={() => enviar()}
              disabled={!texto.trim() || pensando}
              aria-label="Ordenar"
              className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-[var(--tema,#0E9AA7)] px-5 text-sm font-bold text-white transition hover:brightness-95 disabled:opacity-35"
            >
              {pensando ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" />} Ordenar
            </button>
          </div>
        </div>

        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" onClick={() => enviar(s)} disabled={pensando} className="h-9 shrink-0 rounded-full px-3.5 bg-white text-sm font-semibold text-navy ring-1 ring-[#C9D8F7] transition hover:bg-[#EEF3FF] disabled:opacity-40">
              {s}
            </button>
          ))}
        </div>

        {(pensando || hilo.length > 0) && (
          <div className="mt-5 max-h-[34rem] space-y-5 overflow-y-auto pr-1">
            {pensando && <Escaneando />}
            <AnimatePresence initial={false}>
              {turnos.map(({ m, i }) =>
                m.de === "doctor" ? (
                  <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2 text-sm text-slate-500">
                    <span className="shrink-0 font-semibold text-slate-700">Tú</span>
                    <span className="line-clamp-2">{m.texto}</span>
                  </motion.p>
                ) : (
                  <motion.div key={i} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className={m.deshecho ? "opacity-50" : ""}>
                    <p className="text-[17px] font-semibold leading-snug">{m.deshecho ? "Lo regresé como estaba." : m.plan.respuesta}</p>

                    {!m.deshecho && (m.hechos.length > 0 || m.plan.recetaAgregar.length > 0) && (
                      <div className="mt-3 overflow-hidden rounded-2xl bg-white text-navy ring-1 ring-[#E3EAF7]">
                        {m.hechos.map((h, k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => onIr(h.tipo === "receta" ? "receta" : h.tipo === "documento" ? "documentos" : "nota")}
                            className="grid w-full grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-left text-sm transition last:border-0 hover:bg-[#2F6BFF]/[0.06]"
                          >
                            <span className="font-semibold text-[#2F6BFF]">{RENGLON[h.tipo]}</span>
                            <span className="truncate">{h.texto}</span>
                            <CornerDownRight className="h-4 w-4 text-slate-300" />
                          </button>
                        ))}
                        {m.plan.recetaAgregar.map((l, k) => {
                          const p = m.plan.productos[k];
                          return (
                            <div key={`r${k}`} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-sm">
                              <span className="font-semibold text-slate-500">Farmacia</span>
                              <span className="flex flex-wrap items-center justify-between gap-2">
                                <span className="min-w-0">
                                  <b>{l.nombre}</b> <span className="text-slate-500">{[l.dosis, l.frecuencia, l.duracion].filter(Boolean).join(" · ")}</span>
                                </span>
                                {p ? (
                                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${p.existencia > 0 ? "bg-[#D7F53B] text-navy" : "bg-[#FF6A3D] text-white"}`}>
                                    {p.existencia > 0 ? `Hay ${p.existencia}` : "Sin existencia"}
                                    {p.precio != null ? ` · $${p.precio}` : ""}
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs text-slate-600">No está en catálogo</span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {!m.deshecho && m.plan.avisos.map((a, k) => (
                      <p key={k} className="mt-2 flex items-start gap-2 rounded-xl bg-[#FF6A3D] px-3.5 py-2.5 text-sm font-medium text-white">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> <span><b>Revisa:</b> {a}</span>
                      </p>
                    ))}

                    {!m.deshecho && (m.plan.documentos.length > 0 || m.plan.seguimiento || m.plan.referencia) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.plan.documentos.length > 0 &&
                          docsNuevos(m).map((d, k) => (
                            <button key={k} type="button" onClick={() => onImprimir({ titulo: d.titulo, texto: d.texto })} className="flex h-11 items-center gap-2 rounded-full bg-[#D7F53B] px-4 text-sm font-bold text-navy transition hover:brightness-105">
                              <Printer className="h-4 w-4" /> Imprimir {d.titulo.toLowerCase()}
                            </button>
                          ))}
                        {m.plan.seguimiento && (
                          <button
                            type="button"
                            disabled={m.segHecho || ocupado === `seg${i}`}
                            onClick={() => seguimiento(i, m.plan.seguimiento!)}
                            className="flex h-11 items-center gap-2 rounded-full bg-[var(--tema,#0E9AA7)] px-4 text-sm font-bold text-white transition hover:brightness-95 disabled:opacity-60"
                          >
                            {ocupado === `seg${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : m.segHecho ? <MessageCircle className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                            {m.segHecho ? "Seguimiento programado" : `Seguimiento el ${fechaLarga(sumarDiasIso(hoy, m.plan.seguimiento.dias))}`}
                          </button>
                        )}
                        {m.plan.referencia && (
                          <button
                            type="button"
                            disabled={m.refHecha || ocupado === `ref${i}`}
                            onClick={() => referir(i, m.plan.referencia!)}
                            className="flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold text-navy ring-1 ring-[#C9D8F7] transition hover:bg-[#EEF3FF] hover:text-navy disabled:opacity-60"
                          >
                            {ocupado === `ref${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stethoscope className="h-4 w-4" />}
                            {m.refHecha ? "Referencia hecha" : `Referir a ${m.plan.referencia.especialidad}`}
                          </button>
                        )}
                      </div>
                    )}

                    {!m.deshecho && m.plan.preguntas.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {m.plan.preguntas.map((q, k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              setPista(q);
                              caja.current?.focus();
                            }}
                            className="rounded-full bg-[#EEF3FF] px-3 py-1.5 text-left text-sm text-navy transition hover:bg-[#E0E9FF]"
                          >
                            <span className="font-bold text-[#D7F53B]">¿</span> {q.replace(/^¿/, "")}
                          </button>
                        ))}
                      </div>
                    )}

                    {!m.deshecho && m.hechos.length > 0 && i === ultimo && (
                      <button type="button" onClick={() => deshacer(i)} className="mt-3 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-navy">
                        <Undo2 className="h-4 w-4" /> Deshacer
                      </button>
                    )}
                  </motion.div>
                ),
              )}
            </AnimatePresence>
          </div>
        )}

        <p className="mt-4 text-xs text-slate-500">Solo ordena lo que tú dices: no agrega diagnósticos, medicamentos ni dosis. Revisa antes de imprimir.</p>
      </div>
    </section>
  );
}

/** El isotipo de Lymbika pintado con los colores del logo (azul a lima); gira su anillo mientras piensa. */
function MarcaLymbika({ girando }: { girando: boolean }) {
  return (
    <span className="relative flex h-12 w-12 shrink-0 items-center justify-center">
      <span
        aria-hidden
        className="absolute inset-0 bg-gradient-to-br from-[#2F6BFF] via-[#5FB0C9] to-[#D7F53B]"
        style={{ WebkitMaskImage: "url(/logos/isotipo-lymbika.svg)", maskImage: "url(/logos/isotipo-lymbika.svg)", WebkitMaskSize: "contain", maskSize: "contain" }}
      />
      {girando && <span aria-hidden className="absolute -inset-1 animate-spin rounded-full border-2 border-transparent border-t-[#D7F53B] motion-reduce:animate-none" />}
    </span>
  );
}

/** Barras de voz mientras dicta. */
function Onda() {
  return (
    <span aria-hidden className="flex h-4 items-end gap-0.5">
      {[0, 1, 2, 3].map((k) => (
        <span key={k} className="w-1 animate-pulse rounded-full bg-[#2F6BFF] motion-reduce:animate-none" style={{ height: `${[60, 100, 45, 80][k]}%`, animationDelay: `${k * 150}ms` }} />
      ))}
    </span>
  );
}

/** Mientras piensa: renglones de la hoja que se van llenando. */
function Escaneando() {
  return (
    <div className="space-y-2 rounded-2xl bg-[#F4F8FF] p-4" role="status" aria-label="Ordenando">
      {[85, 60, 72].map((w, k) => (
        <span key={k} className="block h-3 animate-pulse rounded-full bg-[#DCE6FA] motion-reduce:animate-none" style={{ width: `${w}%`, animationDelay: `${k * 200}ms` }} />
      ))}
    </div>
  );
}
