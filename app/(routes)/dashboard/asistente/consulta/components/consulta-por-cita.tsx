"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarCheck, Check, Copy, Globe, Loader2, Plus, Users } from "lucide-react";
import { abrirPractica, cerrarPractica } from "../acciones";
import type { Embudo, PorCita, Practica } from "../tipos";
import type { NuevaConsultaDe } from "./consultorio";
import { rutaNuevaConsulta } from "../../medico/nueva-consulta";

/**
 * Carátula del doctor «por cita» (Dr. Parra, 21-dic-2026: «el cirujano de la torre es por cita,
 * normalmente solo atiende para cerrar cirugía o para operar, pero queremos también generarle
 * consulta; el botón para él no debe ser "activo", debe ser algo más: son dos perfiles»).
 * En lugar de «Activemos práctica»: su foto, «Nueva valoración», sus valoraciones de 14 días,
 * su camino de la valoración a la cirugía y cómo recibir más consultas. Estar en consultorio
 * queda como un botón chico (registra su tiempo, sin mostrarlo al público).
 */

const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Ciudad_Juarez" });
const dia = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Ciudad_Juarez" });
// La agenda ya no está encima del consultorio: «Empezar» abre la consulta con el paciente puesto.
const pedirConsulta = (de: NuevaConsultaDe = {}) => window.location.assign(rutaNuevaConsulta({ paciente: de }));

const PASOS: { k: keyof Embudo; t: string }[] = [
  { k: "valoracion", t: "En valoración" },
  { k: "decidiendo", t: "Decidiendo" },
  { k: "programadas", t: "Cirugía programada" },
  { k: "operadosMes", t: "Operados este mes" },
];

export default function ConsultaPorCita({
  nombre,
  foto,
  lugar,
  slug,
  abiertaInicial,
  porCita,
}: {
  nombre: string;
  foto: string | null;
  lugar: string;
  slug: string | null;
  abiertaInicial: Practica | null;
  porCita: PorCita;
}) {
  const [abierta, setAbierta] = useState(abiertaInicial);
  const [ocupado, empezar] = useTransition();
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const pagina = slug ? `https://lymbika.com/doctor/${slug}` : null;

  function consultorio() {
    empezar(async () => {
      const r = abierta ? await cerrarPractica() : await abrirPractica("consultorio", null);
      if (!r.ok) return void toast.error(r.error);
      setAbierta(r.data.estado === "cerrada" ? null : r.data);
      toast.success(abierta ? "Listo, saliste del consultorio." : "Listo, estás en consultorio.");
    });
  }

  async function copiar() {
    if (!pagina) return;
    const texto = `Hola, soy ${nombre}. Puedes agendar tu valoración conmigo aquí: ${pagina}`;
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Mensaje copiado: pégalo en WhatsApp o en tus redes.");
    } catch {
      toast.message(texto);
    }
  }

  return (
    <section id="modo-practica" className="scroll-mt-4 space-y-3">
      <div className="rounded-[2rem] bg-white p-5 ring-1 ring-[#DCE6FA] sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto del perfil público
            <img src={foto} alt="" className="h-16 w-16 rounded-full object-cover ring-4 ring-[#EEF3FF]" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF3FF] text-xl font-extrabold text-[#2459E8]">{iniciales}</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#2459E8]">Consulta por cita</p>
            <p className="truncate text-xl font-extrabold leading-tight text-[#102443]">{nombre}</p>
            <p className="truncate text-sm text-slate-500">{lugar}</p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" onClick={() => pedirConsulta()} className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#2459E8] px-5 font-extrabold text-white sm:flex-none">
              <Plus className="h-5 w-5" /> Nueva valoración
            </button>
            <button type="button" disabled={ocupado} onClick={consultorio} aria-pressed={!!abierta} className={`inline-flex h-12 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold ${abierta ? "bg-[#e3f5f2] text-[#0b6f62]" : "bg-slate-100 text-[#102443]"}`}>
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : abierta ? <Check className="h-4 w-4" /> : null}
              {abierta ? "En consultorio" : "Estoy en consultorio"}
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <p className="flex items-center gap-1.5 font-bold text-[#102443]">
              <CalendarCheck className="h-4 w-4 text-[#2459E8]" /> Tus valoraciones
            </p>
            {porCita.proximas.length ? (
              <ul className="mt-2 divide-y divide-slate-100">
                {porCita.proximas.map((c) => (
                  <li key={`${c.folio ?? c.caso}-${c.inicio}`} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 text-sm">
                      <b className="mr-2 tabular-nums text-[#102443] first-letter:uppercase">{dia(c.inicio)} · {hora(c.inicio)}</b>
                      <span className="font-medium">{c.paciente ?? c.folio ?? "Paciente"}</span>
                      {c.confirmada && <Check className="ml-1 inline h-4 w-4 text-[#0b6f62]" aria-label="Confirmó" />}
                    </span>
                    <button type="button" onClick={() => pedirConsulta({ nombre: c.paciente, telefono: c.telefono, caso: c.caso })} className="h-9 shrink-0 rounded-full bg-[#102443] px-4 text-xs font-bold text-white">
                      Empezar
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-slate-500">Sin valoraciones en los próximos 14 días. Abajo tienes cómo recibir más.</p>
            )}
          </div>

          <div>
            <p className="font-bold text-[#102443]">De la valoración a la cirugía</p>
            <ol className="mt-2 grid grid-cols-4 gap-1.5">
              {PASOS.map((p, i) => (
                <li key={p.k} className={`rounded-2xl px-2 py-3 text-center ${i === 3 ? "bg-[#00B7AD]/40" : "bg-[#F6F9FF]"}`}>
                  <span className="block text-2xl font-extrabold tabular-nums text-[#102443]">{porCita.embudo[p.k]}</span>
                  <span className="block text-[11px] leading-tight text-slate-600">{p.t}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-slate-500">Tus pacientes con Lymbika. El equipo coordina estudios, cotización y hospital; tú decides.</p>
          </div>
        </div>
      </div>

      <div className="rounded-[2rem] bg-[#F6F9FF] p-5 ring-1 ring-[#DCE6FA] sm:p-6">
        <p className="font-extrabold text-[#102443]">Recibe más consultas</p>
        <p className="text-sm text-slate-600">Cada valoración es una cirugía posible. Lymbika te las trae; aquí ayudas tú.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {pagina && (
            <button type="button" onClick={copiar} className="flex items-center gap-2 rounded-2xl bg-white p-3 text-left ring-1 ring-[#DCE6FA] hover:ring-[#2459E8]">
              <Copy className="h-5 w-5 shrink-0 text-[#2459E8]" />
              <span className="text-sm"><b className="block text-[#102443]">Copiar mensaje con tu cita</b>Para WhatsApp o tus redes</span>
            </button>
          )}
          {slug && (
            <Link href={`/doctor/${slug}`} className="flex items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-[#DCE6FA] hover:ring-[#2459E8]">
              <Globe className="h-5 w-5 shrink-0 text-[#2459E8]" />
              <span className="text-sm"><b className="block text-[#102443]">Tu página</b>Así te ven tus pacientes</span>
            </Link>
          )}
          <Link href="/dashboard/asistente/pacientes" className="flex items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-[#DCE6FA] hover:ring-[#2459E8]">
            <Users className="h-5 w-5 shrink-0 text-[#2459E8]" />
            <span className="text-sm"><b className="block text-[#102443]">Mis pacientes</b>Qué sigue con cada uno</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
