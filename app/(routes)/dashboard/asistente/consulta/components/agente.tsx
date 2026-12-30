"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUp, CalendarClock, Camera, ClipboardPaste, CornerDownRight, FileText, Loader2, MessageCircle, Mic, Paperclip, Printer, Square, Stethoscope, Undo2, X } from "lucide-react";
import { preguntarAgente, programarSeguimiento, referirPaciente } from "../acciones";
import { sumarDiasIso } from "../calculos";
import { fechaLarga } from "../plantillas";
import { aplicarPlan, type Hecho } from "../plan";
import { lecturaRapida } from "../lectura-rapida";
import { comprimirFoto } from "../comprimir";
import type { ArchivoConsulta, Consulta, PlanAgente } from "../tipos";
import { constructorVoz, type Reconocedor } from "../voz";

type Mensaje =
  | { de: "doctor"; texto: string; archivos?: string[] }
  | { de: "agente"; plan: PlanAgente; hechos: Hecho[]; antes: Partial<Consulta>; deshecho?: boolean; segHecho?: boolean; refHecha?: boolean; guardados?: number; errorGuardar?: string | null; pegadas?: number[] };

const MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_ADJUNTOS = 3;
const MAX_MB = 5;

/** URL absoluta del archivo (S3/CloudFront ya la da completa; en local llega relativa). */
const urlArchivo = (u: string) => (u.startsWith("/") ? `${process.env.NEXT_PUBLIC_BACKEND_URL ?? ""}${u}` : u);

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
  onArchivos,
  inicial = null,
  onInicialUsado,
  sinFoco = false,
}: {
  /** Médico general: el teclado empieza en el nombre del paciente, no aquí. */
  sinFoco?: boolean;
  /** Lo que el doctor escribió o dictó en Inicio: se manda solo al abrir la consulta. */
  inicial?: string | null;
  onInicialUsado?: () => void;
  consulta: Consulta;
  hoy: string;
  farmacia: string | null;
  onCambiar: (cambios: Partial<Consulta>) => void;
  onIr: (pestana: "nota" | "receta" | "documentos" | "farmacia") => void;
  onImprimir: (d: { titulo: string; texto: string }) => void;
  antes: () => Promise<boolean>;
  onActualizada: (c: Consulta) => void;
  onArchivos: (archivos: ArchivoConsulta[]) => void;
}) {
  const [hilo, setHilo] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [pista, setPista] = useState<string | null>(null);
  const [adjuntos, setAdjuntos] = useState<File[]>([]);
  const camara = useRef<HTMLInputElement | null>(null);
  const galeria = useRef<HTMLInputElement | null>(null);
  const voz = useRef<Reconocedor | null>(null);
  const caja = useRef<HTMLTextAreaElement | null>(null);
  // La consulta más reciente, para aplicar el plan sobre lo último que hay en pantalla.
  const actual = useRef(consulta);
  const alAbrir = useRef(sinFoco);
  actual.current = consulta;

  useEffect(() => {
    setHayVoz(Boolean(constructorVoz()));
    if (!alAbrir.current) caja.current?.focus();
    return () => voz.current?.stop();
  }, []);

  function dictar() {
    const C = constructorVoz();
    if (!C) return;
    if (escuchando) return voz.current?.stop();
    const r = new C();
    r.lang = "es-MX";
    r.continuous = true;
    // Texto mientras habla (22-dic-2026: «tarda más en transcribir»): lo provisional se ve al
    // momento y se reemplaza cuando el navegador lo da por final.
    r.interimResults = true;
    const base = texto.trim();
    let finales = "";
    r.onresult = (e) => {
      let provisional = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finales += `${finales ? " " : ""}${e.results[i][0].transcript.trim()}`;
        else provisional += e.results[i][0].transcript;
      }
      setTexto([base, finales, provisional.trim()].filter(Boolean).join(" "));
    };
    r.onend = () => setEscuchando(false);
    voz.current = r;
    r.start();
    setEscuchando(true);
  }

  function adjuntar(lista: FileList | null) {
    if (!lista?.length) return;
    const nuevos = Array.from(lista).filter((f) => MIMES.includes(f.type) || f.type.startsWith("image/"));
    if (nuevos.length < lista.length) toast.error("Solo fotos o PDF.");
    if (adjuntos.length + nuevos.length > MAX_ADJUNTOS) toast.error(`Máximo ${MAX_ADJUNTOS} archivos a la vez.`);
    setAdjuntos((a) => [...a, ...nuevos].slice(0, MAX_ADJUNTOS));
    caja.current?.focus();
  }

  /** Con archivos va por la ruta del servidor (multipart): se guardan en la consulta y el agente los transcribe. */
  async function conArchivos(m: string, archivos: File[]) {
    const listos = await Promise.all(archivos.map(comprimirFoto));
    if (listos.some((f) => f.size > MAX_MB * 1024 * 1024)) return { ok: false as const, error: `Cada archivo debe pesar menos de ${MAX_MB} MB.` };
    const fd = new FormData();
    fd.append("consulta", consulta.documentId);
    fd.append("mensaje", m);
    if (farmacia) fd.append("farmacia", farmacia);
    listos.forEach((f) => fd.append("archivos", f, f.name));
    try {
      const res = await fetch("/api/agente/consulta-archivos", { method: "POST", body: fd });
      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.data) return { ok: false as const, error: j?.error ?? "No se pudo leer el archivo. Intenta de nuevo." };
      return { ok: true as const, data: j.data as PlanAgente, archivos: (j.archivos ?? null) as ArchivoConsulta[] | null, guardados: Number(j.guardados) || 0, errorGuardar: (j.errorGuardar ?? null) as string | null };
    } catch {
      return { ok: false as const, error: "Sin conexión. Intenta de nuevo." };
    }
  }

  const enviado = useRef(false);
  useEffect(() => {
    if (!inicial || enviado.current) return;
    enviado.current = true;
    onInicialUsado?.();
    void enviar(inicial);
    // Solo al abrir con texto de Inicio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inicial]);

  async function enviar(mensaje = texto) {
    const archivos = adjuntos;
    const m = mensaje.trim() || (archivos.length ? "Lee lo que adjunto y guárdalo en la consulta." : "");
    if (!m || pensando) return;
    voz.current?.stop();
    setTexto("");
    setPista(null);
    setAdjuntos([]);
    setHilo((h) => [...h, { de: "doctor", texto: m, archivos: archivos.map((f) => f.name) }]);
    // Al instante, sin esperar al modelo: signos, edad, sexo y alergias que se leen con certeza.
    const rapida = lecturaRapida(m);
    let llenadoAlInstante: string[] = [];
    if (rapida) {
      const { cambios, hechos } = aplicarPlan(actual.current, rapida, hoy);
      if (Object.keys(cambios).length) {
        onCambiar(cambios);
        actual.current = { ...actual.current, ...cambios };
        llenadoAlInstante = hechos.map((x) => x.texto);
      }
    }
    setPista(llenadoAlInstante.length ? `Ya puse: ${llenadoAlInstante.join(" · ")}. Acomodo lo demás…` : null);
    setPensando(true);
    if (archivos.length && !(await antes())) {
      setPensando(false);
      setAdjuntos(archivos);
      setHilo((h) => h.slice(0, -1));
      return;
    }
    const r = archivos.length ? await conArchivos(m, archivos) : await preguntarAgente(consulta.documentId, m, farmacia);
    setPensando(false);
    setPista(null);
    if (!r.ok) {
      // Lo que ya se llenó al instante se queda; el texto regresa a la caja para reintentar.
      toast.error(llenadoAlInstante.length ? `Ya quedó: ${llenadoAlInstante.join(" · ")}. Lo demás no se pudo acomodar (${r.error}); vuelve a mandarlo o escríbelo en la nota.` : r.error);
      setTexto(mensaje.trim());
      setAdjuntos(archivos);
      setHilo((h) => h.slice(0, -1));
      return;
    }
    const extra = "guardados" in r ? r : null;
    if (extra?.archivos) onArchivos(extra.archivos);
    if (extra?.guardados) toast.success(extra.guardados === 1 ? "Archivo guardado en la consulta." : `${extra.guardados} archivos guardados en la consulta.`);
    if (extra?.errorGuardar) toast.error(extra.errorGuardar);
    const { cambios, antes: previo, hechos } = aplicarPlan(actual.current, r.data, hoy);
    if (Object.keys(cambios).length) onCambiar(cambios);
    setHilo((h) => [...h, { de: "agente", plan: r.data, hechos, antes: previo, guardados: extra?.guardados, errorGuardar: extra?.errorGuardar }]);
  }

  /** Pasa una transcripción a antecedentes, tal cual (el doctor decide; nada se interpreta). */
  function pegarLectura(i: number, k: number, l: { tipo: string; contenido: string }) {
    const previo = actual.current.antecedentes ?? "";
    const bloque = `${l.tipo.charAt(0).toUpperCase()}${l.tipo.slice(1)} (archivo adjunto, ${fechaLarga(hoy)}):\n${l.contenido}`;
    onCambiar({ antecedentes: previo ? `${previo}\n\n${bloque}` : bloque });
    setHilo((h) => h.map((x, j) => (j === i && x.de === "agente" ? { ...x, pegadas: [...(x.pegadas ?? []), k] } : x)));
    toast.success("Pasado a antecedentes.");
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
            <p className="text-sm text-slate-500">{pensando ? (pista ?? "Acomodando lo que me dijiste…") : escuchando ? "Te escucho. Habla con naturalidad." : "Escríbeme o díctame revuelto. Yo lo pongo en su lugar."}</p>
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
            placeholder={escuchando ? "…" : (!pensando && pista) || "juan pérez 45 años, garganta desde el lunes, 38.5, dx faringitis, paracetamol 500 c/8 3 días, incapacidad 3 días, lo reviso en una semana"}
            className="block w-full resize-none bg-transparent px-3 py-2 text-lg leading-snug text-navy caret-[color:var(--tema,#0E9AA7)] outline-none placeholder:text-slate-400"
          />
          {adjuntos.length > 0 && (
            <ul className="flex flex-wrap gap-2 px-2 pb-2">
              {adjuntos.map((f, k) => (
                <li key={`${f.name}-${k}`} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-navy ring-1 ring-[#C9D8F7]">
                  <FileText className="h-4 w-4 text-[color:var(--tema,#0E9AA7)]" />
                  {f.name.length > 28 ? `${f.name.slice(0, 25)}…` : f.name}
                  <button type="button" onClick={() => setAdjuntos((a) => a.filter((_, j) => j !== k))} aria-label={`Quitar ${f.name}`} className="text-slate-400 hover:text-navy">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
              <li className="self-center text-xs text-slate-500">Se guarda en la consulta y lo transcribo. Escribe qué hago con él o solo manda.</li>
            </ul>
          )}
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
            <input ref={camara} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { adjuntar(e.target.files); e.target.value = ""; }} />
            <input ref={galeria} type="file" accept="image/*,application/pdf" multiple className="sr-only" onChange={(e) => { adjuntar(e.target.files); e.target.value = ""; }} />
            <button
              type="button"
              onClick={() => galeria.current?.click()}
              disabled={pensando || adjuntos.length >= MAX_ADJUNTOS}
              aria-label="Adjuntar foto o PDF (receta, estudio, nota)"
              title="Adjuntar foto o PDF"
              className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-navy ring-1 ring-[#C9D8F7] transition hover:bg-[#EEF3FF] disabled:opacity-40"
            >
              <Paperclip className="h-5 w-5" /> <span className="hidden sm:inline">Adjuntar</span>
            </button>
            <button
              type="button"
              onClick={() => camara.current?.click()}
              disabled={pensando || adjuntos.length >= MAX_ADJUNTOS}
              aria-label="Tomar foto"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-navy ring-1 ring-[#C9D8F7] transition hover:bg-[#EEF3FF] disabled:opacity-40 sm:hidden"
            >
              <Camera className="h-5 w-5" />
            </button>
            <span className="flex-1" />
            <span className="hidden text-xs text-slate-400 sm:inline">Enter para mandar</span>
            <button
              type="button"
              onClick={() => enviar()}
              disabled={(!texto.trim() && !adjuntos.length) || pensando}
              aria-label="Ordenar"
              className="flex h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--tema,#0E9AA7)] px-3.5 text-sm font-bold text-white transition hover:brightness-95 disabled:opacity-35 min-[420px]:px-5"
            >
              {/* En 360–419 px no cabía junto a Dictar, Adjuntar y Cámara (se salía por la derecha). */}
              {pensando ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" />} <span className="hidden min-[420px]:inline">Ordenar</span>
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
                    <span className="line-clamp-2">
                      {m.archivos?.length ? <span className="mr-1 inline-flex items-center gap-1 font-semibold text-slate-700"><Paperclip className="h-3.5 w-3.5" />{m.archivos.length}</span> : null}
                      {m.texto}
                    </span>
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
                            className="grid w-full grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-left text-sm transition last:border-0 hover:bg-[#2459E8]/[0.06]"
                          >
                            <span className="font-semibold text-[#2459E8]">{RENGLON[h.tipo]}</span>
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

                    {(m.guardados ?? 0) > 0 && (
                      <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[color:var(--tema,#0E9AA7)]">
                        <Paperclip className="h-4 w-4" /> {m.guardados === 1 ? "Archivo guardado en la consulta." : `${m.guardados} archivos guardados en la consulta.`}
                      </p>
                    )}
                    {m.errorGuardar && <p className="mt-2 text-sm font-semibold text-[#FF6A3D]">{m.errorGuardar}</p>}

                    {!m.deshecho && (m.plan.lecturas ?? []).length > 0 && (
                      <div className="mt-3 space-y-2">
                        {(m.plan.lecturas ?? []).map((l, k) => (
                          <div key={k} className="rounded-2xl bg-[#F4F8FF] p-3 ring-1 ring-[#DCE6FA]">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Transcrito · {l.tipo}</p>
                              <button
                                type="button"
                                disabled={m.pegadas?.includes(k)}
                                onClick={() => pegarLectura(i, k, l)}
                                className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-navy ring-1 ring-[#C9D8F7] transition hover:bg-[#EEF3FF] disabled:opacity-50"
                              >
                                <ClipboardPaste className="h-3.5 w-3.5" /> {m.pegadas?.includes(k) ? "En antecedentes" : "Pasar a antecedentes"}
                              </button>
                            </div>
                            <p className="mt-1.5 whitespace-pre-line text-sm leading-snug text-navy">{l.contenido}</p>
                          </div>
                        ))}
                        <p className="text-xs text-slate-500">Copia tal cual del archivo, sin interpretar. Compáralo con el original.</p>
                      </div>
                    )}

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

        {(consulta.archivos ?? []).length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Archivos de la consulta</span>
            {(consulta.archivos ?? []).map((a) => (
              <a key={a.id} href={urlArchivo(a.url)} target="_blank" rel="noopener noreferrer" className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-navy ring-1 ring-[#C9D8F7] transition hover:bg-[#EEF3FF]">
                <FileText className="h-3.5 w-3.5 text-[color:var(--tema,#0E9AA7)]" />
                {a.name.length > 24 ? `${a.name.slice(0, 21)}…` : a.name}
              </a>
            ))}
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
        className="absolute inset-0 bg-gradient-to-br from-[#2459E8] via-[#5FB0C9] to-[#D7F53B]"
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
        <span key={k} className="w-1 animate-pulse rounded-full bg-[#2459E8] motion-reduce:animate-none" style={{ height: `${[60, 100, 45, 80][k]}%`, animationDelay: `${k * 150}ms` }} />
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
