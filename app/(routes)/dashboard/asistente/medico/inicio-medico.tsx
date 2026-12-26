"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronRight, CircleHelp, FlaskConical, Mic, Network, Paperclip, Scissors, Send, Stethoscope, Users } from "lucide-react";
import { useDictado } from "../components/use-dictado";
import AvatarAsistente from "../consulta/components/avatar-asistente";
import type { DiaDoctor, PorCita, ResumenConsulta } from "../consulta/tipos";
import { COLOR } from "./marca";
import EsferaLymbika, { type EstadoEsfera } from "./esfera-lymbika";
import { rutaNuevaConsulta, type PedidoConsulta } from "./nueva-consulta";
import ElegirPaciente, { type Elegido } from "./elegir-paciente";
import PrimeraVez, { type PasosPrimeraVez } from "./primera-vez";
import { loQueSigue } from "./lo-que-sigue";
import ListaQueSigue from "./lista-que-sigue";
import CoordinarLymbika from "../consulta/components/coordinar-lymbika";
import { NOMBRE_SOLICITUD, solicitudOperativa, type SolicitudOperativa, casosMencionados, esPreguntaDeCaso, Situacion, type SituacionCaso } from "./resuelve-lymbika";

/**
 * Inicio del médico (26-dic-2026, Dr. Parra: «que el doctor entienda en 5 segundos qué hacer»).
 * Tres acciones grandes (atender, cirugía, pedir a Lymbika) y «Lo que sigue» (máximo 3 y «Ver
 * todo»). La caja de escribir o dictar sigue igual pero abajo, como opción secundaria. La red
 * vive en `/dashboard/asistente/red` y «Lo que Lymbika resuelve por ti» en «Ver todo»
 * (`/dashboard/asistente/pendientes`). La primera vez: `primera-vez.tsx`.
 */
