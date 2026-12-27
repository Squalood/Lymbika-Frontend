"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, ChevronRight, FlaskConical, Mic, Paperclip, Pill, Plus, Send, Users } from "lucide-react";
import { useDictado } from "../components/use-dictado";
import AvatarAsistente from "../consulta/components/avatar-asistente";
import type { DiaDoctor, PorCita, ResumenConsulta } from "../consulta/tipos";
import { COLOR } from "./marca";
import EsferaLymbika, { type EstadoEsfera } from "./esfera-lymbika";
import { rutaNuevaConsulta, type PedidoConsulta } from "./nueva-consulta";
import RedLymbika from "./red-lymbika";
import CoordinarLymbika from "../consulta/components/coordinar-lymbika";
import type { HospitalRed } from "./datos-medico";
import type { DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import { PIDE_PREPARAR, CLAVE_PREPARAR } from "../paquetes/preparar";
import ResuelveLymbika, { NOMBRE_SOLICITUD, solicitudOperativa, type SolicitudOperativa, casosMencionados, esPreguntaDeCaso, Situacion, type SituacionCaso } from "./resuelve-lymbika";

/**
 * Inicio del médico (visión Lymbika OS, dic-2026): un espacio de trabajo, no un tablero.
 * Arriba la pregunta y la caja para escribir o dictar (abre la consulta y el asistente clínico
 * la ordena, o contesta aquí «¿qué pasó con…?»); luego acciones rápidas según el perfil; y solo
 * si hay datos reales: Tu día, Requieren tu atención, Lo que Lymbika resuelve por ti y Tu red. Sin métricas ni actividad simulada.
 */

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Ciudad_Juarez" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Ciudad_Juarez" });
const diaLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Ciudad_Juarez" }).format(new Date(iso));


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
  red,
  farmacia,
  especialidad,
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
  red: { especialistas: DoctorUnidad[]; hospitales: HospitalRed[] };
  farmacia: { id: string; nombre: string } | null;
  especialidad: string | null;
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
    // «Prepara cirugía de …» usa el paquete del cirujano (26-dic-2026); el texto va por sessionStorage, no en la URL.
    if (PIDE_PREPARAR.test(t)) {
      try { sessionStorage.setItem(CLAVE_PREPARAR, t); } catch {}
      setTexto("");
      return router.push("/dashboard/asistente/paquetes/preparar");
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
  const nuevo = consultas.length === 0;

  // Accesos rápidos de siempre, como texto discreto bajo la caja (la consulta y Pacientes también están en la barra).
  const rapidas: { t: string; icono: typeof Pill; ir: PedidoConsulta | string | (() => void) }[] = [
    { t: porCita ? "Nueva valoración" : "Nueva consulta", icono: Plus, ir: {} },
    { t: "Coordinar con Lymbika", icono: Send, ir: () => setCoordinar(true) },
    { t: "Solicitar estudios", icono: FlaskConical, ir: { paso: "documentos" } },
    { t: "Mis pacientes", icono: Users, ir: "/dashboard/asistente/pacientes" },
  ];

  // Tu día: citas de hoy y, para el especialista, sus próximas valoraciones.
  const hoyCitas = diaDoc?.citas ?? [];
  const proximas = porCita ? (citasPorCita?.proximas ?? []).filter((c) => diaLocal(c.inicio) !== hoy).slice(0, 3) : [];

  // Requieren tu atención: solo lo que el sistema sabe de verdad.
  const enFarmacia = consultas.filter((c) => c.pedidoEstado === "pendiente");
  const sinTerminar = consultas.filter((c) => c.estado === "borrador" && c.fecha.slice(0, 10) < hoy && (c.pacienteNombre?.trim() || c.diagnostico?.trim()));
  const decidiendo = citasPorCita?.embudo.decidiendo ?? 0;
  const atencion: { t: string; d: string; ir: string }[] = [
    ...(enFarmacia.length ? [{ t: enFarmacia.length === 1 ? `Receta de ${enFarmacia[0].pacienteNombre?.trim() || "tu paciente"} sin surtir` : `${enFarmacia.length} recetas sin surtir en farmacia`, d: "La farmacia la tiene; el paciente aún no pasa.", ir: `/dashboard/asistente/consulta?id=${enFarmacia[0].documentId}` }] : []),
    ...(sinTerminar.length ? [{ t: sinTerminar.length === 1 ? `Consulta de ${sinTerminar[0].pacienteNombre?.trim() || "un paciente"} sin terminar` : `${sinTerminar.length} consultas sin terminar`, d: "Quedaron como borrador en días anteriores.", ir: `/dashboard/asistente/consulta?id=${sinTerminar[0].documentId}` }] : []),
    ...(porCita && decidiendo ? [{ t: `${decidiendo} ${decidiendo === 1 ? "paciente decide" : "pacientes deciden"} su cirugía`, d: "El equipo tiene su cotización; ve qué sigue con cada uno.", ir: "/dashboard/asistente/pacientes" }] : []),
  ];


  // Resumen del día solo con lo que ya está en pantalla: citas de hoy, cotizaciones presentadas y pendientes.
  const cotizaciones = casos.filter((c) => c.cotizacion?.estado === "presentada").length;
  const partes = [
    hoyCitas.length ? `${hoyCitas.length} ${hoyCitas.length === 1 ? "cita" : "citas"}` : null,
    cotizaciones ? `${cotizaciones === 1 ? "una cotización presentada" : `${cotizaciones} cotizaciones presentadas`}` : null,
    atencion.length ? `${atencion.length === 1 ? "un pendiente" : `${atencion.length} pendientes`} por revisar` : null,
  ].filter(Boolean) as string[];
  const resumenDia = partes.length ? `Hoy tienes ${partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}` : partes[0]}.` : "¿En qué puedo ayudarte hoy?";
  const agenda = [...hoyCitas.map((c) => ({ c, cuando: hora(c.inicio) })), ...proximas.map((c) => ({ c, cuando: `${dia(c.inicio)} · ${hora(c.inicio)}` }))];
  const hayActividad = agenda.length > 0 || atencion.length > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-8 sm:space-y-10 sm:pt-4">
      <section aria-labelledby="saludo" className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-slate-400">
                {porCita ? `${especialidad ?? "Especialista"} · por cita` : `${especialidad ?? "Consulta"} · al momento`}
              </p>
              <h1 id="saludo" className="mt-1.5 text-[1.6rem] font-semibold leading-[1.15] tracking-tight sm:text-[2.1rem]" style={{ color: COLOR.profundo }}>
                {saludo}, {corto}
              </h1>
              <p className="mt-1.5 text-[15px] text-slate-500 sm:text-base">{resumenDia}</p>
            </div>
            {/* Celular: la esfera acompaña al saludo, chica. */}
            <EsferaLymbika estado={estadoEsfera} tam={92} className="shrink-0 lg:hidden" />
          </div>

          <div className="mt-6 rounded-[1.6rem] bg-white p-2 shadow-[0_1px_0_rgba(16,36,67,0.04),0_22px_48px_-26px_rgba(36,89,232,0.45)] ring-1 ring-slate-200/70 transition focus-within:ring-[#2459E8]/40 focus-within:shadow-[0_1px_0_rgba(16,36,67,0.04),0_24px_56px_-24px_rgba(36,89,232,0.6)]">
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
                placeholder="¿Qué necesitas resolver?"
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

          <div className="-mx-3 mt-4 flex gap-x-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-y-2 sm:overflow-visible sm:px-2">
            {rapidas.map((a) => (
              <button key={a.t} type="button" onClick={() => (typeof a.ir === "function" ? a.ir() : ir(a.ir))} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[13px] font-medium text-slate-500 transition hover:text-[#2459E8]">
                <a.icono className="h-3.5 w-3.5" /> {a.t}
              </button>
            ))}
          </div>
        </div>

        {/* Escritorio: la esfera a la derecha, protagonista y tranquila. */}
        <div className="hidden justify-center lg:flex">
          <EsferaLymbika estado={estadoEsfera} tam={300} />
        </div>
      </section>

      <RedLymbika especialistas={red.especialistas} hospitales={red.hospitales} farmacia={farmacia} porCita={porCita} onIr={(p) => ir(p)} />

      {nuevo && !hayActividad && (
        <p className="px-1 text-sm text-slate-500">
          Para empezar, escribe o dicta arriba tu primera consulta, o revisa tus datos de receta en <Link href="/dashboard/asistente/mis-datos" className="font-medium text-[#2459E8]">Mis datos</Link>.
        </p>
      )}

      {hayActividad && (
        <section aria-labelledby="actividad">
          <div className="mb-3 flex items-baseline justify-between px-1">
            <h2 id="actividad" className="text-[13px] font-semibold text-slate-500">Para hoy</h2>
            {agenda.length > 0 && <Link href="/dashboard/asistente/agenda" className="text-[13px] font-medium text-[#2459E8]">Ver agenda</Link>}
          </div>
          <ul className="overflow-hidden rounded-[1.4rem] bg-white shadow-[0_18px_40px_-30px_rgba(16,36,67,0.35)] ring-1 ring-slate-200/70">
            {agenda.map(({ c, cuando }, i) => (
              <li key={c.caso} className={`group relative flex items-center gap-4 px-4 py-3.5 sm:px-5 ${i ? "border-t border-slate-100" : ""}`}>
                {i === 0 && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-gradient-to-b from-[#2459E8] to-[#00B7AD]" />}
                <span className="w-24 shrink-0 text-sm font-semibold tabular-nums text-[#102443] first-letter:uppercase sm:w-32">{cuando}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] text-[#102443]">{c.paciente ?? c.folio ?? "Paciente"}</span>
                  <span className="block text-xs text-slate-400">{i === 0 ? "Próxima consulta" : "Consulta"}{c.confirmada ? " · confirmó" : ""}</span>
                </span>
                <button type="button" onClick={() => ir({ paciente: { nombre: c.paciente, telefono: c.telefono, caso: c.caso } })} className={`h-9 shrink-0 rounded-xl px-4 text-[13px] font-semibold transition ${i === 0 ? "text-white shadow-[0_8px_18px_-10px_rgba(36,89,232,0.9)] hover:brightness-110" : "text-[#2459E8] hover:bg-[#2459E8]/[0.08]"}`} style={i === 0 ? { background: COLOR.azul } : undefined}>
                  Empezar
                </button>
              </li>
            ))}
            {atencion.map((a, i) => (
              <li key={a.t} className={agenda.length || i ? "border-t border-slate-100" : ""}>
                <Link href={a.ir} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-slate-50/80 sm:px-5">
                  <span className="flex w-24 shrink-0 items-center gap-2 text-xs font-medium text-amber-700 sm:w-32">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden /> Pendiente
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] text-[#102443]">{a.t}</span>
                    <span className="block text-xs text-slate-400">{a.d}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ResuelveLymbika casos={casos} error={errorCasos} />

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
