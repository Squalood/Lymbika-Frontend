"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUp, CalendarClock, FileText, HelpCircle, Loader2, MessageCircle, Mic, MicOff, Pill, Printer, Sparkles, Stethoscope, Undo2, User, Activity, ClipboardList } from "lucide-react";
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

const ESTILO_HECHO: Record<Hecho["tipo"], { clase: string; icono: typeof Pill }> = {
  paciente: { clase: "bg-slate-100 text-slate-700", icono: User },
  signos: { clase: "bg-rose-100 text-rose-700", icono: Activity },
  nota: { clase: "bg-sky-100 text-sky-700", icono: ClipboardList },
  receta: { clase: "bg-emerald-100 text-emerald-700", icono: Pill },
  documento: { clase: "bg-violet-100 text-violet-700", icono: FileText },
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
  const fin = useRef<HTMLDivElement | null>(null);
  // La consulta más reciente, para aplicar el plan sobre lo último que hay en pantalla.
  const actual = useRef(consulta);
  actual.current = consulta;

  useEffect(() => {
    setHayVoz(Boolean(constructorVoz()));
    caja.current?.focus();
    return () => voz.current?.stop();
  }, []);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [hilo, pensando]);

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

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-sky-500 p-[1.5px] shadow-lg shadow-indigo-500/20">
      <div className="rounded-[calc(1.5rem-1.5px)] bg-gradient-to-br from-violet-50 via-white to-sky-50 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-sky-500 text-white shadow-md">
            <Sparkles className="h-5 w-5" />
            {pensando && <span className="absolute inset-0 animate-ping rounded-2xl bg-violet-400/50 motion-reduce:animate-none" />}
          </span>
          <div>
            <p className="font-bold leading-tight">Tu asistente de consulta</p>
            <p className="text-sm text-muted-foreground">{pensando ? "Ordenando…" : "Escríbeme o díctame como te salga. Yo lo acomodo."}</p>
          </div>
        </div>

        <div className="mt-4 max-h-[26rem] space-y-3 overflow-y-auto pr-1">
          {hilo.length === 0 && (
            <div className="rounded-2xl bg-white/70 p-4 text-sm text-slate-600 ring-1 ring-indigo-100">
              <p className="font-semibold text-slate-800">¿Qué necesitas?</p>
              <p className="mt-1">
                Por ejemplo: <span className="italic">«Juan Pérez 45 años, garganta 3 días, fiebre 38.5, TA 120/80, faringe hiperémica, dx faringitis. Paracetamol 500 c/8 por 3 días, incapacidad 3 días y revisión en una semana»</span>. Lo pongo en la nota, la receta, los documentos y te dejo listo el seguimiento.
              </p>
            </div>
          )}

          <AnimatePresence initial={false}>
            {hilo.map((m, i) =>
              m.de === "doctor" ? (
                <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-gradient-to-br from-indigo-600 to-violet-600 px-4 py-2.5 text-sm text-white shadow-sm">
                  {m.texto}
                </motion.div>
              ) : (
                <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`max-w-[95%] space-y-3 rounded-2xl rounded-bl-md bg-white p-4 shadow-sm ring-1 ring-indigo-100 ${m.deshecho ? "opacity-60" : ""}`}>
                  <p className="text-[15px] leading-snug text-slate-800">{m.deshecho ? "Lo regresé como estaba." : m.plan.respuesta}</p>

                  {!m.deshecho && m.hechos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.hechos.map((h, k) => {
                        const e = ESTILO_HECHO[h.tipo];
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => onIr(h.tipo === "receta" ? "receta" : h.tipo === "documento" ? "documentos" : "nota")}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition hover:brightness-95 ${e.clase}`}
                          >
                            <e.icono className="h-3.5 w-3.5" /> {h.texto}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {!m.deshecho && m.plan.recetaAgregar.length > 0 && (
                    <ul className="space-y-1 rounded-xl bg-emerald-50/70 p-2.5 text-sm">
                      {m.plan.recetaAgregar.map((l, k) => {
                        const p = m.plan.productos[k];
                        return (
                          <li key={k} className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                              <b>{l.nombre}</b> <span className="text-slate-600">{[l.dosis, l.frecuencia, l.duracion].filter(Boolean).join(" · ")}</span>
                            </span>
                            {p ? (
                              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.existencia > 0 ? "bg-emerald-600 text-white" : "bg-orange-100 text-orange-700"}`}>
                                {p.existencia > 0 ? `Hay ${p.existencia}` : "Sin existencia"}
                                {p.precio != null ? ` · $${p.precio}` : ""}
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">No está en catálogo</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {!m.deshecho && m.plan.avisos.map((a, k) => (
                    <p key={k} className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> <span><b>Revisa:</b> {a}</span>
                    </p>
                  ))}

                  {!m.deshecho && (m.plan.documentos.length > 0 || m.plan.seguimiento || m.plan.referencia) && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {m.plan.documentos.length > 0 &&
                        docsNuevos(m).map((d, k) => (
                          <button key={k} type="button" onClick={() => onImprimir({ titulo: d.titulo, texto: d.texto })} className="flex items-center gap-3 rounded-xl bg-violet-600 px-3 py-2.5 text-left text-sm font-semibold text-white shadow-sm transition hover:bg-violet-700">
                            <Printer className="h-5 w-5 shrink-0" /> <span>Imprimir {d.titulo.toLowerCase()}</span>
                          </button>
                        ))}
                      {m.plan.seguimiento && (
                        <button
                          type="button"
                          disabled={m.segHecho || ocupado === `seg${i}`}
                          onClick={() => seguimiento(i, m.plan.seguimiento!)}
                          className="flex items-center gap-3 rounded-xl bg-amber-500 px-3 py-2.5 text-left text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-60"
                        >
                          {ocupado === `seg${i}` ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : m.segHecho ? <MessageCircle className="h-5 w-5 shrink-0" /> : <CalendarClock className="h-5 w-5 shrink-0" />}
                          <span>{m.segHecho ? "Seguimiento programado" : `Seguimiento el ${fechaLarga(sumarDiasIso(hoy, m.plan.seguimiento.dias))}`}</span>
                        </button>
                      )}
                      {m.plan.referencia && (
                        <button
                          type="button"
                          disabled={m.refHecha || ocupado === `ref${i}`}
                          onClick={() => referir(i, m.plan.referencia!)}
                          className="flex items-center gap-3 rounded-xl bg-sky-600 px-3 py-2.5 text-left text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:opacity-60"
                        >
                          {ocupado === `ref${i}` ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <Stethoscope className="h-5 w-5 shrink-0" />}
                          <span>{m.refHecha ? "Referencia hecha" : `Referir a ${m.plan.referencia.especialidad}`}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {!m.deshecho && m.plan.preguntas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.plan.preguntas.map((q, k) => (
                        <button key={k} type="button" onClick={() => {
                            setPista(q);
                            caja.current?.focus();
                          }} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200">
                          <HelpCircle className="h-3.5 w-3.5" /> {q}
                        </button>
                      ))}
                    </div>
                  )}

                  {!m.deshecho && m.hechos.length > 0 && i === ultimo && (
                    <button type="button" onClick={() => deshacer(i)} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                      <Undo2 className="h-3.5 w-3.5" /> Deshacer
                    </button>
                  )}
                </motion.div>
              ),
            )}
          </AnimatePresence>

          {pensando && (
            <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm ring-1 ring-indigo-100">
              {[0, 1, 2].map((k) => (
                <span key={k} className="h-2 w-2 animate-bounce rounded-full bg-gradient-to-br from-violet-500 to-sky-500 motion-reduce:animate-none" style={{ animationDelay: `${k * 120}ms` }} />
              ))}
            </div>
          )}
          <div ref={fin} />
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" onClick={() => enviar(s)} disabled={pensando} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-sm ring-1 ring-indigo-100 transition hover:bg-indigo-600 hover:text-white disabled:opacity-50">
              {s}
            </button>
          ))}
        </div>

        <div className={`mt-2 flex items-end gap-2 rounded-2xl bg-white p-2 shadow-sm ring-2 transition ${escuchando ? "ring-rose-400" : "ring-indigo-100 focus-within:ring-indigo-400"}`}>
          {hayVoz && (
            <button
              type="button"
              onClick={dictar}
              aria-label={escuchando ? "Detener dictado" : "Dictar con voz"}
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition ${escuchando ? "bg-rose-500" : "bg-gradient-to-br from-violet-600 to-indigo-600 hover:scale-105"}`}
            >
              {escuchando && <span className="absolute inset-0 animate-ping rounded-xl bg-rose-400 opacity-60 motion-reduce:animate-none" />}
              {escuchando ? <MicOff className="relative h-5 w-5" /> : <Mic className="relative h-5 w-5" />}
            </button>
          )}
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
            rows={Math.min(5, Math.max(1, texto.split("\n").length + Math.floor(texto.length / 90)))}
            placeholder={escuchando ? "Te escucho… habla con naturalidad" : pista ?? "Escribe o dicta lo que sea, en el orden que sea"}
            className="min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => enviar()}
            disabled={!texto.trim() || pensando}
            aria-label="Enviar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white transition hover:scale-105 disabled:scale-100 disabled:opacity-40"
          >
            {pensando ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" />}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Solo ordena lo que tú dices: no agrega diagnósticos, medicamentos ni dosis. Revisa antes de imprimir.</p>
      </div>
    </div>
  );
}