export default function InicioMedico({
  saludo,
  nombre,
  porCita,
  hoy,
  consultas,
  dia: diaDoc,
  citasPorCita,
  casos,
  errorCasos,
  especialidad,
  pasos,
  primeraVezSaltada,
  comoFunciona,
}: {
  saludo: string;
  nombre: string;
  porCita: boolean;
  hoy: string;
  consultas: ResumenConsulta[];
  dia: DiaDoctor | null;
  citasPorCita: PorCita | null;
  casos: SituacionCaso[];
  errorCasos: string | null;
  especialidad: string | null;
  pasos: PasosPrimeraVez;
  /** «Saltar» guardado en su cuenta. */
  primeraVezSaltada: boolean;
  /** Llega con `?como=1` (enlace «¿Cómo funciona?» de la barra). */
  comoFunciona: boolean;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const caja = useRef<HTMLTextAreaElement | null>(null);
  const dictado = useDictado((t) => setTexto((v) => (v ? `${v} ${t}` : t)));
  // Estado visual de la esfera, solo con lo que esta pantalla ya sabe (no toca la IA ni el micrófono).
  const [procesando, setProcesando] = useState(false);
  // Paciente nuevo al equipo sin abrir consulta (25-dic-2026): el mismo cuadro de la consulta.
  const [coordinar, setCoordinar] = useState(false);
  const [terminado, setTerminado] = useState(false);
  const [elegir, setElegir] = useState<"cirugia" | "pedir" | null>(null);
  const [verComo, setVerComo] = useState(comoFunciona);
  const ir = (destino: PedidoConsulta | string) => {
    if (typeof destino !== "string" && destino.texto) setProcesando(true);
    router.push(typeof destino === "string" ? destino : rutaNuevaConsulta(destino));
  };
  // «¿Qué pasó con la cotización de Juan?»: se contesta aquí con lo que hay en sus casos, sin
  // abrir una consulta. Lo demás abre la consulta y lo ordena el asistente clínico.
  const [respuesta, setRespuesta] = useState<{ pregunta: string; casos: SituacionCaso[]; solicitud?: SolicitudOperativa } | null>(null);
  useEffect(() => {
    if (!respuesta) return;
    setTerminado(false);
    const h = setTimeout(() => setTerminado(true), 1400);
    return () => clearTimeout(h);
  }, [respuesta]);
  const estadoEsfera: EstadoEsfera = dictado.escuchando
    ? "escuchando"
    : procesando
      ? "procesando"
      : respuesta
        ? terminado
          ? "listo"
          : "respondiendo"
        : "reposo";
  // La caja crece con el texto (hasta ~6 líneas) sin dejar de verse compacta en reposo.
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [texto, dictado.provisional]);

  const enviar = () => {
    const t = texto.trim();
    if (!t) return caja.current?.focus();
    if (esPreguntaDeCaso(t)) {
      setRespuesta({ pregunta: t, casos: casosMencionados(t, casos) });
      setTexto("");
      return;
    }
    // Un encargo para el equipo no es nota clínica: no abre consulta con ese texto (23-dic-2026).
    const solicitud = solicitudOperativa(t);
    if (solicitud) {
      setRespuesta({ pregunta: t, casos: casosMencionados(t, casos), solicitud });
      setTexto("");
      return;
    }
    ir({ texto: t });
  };

  const corto = nombre.split(/\s+/).slice(0, 2).join(" ");

  // «Tengo una cirugía»: a sus documentos (la cirugía abierta) y a coordinar.
  // «Pedir algo a Lymbika»: al caso con «Coordinar» abierto; paciente nuevo, el mismo cuadro aquí.
  const alElegir = (e: Elegido) => {
    const modo = elegir;
    setElegir(null);
    if (modo === "cirugia") {
      if (e.tipo === "consulta" || (e.tipo === "caso" && e.consulta)) return ir(`/dashboard/asistente/consulta?id=${e.tipo === "consulta" ? e.consulta : e.consulta}&cirugia=1`);
      return ir({ paso: "documentos", cirugia: true, ...(e.tipo === "caso" ? { paciente: { nombre: e.nombre, caso: e.caso } } : {}) });
    }
    if (e.tipo === "caso") return ir(`/dashboard/asistente/pacientes?caso=${e.caso}&coordinar=1`);
    if (e.tipo === "consulta") return ir(`/dashboard/asistente/consulta?id=${e.consulta}&coordinar=1`);
    setCoordinar(true);
  };

  const sigue = loQueSigue({ hoy, porCita, consultas, dia: diaDoc, citasPorCita });
  const hoyCitas = diaDoc?.citas.length ?? 0;
  const pendientes = sigue.filter((x) => x.tipo === "pendiente").length;
  const partes = [
    hoyCitas ? `${hoyCitas} ${hoyCitas === 1 ? "cita" : "citas"}` : null,
    pendientes ? `${pendientes === 1 ? "un pendiente" : `${pendientes} pendientes`}` : null,
  ].filter(Boolean) as string[];
  const resumenDia = partes.length ? `Hoy tienes ${partes.join(" y ")}.` : "¿Qué hacemos hoy?";

  const acciones = [
    { t: "Atender a un paciente", d: "Abre la consulta: nota, receta y documentos.", icono: Stethoscope, alHacer: () => ir({}), principal: true },
    { t: "Tengo una cirugía", d: "Elige o agrega al paciente: sus documentos y coordinar.", icono: Scissors, alHacer: () => setElegir("cirugia"), principal: false },
    { t: "Pedir algo a Lymbika", d: "Cotización, hospital, estudios, equipo o seguimiento.", icono: Send, alHacer: () => setElegir("pedir"), principal: false },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-7 sm:space-y-9 sm:pt-4">
      <section aria-labelledby="saludo" className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-slate-400">
            {porCita ? `${especialidad ?? "Especialista"} · por cita` : `${especialidad ?? "Consulta"} · al momento`}
          </p>
          <h1 id="saludo" className="mt-1.5 text-[1.6rem] font-semibold leading-[1.15] tracking-tight sm:text-[2.1rem]" style={{ color: COLOR.profundo }}>
            {saludo}, {corto}
          </h1>
          <p className="mt-1 text-[15px] text-slate-500 sm:text-base">{resumenDia}</p>
        </div>
        <EsferaLymbika estado={estadoEsfera} tam={76} className="shrink-0" />
      </section>

      <PrimeraVez
        pasos={pasos}
        saltada={primeraVezSaltada}
        nuevo={consultas.length === 0}
        abrir={verComo}
        onCerrar={() => {
          setVerComo(false);
          if (comoFunciona) router.replace("/dashboard/asistente/inicio");
        }}
      />

      <section aria-label="¿Qué quieres hacer?" className="grid gap-3 sm:grid-cols-3">
        {acciones.map((a) => (
          <button
            key={a.t}
            type="button"
            onClick={a.alHacer}
            className={`group flex min-h-[88px] items-center gap-4 rounded-[1.4rem] p-4 text-left transition sm:min-h-[168px] sm:flex-col sm:items-start sm:justify-between sm:p-5 ${a.principal ? "text-white shadow-[0_18px_36px_-18px_rgba(36,89,232,0.85)] hover:brightness-110" : "bg-white text-[#102443] shadow-[0_18px_40px_-32px_rgba(16,36,67,0.45)] ring-1 ring-slate-200/80 hover:ring-[#2459E8]/40"}`}
            style={a.principal ? { background: `linear-gradient(135deg, ${COLOR.azul}, #1E4FD0)` } : undefined}
          >
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${a.principal ? "bg-white/15" : "bg-[#2459E8]/[0.08] text-[#2459E8]"}`}>
              <a.icono className="h-6 w-6" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 sm:flex-none">
              <span className="block text-[17px] font-semibold leading-tight sm:text-lg">{a.t}</span>
              <span className={`mt-1 block text-[13px] leading-snug ${a.principal ? "text-white/80" : "text-slate-500"}`}>{a.d}</span>
            </span>
            <ChevronRight className={`h-5 w-5 shrink-0 sm:hidden ${a.principal ? "text-white/70" : "text-slate-300"}`} aria-hidden />
          </button>
        ))}
      </section>

      <section aria-labelledby="sigue">
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h2 id="sigue" className="text-[15px] font-semibold text-[#102443]">Lo que sigue</h2>
          <Link href="/dashboard/asistente/pendientes" className="text-[14px] font-semibold text-[#2459E8]">Ver todo</Link>
        </div>
        <ListaQueSigue hoy={hoy} porCita={porCita} consultas={consultas} dia={diaDoc} citasPorCita={citasPorCita} max={3} />
      </section>

      <section aria-labelledby="escribir" className="space-y-2">
        <h2 id="escribir" className="px-1 text-[13px] font-semibold text-slate-500">¿Prefieres escribir o dictar?</h2>
          <div className="rounded-[1.4rem] bg-white p-1.5 ring-1 ring-slate-200/80 transition focus-within:ring-[#2459E8]/40">
            <div className="flex items-end gap-1">
              <button type="button" onClick={() => ir({ texto: texto.trim() || undefined })} aria-label="Adjuntar fotos o PDF del paciente" title="Fotos o PDF del paciente: se adjuntan dentro de la consulta" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[#102443]">
                <Paperclip className="h-[18px] w-[18px]" />
              </button>
              <textarea
                ref={caja}
                value={dictado.provisional ? `${texto}${texto ? " " : ""}${dictado.provisional}` : texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    enviar();
                  }
                }}
                rows={1}
                placeholder="Escribe o dicta"
                aria-label="Escribe o dicta lo que necesitas"
                className="max-h-[168px] min-h-[44px] w-full resize-none bg-transparent py-[11px] text-[16px] leading-[22px] text-[#102443] outline-none placeholder:text-slate-400"
              />
              {dictado.disponible && (
                <button
                  type="button"
                  onClick={dictado.alternar}
                  aria-pressed={dictado.escuchando}
                  aria-label={dictado.escuchando ? "Dejar de dictar" : "Dictar"}
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${dictado.escuchando ? "bg-[#00B7AD]/[0.12] text-[#007f78]" : "text-slate-400 hover:bg-slate-100 hover:text-[#102443]"}`}
                >
                  {dictado.escuchando && <span aria-hidden className="absolute inset-1 animate-ping rounded-full bg-[#00B7AD]/20 motion-reduce:hidden" />}
                  <Mic className="relative h-[18px] w-[18px]" />
                </button>
              )}
              <button
                type="button"
                onClick={enviar}
                disabled={!texto.trim()}
                aria-label="Enviar"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-[0_8px_18px_-8px_rgba(36,89,232,0.9)] transition hover:brightness-110 disabled:opacity-30 disabled:shadow-none"
                style={{ background: `linear-gradient(135deg, ${COLOR.azul}, #1E4FD0)` }}
              >
                <ArrowUp className="h-5 w-5" />
              </button>
            </div>
          </div>
          {dictado.escuchando && <p className="mt-2 px-2 text-[13px] font-medium text-[#007f78]">Escuchando… habla con naturalidad.</p>}
          {dictado.error && <p className="mt-2 px-2 text-sm text-red-600">{dictado.error}</p>}
          {!dictado.escuchando && !dictado.error && (
            <p className="mt-2 px-2 text-[13px] text-slate-400">Escribe o dicta la consulta<span className="hidden sm:inline">; para saber de un paciente, pregunta «¿qué pasó con…?»</span>.</p>
          )}

          {respuesta && (
            <div className="mt-3 overflow-hidden rounded-2xl bg-white ring-1 ring-[#2459E8]/15" role="status">
              <div className="flex items-start gap-3 px-4 pt-3">
                <AvatarAsistente tam={26} />
                <p className="min-w-0 flex-1 text-sm text-[#102443]">
                  <span className="block text-xs text-slate-400">«{respuesta.pregunta}»</span>
                  {respuesta.solicitud
                    ? respuesta.casos.length
                      ? `Lo paso al equipo como ${NOMBRE_SOLICITUD[respuesta.solicitud]}, sin abrir consulta. Elige el caso:`
                      : `Lo tomo como ${NOMBRE_SOLICITUD[respuesta.solicitud]} para el equipo. Si el paciente ya tiene caso, escribe su nombre; si es nuevo, pásalo al equipo con su nombre, WhatsApp y consentimiento.`
                    : errorCasos
                    ? `No pude leer tus casos ahora (${errorCasos}).`
                    : respuesta.casos.length
                      ? "Esto es lo que hay en tu caso, tal como lo tiene el equipo:"
                      : casos.length
                        ? "No encontré ese paciente entre tus casos. Abajo están todos los que el equipo lleva por ti."
                        : "Aún no tienes casos con el equipo. Con «Coordinar con Lymbika» les pasas lo que necesites, aunque el paciente sea nuevo."}
                </p>
                <button type="button" onClick={() => setRespuesta(null)} className="text-xs font-semibold text-slate-400 hover:text-[#102443]">Cerrar</button>
              </div>
              {respuesta.solicitud ? (
                <div className="mt-2 border-t border-slate-100">
                  {respuesta.casos.slice(0, 3).map((s) => (
                    <Link key={s.caso} href={`/dashboard/asistente/pacientes?caso=${s.caso}&coordinar=1`} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50 sm:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] text-[#102443]">{s.paciente}</span>
                        <span className="block text-xs text-slate-400">{s.etapa}{s.folio ? ` · ${s.folio}` : ""}</span>
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold text-[#2459E8]">Pedir al equipo</span>
                    </Link>
                  ))}
                  {!respuesta.casos.length && (
                    <div className="flex flex-wrap gap-2 px-4 py-3 sm:px-5">
                      <button type="button" onClick={() => setCoordinar(true)} className="h-9 rounded-xl px-4 text-[13px] font-semibold text-white" style={{ background: COLOR.azul }}>
                        Paciente nuevo: coordinar con Lymbika
                      </button>
                      <Link href="/dashboard/asistente/pacientes" className="inline-flex h-9 items-center rounded-xl px-3 text-[13px] font-semibold text-[#2459E8] hover:bg-[#2459E8]/[0.08]">
                        Ver mis pacientes
                      </Link>
                    </div>
                  )}
                </div>
              ) : respuesta.casos.length > 0 && (
                <ul className="mt-1 divide-y divide-slate-100">
                  {respuesta.casos.slice(0, 3).map((s) => (
                    <li key={s.caso}><Situacion s={s} abierta /></li>
                  ))}
                </ul>
              )}
              {!respuesta.casos.length && !respuesta.solicitud && <div className="h-3" />}
            </div>
          )}


        <div className="flex flex-wrap gap-x-5 gap-y-2 px-2 pt-1">
          <Link href="/dashboard/asistente/red" className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-[#2459E8]">
            <Network className="h-3.5 w-3.5" aria-hidden /> Tu red: especialistas, hospitales, estudios y farmacia
          </Link>
          <button type="button" onClick={() => ir({ paso: "documentos" })} className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-[#2459E8]">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden /> Solicitar estudios
          </button>
          <Link href="/dashboard/asistente/pacientes" className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-[#2459E8]">
            <Users className="h-3.5 w-3.5" aria-hidden /> Mis pacientes
          </Link>
          <button type="button" onClick={() => setVerComo(true)} className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-[#2459E8]">
            <CircleHelp className="h-3.5 w-3.5" aria-hidden /> ¿Cómo funciona?
          </button>
        </div>
      </section>

      <ElegirPaciente
        abierto={elegir !== null}
        titulo={elegir === "cirugia" ? "¿De quién es la cirugía?" : "¿Para qué paciente?"}
        descripcion={elegir === "cirugia" ? "Te llevo a sus documentos de antes y después de operar, y a coordinar con el equipo." : "Pídele al equipo cotización, hospital, estudios, equipo o seguimiento."}
        casos={casos}
        consultas={consultas}
        onElegir={alElegir}
        onCerrar={() => setElegir(null)}
      />

      <CoordinarLymbika
        abierto={coordinar}
        consulta={null}
        especialidad={especialidad}
        onCerrar={() => {
          setCoordinar(false);
          router.refresh();
        }}
      />
    </div>
  );
}
