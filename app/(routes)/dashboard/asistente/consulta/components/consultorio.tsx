"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Calculator, Check, ClipboardList, FileText, Loader2, MessageCircle, Mic, MicOff, Pill, Plus, Printer, Search, Send, Settings2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { crearConsulta, dictarConsulta, guardarConsulta, listarConsultas, verConsulta } from "../acciones";
import { imc, nivelSigno } from "../calculos";
import { fechaLarga } from "../plantillas";
import type { Consulta, DatosConsultorio, Membrete, ResumenConsulta, Signos } from "../tipos";
import Calculadoras from "./calculadoras";
import Documentos from "./documentos";
import Hoja, { VistaHoja, type ContenidoHoja } from "./hoja";
import Receta from "./receta";
import Seguimiento from "./seguimiento";

type Pestana = "nota" | "receta" | "documentos" | "calculadoras" | "farmacia";
type EstadoGuardado = "guardado" | "pendiente" | "guardando" | "error";

// Pasos de la consulta, en el orden en que se trabaja. Calculadoras va aparte: es una herramienta.
const PESTANAS: { id: Pestana; titulo: string; corto: string; icono: typeof Pill; paso: number | null }[] = [
  { id: "nota", titulo: "Consulta", corto: "Consulta", icono: ClipboardList, paso: 1 },
  { id: "receta", titulo: "Receta", corto: "Receta", icono: Pill, paso: 2 },
  { id: "documentos", titulo: "Documentos", corto: "Docs", icono: FileText, paso: 3 },
  { id: "farmacia", titulo: "Entregar", corto: "Entregar", icono: Send, paso: 4 },
  { id: "calculadoras", titulo: "Calculadoras", corto: "Calc.", icono: Calculator, paso: null },
];

/** Qué paso ya tiene algo: para la palomita del paso. */
function pasoListo(id: Pestana, c: Consulta): boolean {
  if (id === "nota") return Boolean(c.motivo || c.diagnostico);
  if (id === "receta") return (c.receta ?? []).length > 0;
  if (id === "documentos") return (c.documentos ?? []).length > 0;
  if (id === "farmacia") return c.pedidoEstado !== "sin_pedido" || (c.seguimientos ?? []).length > 0;
  return false;
}

const iniciales = (nombre: string | null) =>
  (nombre ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

const CAMPOS_NOTA: { campo: "motivo" | "antecedentes" | "exploracion" | "diagnostico" | "plan"; titulo: string; filas: number; ayuda: string }[] = [
  { campo: "motivo", titulo: "Motivo y padecimiento actual", filas: 3, ayuda: "Qué le pasa, desde cuándo, cómo ha evolucionado" },
  { campo: "antecedentes", titulo: "Antecedentes", filas: 2, ayuda: "Personales, familiares, medicamentos que toma" },
  { campo: "exploracion", titulo: "Exploración física", filas: 3, ayuda: "Hallazgos" },
  { campo: "diagnostico", titulo: "Diagnóstico", filas: 2, ayuda: "Impresión diagnóstica" },
  { campo: "plan", titulo: "Plan", filas: 2, ayuda: "Tratamiento, estudios, próxima cita" },
];

const SIGNOS: { k: keyof Signos; t: string; p: string }[] = [
  { k: "ta", t: "TA", p: "120/80" },
  { k: "fc", t: "FC", p: "lpm" },
  { k: "fr", t: "FR", p: "rpm" },
  { k: "temp", t: "Temp", p: "°C" },
  { k: "spo2", t: "SpO₂", p: "%" },
  { k: "peso", t: "Peso", p: "kg" },
  { k: "talla", t: "Talla", p: "cm" },
  { k: "glucosa", t: "Glucosa", p: "mg/dL" },
];

// Dictado por voz del navegador (Chrome y Edge en es-MX). Sin él, el botón no sale.
type ResultadoVoz = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Reconocedor = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: ResultadoVoz) => void) | null; onend: (() => void) | null };
type ConstructorVoz = new () => Reconocedor;
function constructorVoz(): ConstructorVoz | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: ConstructorVoz; webkitSpeechRecognition?: ConstructorVoz };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const FARMACIA_LOCAL = "consultorio:farmacia";

