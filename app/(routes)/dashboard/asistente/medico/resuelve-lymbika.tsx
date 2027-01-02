"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { sinAcentos } from "@/lib/utils";
import { COLOR } from "./marca";

/**
 * «Lo que Lymbika resuelve por ti» (visión Lymbika OS, dic-2026): el asistente operativo del
 * médico. Cada caso con lo que pidió al equipo, quién lo lleva y para cuándo, la cotización
 * (monto solo si ya se presentó), cita y cirugía. Todo viene de Strapi
 * (`GET /consultas/doctor/casos`); nada se estima ni se da por hecho aquí.
 */

export type Encargo = { que: string; estado: "por_aceptar" | "en_curso" | "detenido" | "listo"; quien: string | null; para: string | null; atrasado: boolean };
export type SituacionCaso = {
  caso: string;
  folio: string | null;
  paciente: string;
  etapa: string;
  encargos: Encargo[];
  cotizacion: { estado: "presentada" | "en_preparacion"; monto: number | null; vigencia: string | null; /** Hospitales que compara sin haber elegido. */ opciones?: number } | null;
  cita: { fecha: string; confirmada: boolean } | null;
  cirugia: { fecha: string; confirmada: boolean } | null;
  resumen: string;
  atencion: boolean;
  /** Se le pasó de fecha y lo puede resolver él (`resolver-atrasados.tsx`). Un Strapi anterior no lo manda. */
  atrasado?: { motivo: string; desde: string; cirugia: boolean } | null;
  atendidoEn?: string | null;
  actualizado: string | null;
};

