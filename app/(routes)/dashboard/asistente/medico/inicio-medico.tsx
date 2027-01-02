"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, use, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, CalendarClock, ChevronRight, Mic, Paperclip, Scissors } from "lucide-react";
import { useDictado } from "../components/use-dictado";
import AvatarAsistente from "../consulta/components/avatar-asistente";
import type { CifrasMes, DiaDoctor, PorCita, ResumenConsulta } from "../consulta/tipos";
import { COLOR } from "./marca";
import EsferaLymbika, { type EstadoEsfera } from "./esfera-lymbika";
import { rutaNuevaConsulta, type PedidoConsulta } from "./nueva-consulta";
import RedLymbika, { type Seccion } from "./red-lymbika";
import CoordinarLymbika from "../consulta/components/coordinar-lymbika";
import type { HospitalRed } from "./datos-medico";
import type { DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import { PIDE_PREPARAR, CLAVE_PREPARAR } from "../paquetes/preparar";
import ResolverAtrasados from "./resolver-atrasados";
import ResuelveLymbika, { NOMBRE_SOLICITUD, solicitudOperativa, type SolicitudOperativa, casosMencionados, esPreguntaDeCaso, Situacion, type SituacionCaso } from "./resuelve-lymbika";
import type { PerfilMedico } from "./perfil-medico";
import { queSigue, rutaCirugia, type CirugiaMedico } from "./cirugias-medico";
import PanelCirujano from "./panel-cirujano";
import { recomendaciones } from "./asistente-proactivo";
import PrimeraVez, { type PasosPrimeraVez } from "./primera-vez";
import AvisosProactivos from "./avisos-proactivos";
import { CLAVE_CLINICO, type AvisosMedico } from "./avisos-tipos";

/** Lado, nivel o alergias en lo que escribió: datos para preparar la cirugía. */
const DATO_CLINICO = /\b([ctls]\s?\d{1,2}\s*[-/]?\s*[ctls]?\s?\d{1,2})\b|\b(izquierd|derech|bilateral|al[eé]rgi)/i;

/**
 * Inicio del médico: su carátula (27-dic-2026, rediseño integral). Arriba él (foto, nombre,
 * especialidad) y lo próximo de su día; la caja para escribir o dictar (abre la consulta, contesta
 * «¿qué pasó con…?», «prepara la cirugía de…» o encarga al equipo); dos a cuatro acciones según
 * su perfil; su asistente con lo que tiene que decidir y lo que conviene que sepa (reglas fijas,
 * cada cosa lleva a su pantalla); sus cirugías con Lymbika coordinando detrás; lo que el equipo
 * está resolviendo; y su red. Sin métricas ni actividad inventadas: lo que no tiene datos no sale.
 */

const ZONA = "America/Ciudad_Juarez";
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
const diaLargo = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short", timeZone: ZONA });
const diaLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(iso));
const manana = (hoy: string) => new Date(Date.parse(`${hoy}T12:00:00Z`) + 864e5).toISOString().slice(0, 10);

type Accion = { t: string; ir: PedidoConsulta | string | (() => void) };
type Proximo = { cuando: string; quien: string; que: string; hoy: boolean; accion: { t: string; ir: PedidoConsulta | string } };

