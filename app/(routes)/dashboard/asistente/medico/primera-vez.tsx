"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { COLOR } from "./marca";
import { abrirEjemplo, guardarPrimeraVez } from "../consulta/acciones";
import type { PerfilMedico } from "./perfil-medico";

/**
 * La primera vez del médico (26-dic-2026, Dr. Parra): qué es Lymbika en una frase y tres pasos.
 * Todo el avance es por cuenta (Strapi), igual en cualquier teléfono: pasos 1 y 2 salen de sus
 * datos (cédula; precio de consulta, tarifas o un cambio de precio en revisión; en el cirujano,
 * los honorarios de alguno de sus paquetes), el 3 de su
 * consulta de EJEMPLO (`consulta.esEjemplo`: no cuenta en reportes ni avisa al equipo) y
 * «Saltar» de `user.primeraVezMedico` (`/consultas/doctor/primera-vez`).
 *
 * 27-dic-2026: en el Inicio actual sale como ventana encima (no mueve el orden de la carátula) y
 * el texto cambia con el perfil (general, especialista, cirujano).
 */

const QUE_ES: Record<PerfilMedico, string> = {
  general:
    "Lymbika es tu consultorio en el teléfono. Anotas o dictas la consulta, sale la receta lista para imprimir y, si el paciente necesita un especialista, estudios, farmacia o seguimiento, se lo pasas al equipo desde la misma consulta.",
  especialista:
    "Lymbika es tu consultorio en el teléfono. Anotas o dictas la valoración, sale la receta y los documentos listos para imprimir, y el equipo se encarga de estudios, citas de seguimiento y lo que el paciente necesite después.",
  cirujano:
    "Lymbika es tu consultorio en el teléfono. Anotas o dictas la valoración y, si el paciente se opera, el equipo arma la cotización, busca hospital y fecha, pide estudios y da el seguimiento.",
};

export type PasosPrimeraVez = { datos: boolean; servicios: boolean; ejemplo: boolean };

export default function PrimeraVez({
  perfil,
  pasos,
  saltada: saltadaCuenta,
  nuevo,
  abrir,
  onCerrar,
}: {
  perfil: PerfilMedico;
  pasos: PasosPrimeraVez;
  /** Lo guardado en su cuenta. */
  saltada: boolean;
  /** Aún no tiene consultas (sin contar la de ejemplo): es su primera vez. */
  nuevo: boolean;
  abrir: boolean;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const [saltada, setSaltada] = useState(saltadaCuenta);
  const [abriendo, empezar] = useTransition();

  const probarEjemplo = () =>
    empezar(async () => {
      const r = await abrirEjemplo();
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      router.push(`/dashboard/asistente/consulta?id=${r.data.documentId}`);
    });

  const lista = [
    { t: "Revisa tus datos y tu cédula", d: "Salen en tus recetas y documentos.", hecho: pasos.datos, ir: "/dashboard/asistente/mis-datos", accion: pasos.datos ? "Ver" : "Revisar" },
    perfil === "cirujano"
      ? { t: "Pon tus honorarios de cirugía", d: "Van en tu paquete. El paciente solo ve el total.", hecho: pasos.servicios, ir: "/dashboard/asistente/paquetes", accion: pasos.servicios ? "Ver" : "Poner" }
      : { t: "Pon tus servicios y honorarios", d: "Los precios los confirma el equipo antes de publicarlos.", hecho: pasos.servicios, ir: "/dashboard/asistente/mi-practica/servicios", accion: pasos.servicios ? "Ver" : "Poner" },
    { t: "Prueba con un paciente de ejemplo", d: "Marcado como EJEMPLO: no cuenta en reportes ni avisa al equipo.", hecho: pasos.ejemplo, ir: null, accion: pasos.ejemplo ? "Ver" : "Probar" },
  ];
  const hechos = lista.filter((p) => p.hecho).length;
  const completa = hechos === lista.length;
  // Sola, solo la primera vez (sin consultas, sin saltarla y con algo pendiente); «¿Cómo funciona?» la abre siempre.
  const visible = abrir || (nuevo && !saltada && !completa);
  if (!visible) return null;

  const saltar = () => {
    setSaltada(true);
    onCerrar();
    // Se guarda en su cuenta; si falla, solo se cierra por ahora y se avisa.
    void guardarPrimeraVez(true).then((r) => {
      if (!r.ok) toast.error("No se guardó «Saltar»: puede volver a salir. " + r.error);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#102443]/40 backdrop-blur-[2px] sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="primera-vez">
    <section className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[1.6rem] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_22px_48px_-30px_rgba(16,36,67,0.45)] ring-1 ring-slate-200/70 sm:rounded-[1.6rem] sm:p-6">
      <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: `linear-gradient(90deg, ${COLOR.azul}, ${COLOR.turquesa})` }} />
      <button type="button" onClick={abrir ? onCerrar : saltar} aria-label="Cerrar" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#102443]">
        <X className="h-5 w-5" />
      </button>
      <h2 id="primera-vez" className="pr-10 text-xl font-semibold text-[#102443] sm:text-2xl">Así funciona Lymbika</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-slate-700 sm:text-base">
        {QUE_ES[perfil]}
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
              <button
                type="button"
                onClick={probarEjemplo}
                disabled={abriendo}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold disabled:opacity-60 ${p.hecho ? "text-[#2459E8] hover:bg-[#2459E8]/[0.08]" : "text-white"}`}
                style={p.hecho ? undefined : { background: COLOR.azul }}
              >
                {abriendo && <Loader2 className="h-4 w-4 animate-spin" />} {p.accion}
              </button>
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
    </div>
  );
}