const ZONA = "America/Ciudad_Juarez";
const fecha = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v)
    ? new Date(`${v}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" })
    : new Date(v).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: ZONA });
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

const ESTADO: Record<Encargo["estado"], { t: string; c: string }> = {
  por_aceptar: { t: "Recibido, falta que alguien lo tome", c: "text-amber-700" },
  en_curso: { t: "En curso", c: "text-[#2459E8]" },
  detenido: { t: "Detenido", c: "text-red-600" },
  listo: { t: "Listo", c: "text-[#007f78]" },
};

/** ¿El texto es una pregunta por un caso? («¿qué pasó con…?», «¿ya agendaron…?», «cómo va…»). */
export function esPreguntaDeCaso(texto: string) {
  const t = texto.trim().toLowerCase();
  return /^¿?\s*(qu[eé] pas[oó]|c[oó]mo va|ya (agendaron|cotizaron|llamaron|le|lo|la|hay|tienen|est[aá])|en qu[eé] va|estado de|d[oó]nde va|cu[aá]ndo (es|le|lo|la))/.test(t);
}

export type SolicitudOperativa = "cotizacion" | "referencia" | "estudios" | "procedimiento";
export const NOMBRE_SOLICITUD: Record<SolicitudOperativa, string> = {
  cotizacion: "una cotización",
  referencia: "una referencia",
  estudios: "estudios",
  procedimiento: "coordinar un procedimiento",
};
// Cortesía o arranque con que suele empezar un encargo («necesito…», «por favor…»).
const ARRANQUE = String.raw`^¿?\s*(por favor,?\s*)?((necesito|quiero|me ayudas? a|ay[uú]dame a|favor de|hay que|puedes|podr[ií]as)\s+)?((una?|la|el)\s+)?`;
const ESTUDIOS = /(estudios?|laboratorio|labs?\b|ultrasonido|usg\b|tomograf|resonancia|rayos|rx\b|mastograf|endoscop)/;
/**
 * Encargo administrativo u operativo escrito en Inicio (23-dic-2026): no es nota clínica, así que
 * no abre una consulta con ese texto. Reglas fijas, como `esPreguntaDeCaso`; una nota que empieza
 * con el paciente («Masculino de 45…», «Paciente con…») no entra aquí.
 */
export function solicitudOperativa(texto: string): SolicitudOperativa | null {
  const t = texto.trim().toLowerCase();
  if (/cotiz|presupuesto/.test(t)) return ESTUDIOS.test(t) ? "estudios" : "cotizacion";
  if (new RegExp(ARRANQUE + String.raw`(refi[eé]re|referir|refiero|referencia|interconsulta|env[ií]a(lo|la|r)?\s+(con|a)|manda(lo|la|r)?\s+(con|a))`).test(t)) return "referencia";
  if (new RegExp(ARRANQUE + String.raw`(solicita|solicitar|pide|pedir|agenda|agendar|programa|programar)\b`).test(t) && ESTUDIOS.test(t)) return "estudios";
  if (new RegExp(ARRANQUE + String.raw`(coordina|coordinar|programa|programar|agenda|agendar)\b`).test(t) && /(cirug|procedimiento|operaci|quir[oó]fano|hospital)/.test(t)) return "procedimiento";
  return null;
}

/** Casos cuyo paciente o folio aparecen en el texto (palabras de 3+ letras del nombre). */
export function casosMencionados(texto: string, casos: SituacionCaso[]) {
  const t = sinAcentos(texto).toLowerCase();
  return casos.filter((c) => (c.folio && t.includes(c.folio.toLowerCase())) || sinAcentos(c.paciente).toLowerCase().replace(/[^a-z0-9ñ\s]/g, " ").split(/\s+/).some((p) => p.length >= 3 && new RegExp(`\\b${p}\\b`).test(t)));
}

export function Situacion({ s, abierta = false }: { s: SituacionCaso; abierta?: boolean }) {
  const [ver, setVer] = useState(abierta);
  return (
    <div>
      <button type="button" onClick={() => setVer((v) => !v)} aria-expanded={ver} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50/80 sm:px-5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.atencion ? "#dc2626" : COLOR.turquesa }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] text-[#102443]">{s.paciente}</span>
          <span className={`block text-xs ${s.atencion ? "font-semibold text-red-600" : "text-slate-500"}`}>{s.resumen}</span>
        </span>
        {ver ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
      </button>
      {ver && (
        <div className="space-y-2 px-4 pb-4 pl-9 text-sm">
          <p className="text-xs text-slate-500">
            {s.etapa}
            {s.folio ? ` · ${s.folio}` : ""}
          </p>
          {s.encargos.length > 0 && (
            <ul className="space-y-1.5">
              {s.encargos.map((e, i) => (
                <li key={i} className="leading-snug">
                  <span className="text-[#102443]">{e.que}</span>
                  <span className={`block text-xs ${e.atrasado ? "font-semibold text-red-600" : ESTADO[e.estado].c}`}>
                    {ESTADO[e.estado].t}
                    {e.quien && e.estado !== "por_aceptar" ? ` · ${e.quien}` : ""}
                    {e.para ? ` · ${e.estado === "listo" ? "el" : e.atrasado ? "vencía" : "para"} ${fecha(e.para)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {s.cotizacion && (
            <p className="text-xs text-slate-600">
              <b className="text-[#102443]">Cotización:</b>{" "}
              {s.cotizacion.estado === "presentada"
                ? `presentada al paciente${s.cotizacion.monto != null ? ` · ${s.cotizacion.opciones ? `${s.cotizacion.opciones} opciones desde ` : ""}${pesos(s.cotizacion.monto)}` : ""}${s.cotizacion.vigencia ? ` · vigente al ${fecha(s.cotizacion.vigencia)}` : ""}`
                : "el equipo la está preparando"}
            </p>
          )}
          {s.cita && (
            <p className="text-xs text-slate-600">
              <b className="text-[#102443]">Cita:</b> {fecha(s.cita.fecha)} · {s.cita.confirmada ? "confirmada" : "falta que el paciente confirme"}
            </p>
          )}
          {s.cirugia && (
            <p className="text-xs text-slate-600">
              <b className="text-[#102443]">Cirugía:</b> {fecha(s.cirugia.fecha)} · {s.cirugia.confirmada ? "confirmada" : "por confirmar"}
            </p>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href={`/dashboard/asistente/pacientes?caso=${s.caso}`} className="inline-block text-xs font-semibold text-[#2459E8]">
              Ver el caso o pedir algo más
            </Link>
            {(s.cirugia || s.cotizacion) && (
              <Link href={`/dashboard/asistente/cirugia/${s.caso}`} className="inline-block text-xs font-semibold text-[#2459E8]">
                Preparar cirugía
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ResuelveLymbika({ casos, error }: { casos: SituacionCaso[]; error: string | null }) {
  const [todos, setTodos] = useState(false);
  if (error)
    return (
      <section aria-labelledby="resuelve">
        <h2 id="resuelve" className="mb-3 px-1 text-[13px] font-semibold text-slate-500">Lo que Lymbika resuelve por ti</h2>
        <p className="rounded-[1.4rem] bg-white px-4 py-3 text-sm text-slate-500 ring-1 ring-slate-200/70">No pude leer tus casos ahora ({error}). Lo demás funciona; vuelve a abrir Inicio en un momento.</p>
      </section>
    );
  if (!casos.length) return null;
  const visibles = todos ? casos : casos.slice(0, 5);
  return (
    <section aria-labelledby="resuelve">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <h2 id="resuelve" className="text-[13px] font-semibold text-slate-500">Lo que Lymbika resuelve por ti</h2>
        <Link href="/dashboard/asistente/pacientes" className="text-[13px] font-medium text-[#2459E8]">Mis pacientes</Link>
      </div>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-[1.4rem] bg-white shadow-[0_18px_40px_-30px_rgba(16,36,67,0.35)] ring-1 ring-slate-200/70">
        {visibles.map((s) => (
          <li key={s.caso}>
            <Situacion s={s} />
          </li>
        ))}
      </ul>
      {casos.length > 5 && (
        <button type="button" onClick={() => setTodos((v) => !v)} className="mt-2 px-1 text-[13px] font-medium text-[#2459E8]">
          {todos ? "Ver menos" : `Ver los ${casos.length}`}
        </button>
      )}
    </section>
  );
}