export default function Consultorio({ datos, lista: listaInicial, inicial, hoy }: { datos: DatosConsultorio; lista: ResumenConsulta[]; inicial: Consulta | null; hoy: string }) {
  const [lista, setLista] = useState(listaInicial);
  const [consulta, setConsulta] = useState<Consulta | null>(inicial);
  const [pestana, setPestana] = useState<Pestana>("nota");
  const [estado, setEstado] = useState<EstadoGuardado>("guardado");
  const [busqueda, setBusqueda] = useState("");
  const [hoja, setHoja] = useState<ContenidoHoja | null>(null);
  const [dictado, setDictado] = useState("");
  const [acomodando, setAcomodando] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const [editarMembrete, setEditarMembrete] = useState(false);
  const [farmacia, setFarmaciaEstado] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  // Los datos de la hoja que se usan para cada consulta nueva (el último que guardó el doctor).
  const [membreteBase, setMembreteBase] = useState<Membrete>(datos.membrete);

  const pendiente = useRef<Record<string, unknown>>({});
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idActual = useRef<string | null>(inicial?.documentId ?? null);
  const voz = useRef<Reconocedor | null>(null);

  useEffect(() => {
    setHayVoz(Boolean(constructorVoz()));
    const guardada = window.localStorage.getItem(FARMACIA_LOCAL);
    if (guardada && datos.farmacias.some((f) => f.documentId === guardada)) setFarmaciaEstado(guardada);
    else if (datos.farmacias.length === 1) setFarmaciaEstado(datos.farmacias[0].documentId);
  }, [datos.farmacias]);

  const setFarmacia = (f: string) => {
    setFarmaciaEstado(f || null);
    if (f) window.localStorage.setItem(FARMACIA_LOCAL, f);
  };

  /** Manda a Strapi lo que falte por guardar. true = quedó guardado. */
  const guardarYa = useCallback(async (): Promise<boolean> => {
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
    const id = idActual.current;
    const cambios = pendiente.current;
    if (!id || !Object.keys(cambios).length) return true;
    pendiente.current = {};
    setEstado("guardando");
    const r = await guardarConsulta(id, cambios);
    if (!r.ok) {
      pendiente.current = { ...cambios, ...pendiente.current };
      setEstado("error");
      toast.error(`No se guardó: ${r.error}`);
      return false;
    }
    setEstado(Object.keys(pendiente.current).length ? "pendiente" : "guardado");
    setLista((l) => l.map((x) => (x.documentId === id ? { ...x, pacienteNombre: r.data.pacienteNombre, diagnostico: r.data.diagnostico, pedidoEstado: r.data.pedidoEstado } : x)));
    return true;
  }, []);

  // Guardado automático: 1 s después de dejar de escribir, y al cerrar la pestaña.
  const cambiar = useCallback(
    (cambios: Partial<Consulta>) => {
      setConsulta((c) => (c ? { ...c, ...cambios } : c));
      pendiente.current = { ...pendiente.current, ...cambios };
      setEstado("pendiente");
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void guardarYa(), 1000);
    },
    [guardarYa],
  );

  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if (Object.keys(pendiente.current).length) {
        void guardarYa();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [guardarYa]);

  // Ctrl/Cmd + P imprime la receta de la consulta abierta (en lugar de la página entera).
  const imprimirRef = useRef<() => void>(() => {});
  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        imprimirRef.current();
      }
    };
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);

  async function abrir(id: string) {
    if (!(await guardarYa())) return;
    const r = await verConsulta(id);
    if (!r.ok) return toast.error(r.error);
    idActual.current = r.data.documentId;
    setConsulta(r.data);
    setEstado("guardado");
    setPestana("nota");
    window.history.replaceState(null, "", `/dashboard/asistente/consulta?id=${r.data.documentId}`);
  }

  async function nueva() {
    if (!(await guardarYa())) return;
    setCreando(true);
    const r = await crearConsulta({ membrete: membreteBase });
    setCreando(false);
    if (!r.ok) return toast.error(r.error);
    idActual.current = r.data.documentId;
    setConsulta(r.data);
    setEstado("guardado");
    setPestana("nota");
    setDictado("");
    setLista((l) => [{ documentId: r.data.documentId, folio: r.data.folio, fecha: r.data.fecha, estado: r.data.estado, pacienteNombre: null, pacienteEdad: null, diagnostico: null, pedidoEstado: r.data.pedidoEstado }, ...l]);
    window.history.replaceState(null, "", `/dashboard/asistente/consulta?id=${r.data.documentId}`);
  }

  useEffect(() => {
    const q = busqueda.trim();
    if (!q) return;
    const t = setTimeout(async () => {
      const r = await listarConsultas(q);
      if (r.ok) setLista(r.data);
    }, 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  function cambiarSigno(k: keyof Signos, v: string) {
    if (!consulta) return;
    const signos: Signos = { ...(consulta.signos ?? {}), [k]: v };
    if (k === "peso" || k === "talla") {
      const r = imc(signos.peso, signos.talla);
      signos.imc = r ? String(r.valor) : "";
    }
    cambiar({ signos });
  }

  function dictar() {
    const C = constructorVoz();
    if (!C) return;
    if (escuchando) {
      voz.current?.stop();
      return;
    }
    const r = new C();
    r.lang = "es-MX";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      let nuevo = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) nuevo += e.results[i][0].transcript;
      if (nuevo) setDictado((d) => `${d}${d && !d.endsWith(" ") ? " " : ""}${nuevo.trim()}`);
    };
    r.onend = () => setEscuchando(false);
    voz.current = r;
    r.start();
    setEscuchando(true);
  }

  async function acomodar() {
    if (!consulta || dictado.trim().length < 15) return toast.error("Dicta o escribe un poco más de la consulta.");
    voz.current?.stop();
    setAcomodando(true);
    const r = await dictarConsulta(dictado);
    setAcomodando(false);
    if (!r.ok) return toast.error(r.error);
    const cambios: Partial<Consulta> = { ...r.data.campos };
    if (r.data.signos) {
      const signos: Signos = { ...(consulta.signos ?? {}), ...r.data.signos };
      const i = imc(signos.peso, signos.talla);
      if (i) signos.imc = String(i.valor);
      cambios.signos = signos;
    }
    if (r.data.receta.length) cambios.receta = [...(consulta.receta ?? []), ...r.data.receta];
    cambiar(cambios);
    toast.success(r.data.receta.length ? `Listo: nota acomodada y ${r.data.receta.length} medicamento(s) en Receta. Revisa antes de imprimir.` : "Listo: nota acomodada. Revisa antes de imprimir.");
    if (r.data.faltan.length) toast.info(`No dictaste: ${r.data.faltan.join(", ")}.`);
  }

  async function imprimir(contenido: ContenidoHoja) {
    await guardarYa();
    setHoja(contenido);
    // Un cuadro para que React pinte la hoja antes de abrir el diálogo de impresión.
    setTimeout(() => window.print(), 150);
  }

  imprimirRef.current = () => {
    if (consulta) void imprimir({ tipo: "receta" });
  };

  const etiquetaGuardado = { guardado: "Guardado", pendiente: "Sin guardar…", guardando: "Guardando…", error: "Sin guardar" }[estado];

  return (
    <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background px-4 py-3 shadow-sm">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG local; el loader de next/image es para la media de S3 */}
        <img src="/logos/logo-lymbika.svg" alt="Lymbika" className="h-8 w-auto" />
        <span className="hidden h-6 w-px bg-slate-200 sm:block" />
        <span className="hidden font-semibold sm:block">Consultorio</span>
      </div>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span>{fechaLarga(hoy)}</span>
        {membreteBase.nombre && <span className="hidden rounded-full bg-primary/10 px-3 py-1 font-medium text-primary sm:inline">{membreteBase.nombre}</span>}
      </div>
    </div>
    <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
      <aside className="space-y-3">
        <Button className="w-full" onClick={nueva} disabled={creando}>
          {creando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />} Nueva consulta
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Paciente, folio o teléfono" className="pl-9" />
        </div>
        <div className="max-h-[60vh] space-y-1 overflow-auto">
          {lista.length === 0 && <p className="px-2 text-sm text-muted-foreground">Aún no hay consultas.</p>}
          {lista.map((c) => (
            <button
              key={c.documentId}
              type="button"
              onClick={() => abrir(c.documentId)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-background ${consulta?.documentId === c.documentId ? "bg-background shadow-sm ring-1 ring-primary/30" : ""}`}
            >
              <span className="block truncate font-medium">{c.pacienteNombre || "Sin nombre"}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {fechaLarga(c.fecha)} · {c.diagnostico || c.folio}
                {c.pedidoEstado === "pendiente" ? " · en farmacia" : c.pedidoEstado === "surtido" ? " · surtida" : ""}
              </span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setEditarMembrete(true)} className="flex items-center gap-1 px-2 text-xs text-primary underline-offset-4 hover:underline">
          <Settings2 className="h-3.5 w-3.5" /> Mis datos para la hoja (cédula, especialidad…)
        </button>
      </aside>

      {!consulta ? (
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[hsl(227.6_76%_42.5%)] to-[hsl(227.6_76%_30%)] p-6 text-white sm:p-10">
          <p className="text-sm text-white/70">Tu consultorio Lymbika</p>
          <h1 className="mt-1 max-w-xl text-3xl font-bold leading-tight sm:text-4xl">Atiende, receta e imprime en un solo lugar</h1>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: 1, t: "Dicta la consulta", d: "Habla o escribe de corrido; se acomoda sola en la nota." },
              { n: 2, t: "Arma la receta", d: "Ves qué hay en la farmacia y a qué precio." },
              { n: 3, t: "Imprime con el logo", d: "Receta, certificados, constancias, incapacidad." },
              { n: 4, t: "Entrega y da seguimiento", d: "La farmacia la recibe en su caja y tú mandas el WhatsApp." },
            ].map((x) => (
              <div key={x.n} className="rounded-2xl bg-white/10 p-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-[hsl(227.6_76%_42.5%)]">{x.n}</span>
                <p className="mt-3 font-semibold">{x.t}</p>
                <p className="mt-1 text-sm text-white/75">{x.d}</p>
              </div>
            ))}
          </div>
          <Button onClick={nueva} disabled={creando} size="lg" className="mt-6 h-12 bg-white px-6 text-base text-[hsl(227.6_76%_42.5%)] hover:bg-white/90">
            {creando ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Plus className="mr-2 h-5 w-5" />} Empezar una consulta
          </Button>
        </div>
      ) : (
        <section className="min-w-0 space-y-4">
          <div className="rounded-2xl border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {consulta.folio} · {fechaLarga(consulta.fecha)}
                <span className={`ml-2 inline-flex items-center gap-1 ${estado === "error" ? "text-red-600" : ""}`}>
                  {estado === "guardado" ? <Check className="h-3 w-3" /> : estado === "guardando" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  {etiquetaGuardado}
                </span>
              </p>
            </div>
            <div className="mt-3 grid items-center gap-2 sm:grid-cols-[auto_2fr_1fr_auto_1.2fr]">
              <span className="hidden h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary sm:flex">{iniciales(consulta.pacienteNombre)}</span>
              <Input value={consulta.pacienteNombre ?? ""} onChange={(e) => cambiar({ pacienteNombre: e.target.value })} placeholder="Nombre del paciente" className="h-11 text-base font-semibold" />
              <Input value={consulta.pacienteEdad ?? ""} onChange={(e) => cambiar({ pacienteEdad: e.target.value })} placeholder="Edad (34 años)" />
              <div className="flex gap-1">
                {(["F", "M"] as const).map((x) => (
                  <button key={x} type="button" onClick={() => cambiar({ pacienteSexo: consulta.pacienteSexo === x ? null : x })} className={`h-10 w-10 rounded-md border text-sm ${consulta.pacienteSexo === x ? "border-primary bg-primary text-primary-foreground" : ""}`}>
                    {x}
                  </button>
                ))}
              </div>
              <Input value={consulta.pacienteTelefono ?? ""} onChange={(e) => cambiar({ pacienteTelefono: e.target.value })} placeholder="WhatsApp (10 dígitos)" inputMode="tel" />
            </div>
            <Input value={consulta.alergias ?? ""} onChange={(e) => cambiar({ alergias: e.target.value })} placeholder="Alergias" className="mt-2 border-red-200 placeholder:text-red-300" />
          </div>

          <nav className="grid grid-cols-5 gap-1 rounded-2xl bg-slate-100 p-1">
            {PESTANAS.map((p) => {
              const listo = pasoListo(p.id, consulta);
              const activo = pestana === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPestana(p.id)}
                  className={`relative flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-xs transition sm:flex-row sm:justify-center sm:gap-2 sm:text-sm ${activo ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {activo && <motion.span layoutId="paso-activo" className="absolute inset-0 rounded-xl bg-background shadow-sm" transition={{ type: "spring", bounce: 0.2, duration: 0.4 }} />}
                  <span className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${listo ? "bg-emerald-500 text-white" : activo ? "bg-primary text-primary-foreground" : "bg-slate-300 text-slate-700"}`}>
                    {listo ? <Check className="h-3.5 w-3.5" /> : p.paso ?? <p.icono className="h-3.5 w-3.5" />}
                  </span>
                  <span className="relative sm:hidden">{p.corto}</span>
                  <span className="relative hidden sm:inline">{p.titulo}</span>
                </button>
              );
            })}
          </nav>

          <AnimatePresence mode="wait">
          <motion.div key={pestana} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {pestana === "nota" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <p className="mb-2 flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-primary" /> {escuchando ? "Te escucho… habla con naturalidad" : "Dicta la consulta de corrido"}</p>
                <Textarea
                  value={dictado}
                  onChange={(e) => setDictado(e.target.value)}
                  rows={4}
                  placeholder="Ej.: Femenino de 34 años, dolor de garganta de 3 días, fiebre de 38, TA 120/80, faringe hiperémica sin exudado. Dx faringitis viral. Paracetamol 500 mg una tableta cada 8 horas por 3 días…"
                  className="bg-background"
                />
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {hayVoz && (
                    <button
                      type="button"
                      onClick={dictar}
                      aria-label={escuchando ? "Detener dictado" : "Dictar con voz"}
                      className={`relative flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition ${escuchando ? "bg-red-500" : "bg-primary hover:scale-105"}`}
                    >
                      {escuchando && <span className="absolute inset-0 animate-ping rounded-full bg-red-400 opacity-60 motion-reduce:animate-none" />}
                      {escuchando ? <MicOff className="relative h-6 w-6" /> : <Mic className="relative h-6 w-6" />}
                    </button>
                  )}
                  <Button type="button" onClick={acomodar} disabled={acomodando} className="h-11 px-5">
                    {acomodando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />} Acomodar en la nota
                  </Button>
                  <span className="text-xs text-muted-foreground">Solo acomoda lo que dijiste; no agrega diagnósticos ni medicamentos.</span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {SIGNOS.map((s) => {
                  const n = nivelSigno(s.k, consulta.signos?.[s.k]);
                  const color = n.nivel === "alerta" ? "border-red-400 bg-red-50 text-red-800" : n.nivel === "atencion" ? "border-amber-400 bg-amber-50 text-amber-900" : "";
                  return (
                    <div key={s.k} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{s.t}</Label>
                      <Input value={consulta.signos?.[s.k] ?? ""} onChange={(e) => cambiarSigno(s.k, e.target.value)} placeholder={s.p} className={`h-10 px-2 text-center font-semibold transition-colors ${color}`} inputMode={s.k === "ta" ? "text" : "decimal"} />
                      {n.etiqueta && <p className={`text-[11px] font-medium ${n.nivel === "alerta" ? "text-red-700" : "text-amber-700"}`}>{n.etiqueta}</p>}
                    </div>
                  );
                })}
              </div>
              {consulta.signos?.imc && <p className="-mt-1 inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">IMC {consulta.signos.imc}</p>}

              {CAMPOS_NOTA.map((c) => (
                <div key={c.campo} className="space-y-1">
                  <Label className="text-sm font-medium">{c.titulo}</Label>
                  <Textarea value={consulta[c.campo] ?? ""} onChange={(e) => cambiar({ [c.campo]: e.target.value })} rows={c.filas} placeholder={c.ayuda} />
                </div>
              ))}
            </div>
          )}

          {pestana === "receta" && (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <Receta consulta={consulta} farmacia={farmacia} onCambiar={cambiar} />
              <div className="hidden xl:block">
                <div className="sticky top-4">
                  <VistaHoja consulta={consulta} contenido={{ tipo: "receta" }} />
                </div>
              </div>
            </div>
          )}

          {pestana === "documentos" && (
            <Documentos consulta={consulta} hoy={hoy} onGuardar={(documentos) => cambiar({ documentos })} onImprimir={(d) => imprimir({ tipo: "documento", ...d })} />
          )}

          {pestana === "calculadoras" && <Calculadoras key={consulta.documentId} consulta={consulta} hoy={hoy} />}

          {pestana === "farmacia" && (
            <Seguimiento
              key={consulta.documentId}
              consulta={consulta}
              datos={datos}
              farmacia={farmacia}
              onFarmacia={setFarmacia}
              hoy={hoy}
              antes={guardarYa}
              onActualizada={(c) => {
                setConsulta(c);
                setLista((l) => l.map((x) => (x.documentId === c.documentId ? { ...x, pedidoEstado: c.pedidoEstado } : x)));
              }}
            />
          )}
          </motion.div>
          </AnimatePresence>

          <div className="sticky bottom-0 z-10 -mx-2 mt-2 border-t bg-slate-50/95 px-2 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:bg-background/95 sm:px-3">
            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" className="h-12" onClick={() => imprimir({ tipo: "receta" })} disabled={!(consulta.receta ?? []).length && !consulta.indicaciones}>
                <Printer className="mr-1.5 h-5 w-5" /> <span className="truncate">Imprimir<span className="hidden sm:inline"> receta</span></span>
              </Button>
              <Button variant="outline" className="h-12" onClick={() => setPestana("farmacia")}>
                <Send className="mr-1.5 h-5 w-5" /> <span className="truncate">Farmacia</span>
              </Button>
              <Button className="h-12" onClick={() => setPestana("farmacia")}>
                <MessageCircle className="mr-1.5 h-5 w-5" /> <span className="truncate">Seguimiento</span>
              </Button>
            </div>
          </div>

          <Hoja consulta={consulta} contenido={hoja} />
        </section>
      )}

      <EditarMembrete
        abierto={editarMembrete}
        inicial={consulta?.membrete ?? membreteBase}
        onCerrar={() => setEditarMembrete(false)}
        onGuardar={(m) => {
          setMembreteBase(m);
          if (consulta) cambiar({ membrete: m });
          setEditarMembrete(false);
          toast.success("Tus datos quedan en esta y en tus siguientes consultas.");
        }}
      />
    </div>
    </div>
  );
}

const CAMPOS_MEMBRETE: { k: keyof Membrete; t: string }[] = [
  { k: "nombre", t: "Nombre como sale en la receta" },
  { k: "especialidad", t: "Especialidad" },
  { k: "cedula", t: "Cédula profesional" },
  { k: "cedulaEspecialidad", t: "Cédula de especialidad" },
  { k: "universidad", t: "Universidad" },
  { k: "telefono", t: "Teléfono" },
  { k: "direccion", t: "Dirección del consultorio" },
  { k: "correo", t: "Correo" },
];

function EditarMembrete({ abierto, inicial, onCerrar, onGuardar }: { abierto: boolean; inicial: Membrete; onCerrar: () => void; onGuardar: (m: Membrete) => void }) {
  const [m, setM] = useState<Membrete>(inicial);
  useEffect(() => {
    if (abierto) setM(inicial);
  }, [abierto, inicial]);
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Mis datos para la hoja</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2 sm:grid-cols-2">
          {CAMPOS_MEMBRETE.map((c) => (
            <div key={c.k} className={`space-y-1 ${c.k === "direccion" || c.k === "nombre" ? "sm:col-span-2" : ""}`}>
              <Label className="text-xs">{c.t}</Label>
              <Input value={m[c.k] ?? ""} onChange={(e) => setM({ ...m, [c.k]: e.target.value })} />
            </div>
          ))}
        </div>
        <Button onClick={() => onGuardar(m)}>Guardar</Button>
      </DialogContent>
    </Dialog>
  );
}
