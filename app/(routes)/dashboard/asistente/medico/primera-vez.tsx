"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { COLOR } from "./marca";

/**
 * La primera vez del médico (26-dic-2026, Dr. Parra): qué es Lymbika en una frase y tres pasos.
 * Los pasos 1 y 2 se dan por hechos con datos de su cuenta en Strapi (cédula en sus datos de
 * receta; precio de consulta, tarifas o un cambio de precio en revisión), así que el avance es
 * por cuenta y se ve igual en cualquier teléfono. El paso 3 (paciente de EJEMPLO) y «Saltar»
 * esperan dos campos nuevos en Strapi que se pidieron al Dr. Parra antes de crearlos; mientras,
 * «Saltar» se recuerda solo en este navegador (`CLAVE`).
 */

export type PasosPrimeraVez = { datos: boolean; servicios: boolean; ejemplo: boolean | null };

const CLAVE = (cuenta: string) => `lymbika:primera-vez:saltada:${cuenta}`;

export default function PrimeraVez({ pasos, cuenta, nuevo, abrir, onCerrar }: { pasos: PasosPrimeraVez; cuenta: string; /** Aún no tiene consultas: es su primera vez. */ nuevo: boolean; abrir: boolean; onCerrar: () => void }) {
  const [saltada, setSaltada] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      setSaltada(window.localStorage.getItem(CLAVE(cuenta)) === "1");
    } catch {
      setSaltada(false);
    }
  }, [cuenta]);

  const lista = [
    { t: "Revisa tus datos y tu cédula", d: "Salen en tus recetas y documentos.", hecho: pasos.datos, ir: "/dashboard/asistente/mis-datos", accion: pasos.datos ? "Ver" : "Revisar" },
    { t: "Pon tus servicios y honorarios", d: "Los precios los confirma el equipo antes de publicarlos.", hecho: pasos.servicios, ir: "/dashboard/asistente/mi-practica/servicios", accion: pasos.servicios ? "Ver" : "Poner" },
    { t: "Prueba con un paciente de ejemplo", d: "Marcado como EJEMPLO: no cuenta en reportes ni avisa al equipo.", hecho: pasos.ejemplo === true, ir: null, accion: "Muy pronto" },
  ];
  const hechos = lista.filter((p) => p.hecho).length;
  const completa = hechos === lista.length;
  // Sola, solo la primera vez (sin consultas, sin saltarla y con algo pendiente); «¿Cómo funciona?» la abre siempre.
  const visible = abrir || (nuevo && saltada === false && !completa);
  if (!visible) return null;

  const saltar = () => {
    try {
      window.localStorage.setItem(CLAVE(cuenta), "1");
    } catch {
      /* sin almacenamiento: solo se cierra */
    }
    setSaltada(true);
    onCerrar();
  };

  return (
    <section aria-labelledby="primera-vez" className="relative overflow-hidden rounded-[1.6rem] bg-white p-5 shadow-[0_22px_48px_-30px_rgba(16,36,67,0.45)] ring-1 ring-slate-200/70 sm:p-6">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${COLOR.azul}, ${COLOR.turquesa})` }} />
      <button type="button" onClick={abrir ? onCerrar : saltar} aria-label="Cerrar" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#102443]">
        <X className="h-5 w-5" />
      </button>
      <h2 id="primera-vez" className="pr-10 text-xl font-semibold text-[#102443] sm:text-2xl">Así funciona Lymbika</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-slate-700 sm:text-base">
        Lymbika es tu asistente para consulta y cirugía. Anota tu consulta, prepara tus documentos y pásale al equipo lo que haya que resolver: cotización, hospital, estudios y seguimiento. Tú operas; nosotros coordinamos.
      </p>
      <p className="mt-2 text-xs text-slate-500">Guarda tus notas y documentos, pero no sustituye el expediente del hospital.</p>

      <div className="mt-5 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={lista.length} aria-valuenow={hechos} aria-label="Avance">
          <div className="h-full rounded-full transition-all" style={{ width: `${(hechos / lista.length) * 100}%`, background: `linear-gradient(90deg, ${COLOR.azul}, ${COLOR.turquesa})` }} />
        </div>
        <span className="shrink-0 text-sm font-semibold text-[#102443]">{hechos} de {lista.length}</span>
      </div>

      <ol className="mt-4 space-y-2">
        {lista.map((p, i) => (
          <li key={p.t} className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-3">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${p.hecho ? "bg-emerald-500 text-white" : "bg-white text-[#102443] ring-1 ring-slate-200"}`}>
              {p.hecho ? <Check className="h-4 w-4" aria-label="Listo" /> : i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-[15px] font-semibold ${p.hecho ? "text-slate-500" : "text-[#102443]"}`}>{p.t}</span>
              <span className="block text-xs text-slate-500">{p.d}</span>
            </span>
            {p.ir ? (
              <Link href={p.ir} className={`inline-flex h-10 shrink-0 items-center rounded-xl px-4 text-sm font-semibold ${p.hecho ? "text-[#2459E8] hover:bg-[#2459E8]/[0.08]" : "text-white"}`} style={p.hecho ? undefined : { background: COLOR.azul }}>
                {p.accion}
              </Link>
            ) : (
              <span className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">{p.accion}</span>
            )}
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">Vuelve a verlo cuando quieras en «¿Cómo funciona?».</p>
        {!completa && !abrir && (
          <button type="button" onClick={saltar} className="h-10 rounded-xl px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-[#102443]">
            Saltar por ahora
          </button>
        )}
        {(completa || abrir) && (
          <button type="button" onClick={onCerrar} className="h-10 rounded-xl px-4 text-sm font-semibold text-[#2459E8] hover:bg-[#2459E8]/[0.08]">
            Cerrar
          </button>
        )}
      </div>
    </section>
  );
}
