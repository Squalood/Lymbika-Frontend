"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Copy, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TarjetaAgente } from "@/types/agente";
import { sinFolio } from "./sin-folio";

type Aviso = Extract<TarjetaAgente, { tipo: "aviso_tarea" }>;

/**
 * Avisos para varias personas en un solo resultado, una fila por destinatario.
 * Cada estado dice solo lo que el sistema puede confirmar:
 * - "Tarea creada": la tarea ya existe (la tarjeta solo nace después de crearla).
 * - "Mensaje preparado": el texto está listo; nadie lo ha mandado.
 * - "Enviado": solo cuando la persona confirma que lo mandó desde WhatsApp
 *   (abrir WhatsApp no prueba que se haya enviado).
 * El folio del caso no se pinta ni se copia: la persona abre la tarea en el asistente.
 */
export default function AvisosAgrupados({ avisos }: { avisos: Aviso[] }) {
  const grupos = new Map<string, Aviso[]>();
  for (const a of avisos) grupos.set(a.para, [...(grupos.get(a.para) ?? []), a]);
  const [enviados, setEnviados] = useState<Record<string, boolean>>({});
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const [abierto, setAbierto] = useState<string | null>(null);

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      toast.success("Mensaje copiado.");
    } catch {
      toast.error("No se pudo copiar.");
    }
  }

  return (
    <section aria-label="Avisos preparados" className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 animate-in fade-in-0 slide-in-from-bottom-2">
      <header className="border-b border-slate-100 px-4 py-3">
        <p className="text-[15px] font-bold text-slate-900">
          {avisos.length} {avisos.length === 1 ? "tarea creada" : "tareas creadas"} para {grupos.size} {grupos.size === 1 ? "persona" : "personas"}
        </p>
        <p className="text-xs text-slate-500">Los mensajes están preparados; tú los mandas por WhatsApp.</p>
      </header>
      <ul className="divide-y divide-slate-100">
        {[...grupos.entries()].map(([para, lista]) => {
          const nombre = para.split(" ")[0];
          const texto = lista.length === 1 ? sinFolio(lista[0].texto) : `Hola ${nombre}, te dejé ${lista.length} tareas en el asistente:\n${lista.map((a) => `• ${sinFolio(a.texto).replace(/^Hola [^,]+, te dejé una tarea en el asistente: /, "").replace(/\. La ves en .*$/, "")}`).join("\n")}\nLas ves en lymbika.com/asistente.`;
          const enlace = lista[0].enlace ? lista[0].enlace.replace(/text=[^&]*/, `text=${encodeURIComponent(texto)}`) : null;
          const enviado = enviados[para];
          return (
            <li key={para} className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-slate-900">{para}</span>
                  <span className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-blue-800 ring-1 ring-blue-200">
                      <Check className="h-3 w-3" aria-hidden /> {lista.length === 1 ? "Tarea creada" : `${lista.length} tareas creadas`}
                    </span>
                    {enviado ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-blue-800 ring-1 ring-blue-200">
                        <Check className="h-3 w-3" aria-hidden /> Enviado (lo confirmaste tú)
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 ring-1 ring-slate-200">Mensaje preparado</span>
                    )}
                  </span>
                </p>
                <div className="flex items-center gap-1.5">
                  {enlace ? (
                    <a
                      href={enlace}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setAbiertos((a) => ({ ...a, [para]: true }))}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500">Sin WhatsApp en su perfil</span>
                  )}
                  <button type="button" onClick={() => void copiar(texto)} className="grid h-10 w-10 place-items-center rounded-full text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50" aria-label={`Copiar mensaje para ${nombre}`}>
                    <Copy className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbierto(abierto === para ? null : para)}
                    className="grid h-10 w-10 place-items-center rounded-full text-slate-600 hover:bg-slate-50"
                    aria-expanded={abierto === para}
                    aria-label={`Ver mensaje para ${nombre}`}
                  >
                    <ChevronDown className={cn("h-4 w-4 transition-transform", abierto === para && "rotate-180")} aria-hidden />
                  </button>
                </div>
              </div>
              {abiertos[para] && !enviado && (
                <button type="button" onClick={() => setEnviados((e) => ({ ...e, [para]: true }))} className="mt-2 text-sm font-semibold text-primary hover:underline">
                  ¿Ya lo mandaste? Marcar como enviado
                </button>
              )}
              {abierto === para && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{texto}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