export default function InicioMedico({
  saludo,
  nombre,
  foto,
  perfil,
  errorPerfil = null,
  porCita,
  hoy,
  consultas,
  dia: diaDoc,
  citasPorCita,
  casos,
  errorCasos,
  cirugias,
  resto,
  red,
  farmacia,
  especialidad,
  comoFunciona = false,
  avisos = null,
  caratula = null,
}: {
  saludo: string;
  nombre: string;
  foto: string | null;
  perfil: PerfilMedico;
  /** No se pudo leer su perfil de Strapi: se avisa y se ofrece reintentar (nunca el de general en silencio). */
  errorPerfil?: string | null;
  porCita: boolean;
  hoy: string;
  consultas: ResumenConsulta[];
  dia: DiaDoctor | null;
  citasPorCita: PorCita | null;
  casos: SituacionCaso[];
  errorCasos: string | null;
  cirugias: CirugiaMedico[];
  /** Lo de abajo (su mes, la primera vez): llega después, sin detener lo de arriba. */
  resto: Promise<RestoInicio>;
  red: { especialistas: DoctorUnidad[]; hospitales: HospitalRed[] };
  farmacia: { id: string; nombre: string } | null;
  especialidad: string | null;
  /** Agente proactivo (fase 1): con el interruptor del médico encendido, sustituye a las recomendaciones fijas. */
  avisos?: AvisosMedico | null;
  /** Llegó desde «¿Cómo funciona?»: la primera vez se abre aunque ya la haya hecho o saltado. */
  comoFunciona?: boolean;
  /** Médico general (30-dic-2026): dónde está, iniciar, procedimientos y hoy, antes que todo lo demás. */
  caratula?: React.ReactNode;
}) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const caja = useRef<HTMLTextAreaElement | null>(null);
  const dictado = useDictado((t) => setTexto((v) => (v ? `${v} ${t}` : t)));
  const [procesando, setProcesando] = useState(false);
  const [coordinar, setCoordinar] = useState(false);
  const [terminado, setTerminado] = useState(false);
  const [abrirRed, setAbrirRed] = useState<{ seccion: Seccion; vez: number } | null>(null);
  const [verTodo, setVerTodo] = useState(false);
  const [comoAbierta, setComoAbierta] = useState(comoFunciona);
  useEffect(() => {
    if (comoFunciona) window.history.replaceState(null, "", "/dashboard/asistente/inicio");
  }, [comoFunciona]);
  const abrirSeccion = (seccion: Seccion) => () => setAbrirRed((a) => ({ seccion, vez: (a?.vez ?? 0) + 1 }));
  const ir = (destino: PedidoConsulta | string) => {
    if (typeof destino !== "string" && destino.texto) setProcesando(true);
    router.push(typeof destino === "string" ? destino : rutaNuevaConsulta(destino));
  };
  const [respuesta, setRespuesta] = useState<{ pregunta: string; casos: SituacionCaso[]; solicitud?: SolicitudOperativa } | null>(null);
  useEffect(() => {
    if (!respuesta) return;
    setTerminado(false);
    const h = setTimeout(() => setTerminado(true), 1400);
    return () => clearTimeout(h);
  }, [respuesta]);
  const estadoEsfera: EstadoEsfera = dictado.escuchando ? "escuchando" : procesando ? "procesando" : respuesta ? (terminado ? "listo" : "respondiendo") : "reposo";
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
    // Agente proactivo: si nombra a un paciente con cirugía y trae datos clínicos (lado, nivel,
    // alergias, «prepara…»), va directo a su caso y ahí se acomoda para confirmar.
    if (avisos?.activo && (PIDE_PREPARAR.test(t) || DATO_CLINICO.test(t))) {
      const nombrados = cirugias.filter((c) => casosMencionados(t, [{ caso: c.caso, folio: c.folio, paciente: c.paciente } as SituacionCaso]).length > 0);
      if (nombrados.length === 1) {
        try {
          sessionStorage.setItem(CLAVE_CLINICO + nombrados[0].caso, t);
        } catch {}
        setTexto("");
        return router.push(rutaCirugia(nombrados[0].caso));
      }
    }
    // «Prepara la cirugía de …»: el paquete del cirujano; el texto va por sessionStorage, no en la URL.
    if (PIDE_PREPARAR.test(t)) {
      try {
        sessionStorage.setItem(CLAVE_PREPARAR, t);
      } catch {}
      setTexto("");
      return router.push("/dashboard/asistente/paquetes/preparar");
    }
    const solicitud = solicitudOperativa(t);
    if (solicitud) {
      setRespuesta({ pregunta: t, casos: casosMencionados(t, casos), solicitud });
      setTexto("");
      return;
    }
    ir({ texto: t });
  };

  const corto = nombre.split(/\s+/).slice(0, 2).join(" ");
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  // Acciones principales según el perfil (pedido del 27-dic-2026). La primera es la principal.
  const acciones: Accion[] =
    perfil === "cirujano"
      ? [
          { t: "Nueva consulta", ir: {} },
          { t: "Preparar cirugía", ir: "/dashboard/asistente/paquetes/preparar" },
        ]
      : perfil === "especialista"
        ? [
            { t: "Nueva consulta", ir: {} },
            { t: "Valoraciones", ir: "/dashboard/asistente/agenda" },
            { t: "Seguimiento", ir: "/dashboard/asistente/pacientes#seguimiento" },
          ]
        : [
            { t: "Referir", ir: abrirSeccion("especialistas") },
            { t: "Estudios", ir: abrirSeccion("estudios") },
            { t: "Seguimiento", ir: "/dashboard/asistente/pacientes#seguimiento" },
            { t: "Farmacia", ir: abrirSeccion("farmacia") },
          ];

  // Lo próximo: la cita de hoy que sigue, o la próxima valoración, o la próxima cirugía.
  const proximo = useMemo<Proximo | null>(() => {
    const ahora = Date.now();
    const citas = [...(diaDoc?.citas ?? []), ...(citasPorCita?.proximas ?? [])]
      .filter((c, i, xs) => xs.findIndex((x) => x.caso === c.caso && x.inicio === c.inicio) === i)
      .filter((c) => Date.parse(c.inicio) > ahora - 30 * 60e3)
      .sort((a, b) => a.inicio.localeCompare(b.inicio));
    const qx = cirugias.filter((c) => c.fecha && c.fecha >= hoy && c.momento !== "posoperatorio").sort((a, b) => a.fecha!.localeCompare(b.fecha!));
    const cita = citas[0];
    const cirugia = qx[0];
    if (cita && (!cirugia || diaLocal(cita.inicio) <= cirugia.fecha!)) {
      const d = diaLocal(cita.inicio);
      const esHoy = d === hoy;
      return {
        cuando: `${esHoy ? "Hoy" : d === manana(hoy) ? "Mañana" : diaLargo(cita.inicio)} · ${hora(cita.inicio)}`,
        quien: cita.paciente ?? cita.folio ?? "Paciente",
        que: `${porCita ? "Valoración" : "Consulta"}${cita.confirmada ? " · confirmó" : ""}`,
        hoy: esHoy,
        accion: esHoy ? { t: "Empezar", ir: { paciente: { nombre: cita.paciente, telefono: cita.telefono, caso: cita.caso } } } : { t: "Agenda", ir: "/dashboard/asistente/agenda" },
      };
    }
    if (cirugia)
      return {
        cuando: cirugia.fecha === hoy ? "Hoy" : diaLargo(`${cirugia.fecha}T12:00:00Z`),
        quien: cirugia.paciente,
        que: ["Cirugía", cirugia.hospital].filter(Boolean).join(" · "),
        hoy: cirugia.fecha === hoy,
        accion: { t: "Abrir", ir: rutaCirugia(cirugia.caso) },
      };
    return null;
  }, [diaDoc, citasPorCita, cirugias, hoy, porCita]);

  const sugerencias = useMemo(() => recomendaciones({ hoy, consultas, porCita: citasPorCita, esPorCita: porCita, casos, cirugias }), [hoy, consultas, citasPorCita, porCita, casos, cirugias]);
  const visibles = verTodo ? sugerencias : sugerencias.slice(0, 4);
  const resolviendo = casos.filter((c) => c.encargos.some((e) => e.estado !== "listo") && !c.atrasado && !(c.atendidoEn && !c.atencion && !c.cirugia));
  const decisiones = sugerencias.filter((s) => s.tipo === "decision").length;

  const bloqueRed = (
    <RedLymbika
      especialistas={red.especialistas}
      hospitales={red.hospitales}
      farmacia={farmacia}
      porCita={porCita}
      onIr={(p) => ir(p)}
      abrir={abrirRed}
      titulo={perfil === "general" ? "Tu red: especialistas, estudios, farmacia y hospitales" : "Tu red Lymbika"}
    />
  );

  return (
    <div className="mx-auto max-w-3xl space-y-7 sm:space-y-9 sm:pt-2">
      {caratula}
      {/* Carátula: él, su especialidad y lo próximo. */}
      <header className={caratula && !proximo ? "hidden" : "space-y-4"}>
        {!caratula && <div className="flex items-center gap-4">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto del perfil público
            <img src={foto} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover ring-4 ring-white sm:h-16 sm:w-16" />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-semibold text-white ring-4 ring-white sm:h-16 sm:w-16" style={{ background: `linear-gradient(135deg, ${COLOR.profundo}, ${COLOR.azul})` }}>
              {iniciales}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[1.45rem] font-semibold leading-tight tracking-tight sm:text-[1.9rem]" style={{ color: COLOR.profundo }}>
              {saludo}, {corto}
            </h1>
            <p className="truncate text-[14px] text-slate-500">{especialidad ?? (perfil === "general" ? "Medicina general" : "Médico de la red Lymbika")}</p>
          </div>
        </div>}

        {proximo && perfil !== "cirujano" && (
          <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200/70">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9F0FF] text-[#2459E8]">
              {proximo.que.startsWith("Cirugía") ? <Scissors className="h-[18px] w-[18px]" /> : <CalendarClock className="h-[18px] w-[18px]" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-medium text-slate-500 first-letter:uppercase">{proximo.cuando}</span>
              <span className="block truncate text-[15px] font-semibold text-[#102443]">{proximo.quien}</span>
              <span className="block truncate text-[12px] text-slate-500">{proximo.que}</span>
            </span>
            <button
              type="button"
              onClick={() => ir(proximo.accion.ir)}
              className={`h-10 shrink-0 rounded-xl px-4 text-[13px] font-semibold transition ${proximo.hoy ? "text-white hover:brightness-110" : "text-[#2459E8] hover:bg-[#2459E8]/[0.08]"}`}
              style={proximo.hoy ? { background: COLOR.azul } : undefined}
            >
              {proximo.accion.t}
            </button>
          </div>
        )}
      </header>

      {errorPerfil && (
        <div role="alert" className="flex items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900 ring-1 ring-amber-200">
          <span className="min-w-0 flex-1">
            No pude leer tu perfil{perfil === "cirujano" ? "" : " de cirujano"}. {perfil === "general" ? "Mientras, ves la vista general." : ""}
          </span>
          <button type="button" onClick={() => router.refresh()} className="h-11 shrink-0 rounded-xl bg-white px-4 text-[14px] font-semibold text-[#102443] ring-1 ring-amber-300">
            Reintentar
          </button>
        </div>
      )}

      {perfil === "cirujano" && <PanelCirujano cirugias={cirugias} hoy={hoy} avisos={avisos?.activo ? avisos.avisos.length : 0} />}

      {/* La caja: escribir o dictar; usa lo que ya hace el consultorio y la coordinación. */}
      <section aria-label="Escribe o dicta" className="space-y-3">
        <div className="rounded-[1.6rem] bg-white p-2 shadow-[0_1px_0_rgba(16,36,67,0.04),0_22px_48px_-26px_rgba(36,89,232,0.45)] ring-1 ring-slate-200/70 transition focus-within:ring-[#2459E8]/40">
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
              placeholder={perfil === "cirujano" ? "Dicta o «prepara la cirugía de…»" : "Escribe o dicta"}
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
        {dictado.escuchando && <p className="px-2 text-[13px] font-medium text-[#007f78]">Escuchando…</p>}
        {dictado.error && <p className="px-2 text-sm text-red-600">{dictado.error}</p>}

        {respuesta && (
          <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[#2459E8]/15" role="status">
            <div className="flex items-start gap-3 px-4 pt-3">
              <AvatarAsistente tam={26} />
              <p className="min-w-0 flex-1 text-sm text-[#102443]">
                <span className="block text-xs text-slate-400">«{respuesta.pregunta}»</span>
                {respuesta.solicitud
                  ? respuesta.casos.length
                    ? `Lo paso al equipo como ${NOMBRE_SOLICITUD[respuesta.solicitud]}, sin abrir consulta. Elige el caso:`
                    : `Lo tomo como ${NOMBRE_SOLICITUD[respuesta.solicitud]} para el equipo. Si es un paciente nuevo, pásalo con su nombre, WhatsApp y consentimiento.`
                  : errorCasos
                    ? `No pude leer tus casos ahora (${errorCasos}).`
                    : respuesta.casos.length
                      ? "Esto es lo que hay en tu caso, tal como lo tiene el equipo:"
                      : casos.length
                        ? "No encontré ese paciente entre tus casos."
                        : "Aún no tienes casos con el equipo."}
              </p>
              <button type="button" onClick={() => setRespuesta(null)} className="text-xs font-semibold text-slate-400 hover:text-[#102443]">
                Cerrar
              </button>
            </div>
            {respuesta.solicitud ? (
              <div className="mt-2 border-t border-slate-100">
                {respuesta.casos.slice(0, 3).map((s) => (
                  <Link key={s.caso} href={`/dashboard/asistente/pacientes?caso=${s.caso}&coordinar=1`} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50 sm:px-5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-[#102443]">{s.paciente}</span>
                      <span className="block text-xs text-slate-400">
                        {s.etapa}
                        {s.folio ? ` · ${s.folio}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] font-semibold text-[#2459E8]">Pedir al equipo</span>
                  </Link>
                ))}
                {!respuesta.casos.length && (
                  <div className="px-4 py-3 sm:px-5">
                    <button type="button" onClick={() => setCoordinar(true)} className="h-9 rounded-xl px-4 text-[13px] font-semibold text-white" style={{ background: COLOR.azul }}>
                      Paciente nuevo: coordinar con Lymbika
                    </button>
                  </div>
                )}
              </div>
            ) : (
              respuesta.casos.length > 0 && (
                <ul className="mt-1 divide-y divide-slate-100">
                  {respuesta.casos.slice(0, 3).map((s) => (
                    <li key={s.caso}>
                      <Situacion s={s} abierta />
                    </li>
                  ))}
                </ul>
              )
            )}
            {!respuesta.casos.length && !respuesta.solicitud && <div className="h-3" />}
          </div>
        )}

        {perfil !== "cirujano" && <div className="flex flex-wrap gap-2">
          {acciones.map((a, i) => (
            <button
              key={a.t}
              type="button"
              onClick={() => (typeof a.ir === "function" ? a.ir() : ir(a.ir))}
              className={`inline-flex h-11 shrink-0 items-center rounded-full px-3.5 text-[14px] font-semibold sm:px-4 transition ${i === 0 && !caratula ? "text-white hover:brightness-110" : "bg-white text-[#102443] ring-1 ring-slate-200 hover:ring-[#2459E8]/40"}`}
              style={i === 0 && !caratula ? { background: COLOR.profundo } : undefined}
            >
              {a.t}
            </button>
          ))}
        </div>}
      </section>

      {/* Lo que se le pasó de fecha: lo resuelve aquí, sin abrir cada caso. */}
      <ResolverAtrasados casos={casos} cirujano={perfil === "cirujano"} />

      {/* El asistente: lo que decide el médico primero, luego lo que conviene que sepa. */}
      <section aria-labelledby="asistente" className="overflow-hidden rounded-[1.4rem] bg-white shadow-[0_18px_40px_-30px_rgba(16,36,67,0.35)] ring-1 ring-slate-200/70">
        <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
          <EsferaLymbika estado={estadoEsfera} tam={40} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <h2 id="asistente" className="text-[15px] font-semibold text-[#102443]">Tu asistente</h2>
            <span className="block text-[12px] text-slate-500">
              {avisos?.activo ? (avisos.avisos.length ? "Lo dejé preparado: tú confirmas" : "Todo al día") : sugerencias.length ? (decisiones ? `${decisiones} ${decisiones === 1 ? "cosa requiere" : "cosas requieren"} tu decisión` : "Nada requiere tu decisión ahora") : "Todo al día"}
            </span>
          </span>
        </div>
        {avisos?.activo && <AvisosProactivos inicial={avisos} hoy={hoy} />}
        {!avisos?.activo && sugerencias.length > 0 && (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {visibles.map((s) => (
              <li key={s.id}>
                <Link href={s.href} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50/80 sm:px-5">
                  <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${s.tipo === "decision" ? "bg-[#c8f031] ring-2 ring-[#102443]/80" : "bg-[#00B7AD]"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] leading-snug text-[#102443]">{s.texto}</span>
                    {s.detalle && <span className="block truncate text-xs text-slate-500">{s.detalle}</span>}
                  </span>
                  {s.tipo === "decision" && <span className="shrink-0 rounded-full bg-[#102443] px-2 py-0.5 text-[11px] font-semibold text-white">Tú</span>}
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!avisos?.activo && sugerencias.length > 4 && (
          <button type="button" onClick={() => setVerTodo((v) => !v)} className="w-full border-t border-slate-100 py-2.5 text-[13px] font-semibold text-[#2459E8]">
            {verTodo ? "Ver menos" : `Ver las ${sugerencias.length}`}
          </button>
        )}
      </section>

      {/* Cirujano: sus cirugías, con Lymbika coordinando detrás. */}
      {cirugias.length > 0 && (
        <section aria-labelledby="cirugias">
          <div className="mb-3 flex items-baseline justify-between px-1">
            <h2 id="cirugias" className="text-[13px] font-semibold text-slate-500">Tus cirugías · Lymbika coordina</h2>
            <Link href="/dashboard/asistente/paquetes/preparar" className="text-[13px] font-medium text-[#2459E8]">
              Preparar otra
            </Link>
          </div>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-slate-200/70">
            {cirugias.map((c) => (
              <li key={c.caso}>
                <Link href={rutaCirugia(c.caso)} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50/80 sm:px-5">
                  <span aria-hidden className="h-9 w-1 shrink-0 rounded-full" style={{ background: c.momento === "posoperatorio" ? COLOR.turquesa : c.autorizada ? COLOR.azul : "#CBD5E1" }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-[#102443]">{c.paciente}</span>
                    <span className="block truncate text-xs text-slate-500">{[c.procedimiento, c.hospital].filter(Boolean).join(" · ")}</span>
                    <span className="block truncate text-xs font-medium text-[#2459E8]">{queSigue(c)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Médico general: toda su red, justo después de lo suyo. */}
      {perfil === "general" && bloqueRed}

      {/* Especialista: su práctica en una línea, para crecerla. */}
      {perfil === "especialista" && (
        <Suspense fallback={null}>
          <ConResto resto={resto}>{(r) => <MesPractica mes={r.mes} />}</ConResto>
        </Suspense>
      )}

      <ResuelveLymbika casos={resolviendo} error={errorCasos} />

      {perfil !== "general" && bloqueRed}

      <CoordinarLymbika
        abierto={coordinar}
        consulta={null}
        especialidad={especialidad}
        onCerrar={() => {
          setCoordinar(false);
          router.refresh();
        }}
      />

      {/* Primera vez: ventana encima, no cambia el orden de la carátula. */}
      <Suspense fallback={null}>
        <ConResto resto={resto}>
          {(r) => <PrimeraVez perfil={perfil} pasos={r.pasos} saltada={r.primeraVezSaltada} nuevo={consultas.length === 0} abrir={comoAbierta} onCerrar={() => setComoAbierta(false)} />}
        </ConResto>
      </Suspense>
    </div>
  );
}

export type RestoInicio = { mes: CifrasMes | null; pasos: PasosPrimeraVez; primeraVezSaltada: boolean };

/** Espera lo de abajo (React 19 `use`) solo donde se usa: lo demás ya se pintó. */
function ConResto({ resto, children }: { resto: Promise<RestoInicio>; children: (r: RestoInicio) => React.ReactNode }) {
  return <>{children(use(resto))}</>;
}

/** Especialista: su práctica en una línea, para crecerla. */
function MesPractica({ mes }: { mes: CifrasMes | null }) {
  if (!mes || mes.consultas <= 0) return null;
  return (
    <Link href="/dashboard/asistente/mi-practica" className="flex items-center gap-4 rounded-[1.4rem] bg-white px-4 py-4 ring-1 ring-slate-200/70 transition hover:ring-[#2459E8]/30 sm:px-5">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-slate-500">Tu práctica este mes</span>
        <span className="block text-[15px] text-[#102443]">
          {mes.consultas} {mes.consultas === 1 ? "consulta" : "consultas"} · {mes.pacientes} {mes.pacientes === 1 ? "paciente" : "pacientes"}
          {mes.nuevos ? ` · ${mes.nuevos} ${mes.nuevos === 1 ? "nuevo" : "nuevos"}` : ""}
          {mes.citasPagina ? ` · ${mes.citasPagina} por tu página` : ""}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </Link>
  );
}
