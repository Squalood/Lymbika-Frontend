"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowUp, ChevronRight, FlaskConical, Mic, MicOff, Paperclip, Pill, Plus, Send, Users } from "lucide-react";
import { useDictado } from "../components/use-dictado";
import AvatarAsistente from "../consulta/components/avatar-asistente";
import type { DiaDoctor, PorCita, ResumenConsulta } from "../consulta/tipos";
import { COLOR } from "./marca";
import { rutaNuevaConsulta, type PedidoConsulta } from "./nueva-consulta";
import RedLymbika from "./red-lymbika";
import type { HospitalRed } from "./datos-medico";
import type { DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import ResuelveLymbika, { casosMencionados, esPreguntaDeCaso, Situacion, type SituacionCaso } from "./resuelve-lymbika";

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
  const ir = (destino: PedidoConsulta | string) => router.push(typeof destino === "string" ? destino : rutaNuevaConsulta(destino));
  // «¿Qué pasó con la cotización de Juan?»: se contesta aquí con lo que hay en sus casos, sin
  // abrir una consulta. Lo demás abre la consulta y lo ordena el asistente clínico.
  const [respuesta, setRespuesta] = useState<{ pregunta: string; casos: SituacionCaso[] } | null>(null);
  const enviar = () => {
    const t = texto.trim();
    if (!t) return caja.current?.focus();
    if (esPreguntaDeCaso(t)) {
      setRespuesta({ pregunta: t, casos: casosMencionados(t, casos) });
      setTexto("");
      return;
    }
    ir({ texto: t });
  };

  const corto = nombre.split(/\s+/).slice(0, 2).join(" ");
  const nuevo = consultas.length === 0;

  const rapidas: { t: string; icono: typeof Pill; ir: PedidoConsulta | string }[] = porCita
    ? [
        { t: "Nueva valoración", icono: Plus, ir: {} },
        { t: "Mis pacientes", icono: Users, ir: "/dashboard/asistente/pacientes" },
        { t: "Coordinar con Lymbika", icono: Send, ir: { coordinar: true } },
        { t: "Solicitar estudios", icono: FlaskConical, ir: { paso: "documentos" } },
      ]
    : [
        { t: "Nueva consulta", icono: Plus, ir: {} },
        { t: "Mis pacientes", icono: Users, ir: "/dashboard/asistente/pacientes" },
        { t: "Coordinar con Lymbika", icono: Send, ir: { coordinar: true } },
        { t: "Solicitar estudios", icono: FlaskConical, ir: { paso: "documentos" } },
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


  return (
    <div className="mx-auto max-w-3xl space-y-7 sm:pt-4">
      <section aria-labelledby="pregunta" className="relative isolate -mx-3 overflow-hidden rounded-b-[2rem] bg-gradient-to-b from-[#2459E8]/[0.07] via-[#00B7AD]/[0.04] to-transparent px-3 pb-2 pt-4 sm:mx-0 sm:rounded-[2rem] sm:px-6 sm:pt-6">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 -z-10 h-56 w-56 rounded-full bg-[#00B7AD]/10 blur-3xl" />
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-500">
          {saludo}, {corto}
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${porCita ? "bg-[#102443] text-white" : "bg-[#00B7AD]/15 text-[#007f78]"}`}>
            {porCita ? `${especialidad ?? "Especialista"} · por cita` : `${especialidad ?? "Consulta"} · al momento`}
          </span>
        </p>
        <h1 id="pregunta" className="mt-1 text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl" style={{ color: COLOR.profundo }}>
          ¿Qué necesitas resolver hoy?
        </h1>

        <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-3 shadow-[0_1px_2px_rgba(16,36,67,0.04),0_8px_24px_-12px_rgba(16,36,67,0.12)] transition focus-within:border-[#2459E8]/50 focus-within:ring-4 focus-within:ring-[#2459E8]/10">
          <div className="flex gap-3">
            <span className="hidden pt-1 sm:block"><AvatarAsistente tam={32} hablando={dictado.escuchando} /></span>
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
              rows={3}
              placeholder={porCita ? "Dicta o escribe la valoración: paciente, motivo, estudios, plan quirúrgico…" : "Dicta o escribe la consulta: paciente, síntomas, receta, estudios…"}
              aria-label="Escribe o dicta lo que necesitas"
              className="min-h-[4.5rem] w-full resize-none bg-transparent text-[16px] leading-relaxed text-[#102443] outline-none placeholder:text-slate-400"
            />
          </div>
          <div className="mt-2 flex items-center gap-1">
            <button type="button" onClick={() => ir({ texto: texto.trim() || undefined })} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100" title="Fotos o PDF del paciente: se adjuntan dentro de la consulta">
              <Paperclip className="h-4 w-4" /> <span className="hidden sm:inline">Adjuntar</span>
            </button>
            {dictado.disponible && (
              <button type="button" onClick={dictado.alternar} aria-pressed={dictado.escuchando} className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${dictado.escuchando ? "bg-[#00B7AD]/15 text-[#007f78]" : "text-slate-600 hover:bg-slate-100"}`}>
                {dictado.escuchando ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />} {dictado.escuchando ? "Escuchando…" : "Dictar"}
              </button>
            )}
            <button type="button" onClick={enviar} disabled={!texto.trim()} aria-label="Enviar" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-white transition disabled:opacity-30" style={{ background: COLOR.azul }}>
              <ArrowUp className="h-5 w-5" />
            </button>
          </div>
        </div>
        {dictado.error && <p className="mt-2 text-sm text-red-600">{dictado.error}</p>}
        {respuesta && (
          <div className="mt-3 rounded-2xl border border-[#2459E8]/20 bg-white" role="status">
            <div className="flex items-start gap-3 px-4 pt-3">
              <AvatarAsistente tam={28} />
              <p className="min-w-0 flex-1 text-sm text-[#102443]">
                <span className="block text-xs text-slate-500">«{respuesta.pregunta}»</span>
                {errorCasos
                  ? `No pude leer tus casos ahora (${errorCasos}).`
                  : respuesta.casos.length
                    ? "Esto es lo que hay en tu caso, tal como lo tiene el equipo:"
                    : casos.length
                      ? "No encontré ese paciente entre tus casos. Abajo están todos los que el equipo lleva por ti."
                      : "Aún no tienes casos con el equipo. Desde una consulta, «Coordinar con Lymbika» les pasa lo que necesites."}
              </p>
              <button type="button" onClick={() => setRespuesta(null)} className="text-xs font-semibold text-slate-500 hover:text-[#102443]">Cerrar</button>
            </div>
            {respuesta.casos.length > 0 && (
              <ul className="mt-1 divide-y divide-slate-100">
                {respuesta.casos.slice(0, 3).map((s) => (
                  <li key={s.caso}><Situacion s={s} abierta /></li>
                ))}
              </ul>
            )}
            {!respuesta.casos.length && <div className="h-3" />}
          </div>
        )}
        <p className="mt-2 px-1 text-xs text-slate-500">Se abre una consulta y el asistente ordena lo que escribiste en nota, receta y documentos. Tú revisas y firmas. Para saber de un paciente, pregunta «¿qué pasó con…?».</p>

        <div className="mt-4 flex flex-wrap gap-2">
          {rapidas.map((a) => (
            <button key={a.t} type="button" onClick={() => ir(a.ir)} className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white pl-1.5 pr-4 text-sm font-semibold text-[#102443] shadow-[0_1px_2px_rgba(16,36,67,0.05)] transition hover:-translate-y-px hover:border-[#2459E8]/40 hover:text-[#2459E8]">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2459E8]/10 text-[#2459E8]"><a.icono className="h-4 w-4" /></span> {a.t}
            </button>
          ))}
        </div>
      </section>

      {nuevo && (
        <section className="rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600">
          <b className="text-[#102443]">Para empezar:</b> escribe o dicta arriba tu primera consulta, o abre <Link href="/dashboard/asistente/mi-practica" className="font-semibold text-[#2459E8]">Mi práctica</Link> para revisar tus datos de receta y tu perfil.
        </section>
      )}

      {(hoyCitas.length > 0 || proximas.length > 0) && (
        <section aria-labelledby="tu-dia">
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 id="tu-dia" className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Tu día</h2>
            <Link href="/dashboard/asistente/agenda" className="text-sm font-semibold text-[#2459E8]">Agenda</Link>
          </div>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {[...hoyCitas.map((c) => ({ c, cuando: hora(c.inicio) })), ...proximas.map((c) => ({ c, cuando: `${dia(c.inicio)} · ${hora(c.inicio)}` }))].map(({ c, cuando }) => (
              <li key={c.caso} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0 text-sm">
                  <b className="mr-2 tabular-nums text-[#102443] first-letter:uppercase">{cuando}</b>
                  <span className="text-slate-700">{c.paciente ?? c.folio ?? "Paciente"}</span>
                  {c.confirmada && <span className="ml-2 text-xs font-semibold text-[#007f78]">confirmó</span>}
                </span>
                <button type="button" onClick={() => ir({ paciente: { nombre: c.paciente, telefono: c.telefono, caso: c.caso } })} className="h-9 shrink-0 rounded-full px-4 text-xs font-bold text-white" style={{ background: COLOR.profundo }}>
                  Empezar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {atencion.length > 0 && (
        <section aria-labelledby="atencion">
          <h2 id="atencion" className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Requieren tu atención</h2>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {atencion.map((a) => (
              <li key={a.t}>
                <Link href={a.ir} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: COLOR.turquesa }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm text-[#102443]">{a.t}</b>
                    <span className="block text-xs text-slate-500">{a.d}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ResuelveLymbika casos={casos} error={errorCasos} />

      <RedLymbika especialistas={red.especialistas} hospitales={red.hospitales} farmacia={farmacia} porCita={porCita} onIr={(p) => ir(p)} />
    </div>
  );
}
