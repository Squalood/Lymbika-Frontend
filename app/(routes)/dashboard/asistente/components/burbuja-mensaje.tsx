"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy, Info, MessageCircle, Siren } from "lucide-react";
import IsotipoLymbika from "./isotipo-lymbika";
import { cn } from "@/lib/utils";
import TextoSeguro from "./texto-seguro";
import { aWhatsapp, enlaceWhatsapp } from "./formato-whatsapp";
import GraficaChat, { partirConGraficas, textoConGraficas } from "./grafica-chat";
import type { GraficaAgente } from "@/types/agente";

export type Autor = "usuario" | "asistente" | "sistema";

/** Avisos del sistema por color: urgencia (rojo), error (ámbar), lo demás (gris). */
function tonoDeAviso(texto: string) {
  if (/s[ií]ntoma|direcci[oó]n m[eé]dica|urgencia/i.test(texto)) return { clase: "bg-red-50 text-red-800 ring-red-200", Icono: Siren };
  if (/no se pudo|no est[aá] disponible|venci[oó]|error|demasiad/i.test(texto)) return { clase: "bg-amber-50 text-amber-900 ring-amber-200", Icono: AlertTriangle };
  return { clase: "bg-slate-100 text-slate-700 ring-slate-200", Icono: Info };
}

/**
 * Burbuja del chat. Lo del asistente lleva avatar y degradado azul claro y pasa
 * por TextoSeguro (títulos, listas, tablas, avisos de color, montos y folios;
 * sin HTML). Lo del usuario se muestra tal cual en el color primario.
 */
/**
 * "Opciones: Sí, hazlo · Mañana · No" en la última línea de una respuesta: el
 * asistente sugiere respuestas cortas y la interfaz las muestra como botones
 * (así nadie tiene que escribir para contestar).
 */
export function separarOpciones(texto: string): { cuerpo: string; opciones: string[] } {
  const lineas = texto.trimEnd().split("\n");
  const m = /^\s*(?:\*\*)?opciones:(?:\*\*)?\s*(.+)$/i.exec(lineas[lineas.length - 1] ?? "");
  if (!m) return { cuerpo: texto, opciones: [] };
  const opciones = m[1]
    .split(/\s*[·|•]\s*/)
    .map((o) => o.replace(/\*\*/g, "").trim())
    .filter((o) => o && o.length <= 60)
    .slice(0, 4);
  return { cuerpo: lineas.slice(0, -1).join("\n").trimEnd(), opciones };
}

export default function BurbujaMensaje({
  autor,
  texto,
  graficas,
  onOpcion,
}: {
  autor: Autor;
  texto: string;
  graficas?: GraficaAgente[];
  onOpcion?: (t: string) => void;
}) {
  if (autor === "sistema") {
    const { clase, Icono } = tonoDeAviso(texto);
    return (
      <p role="status" className={cn("mx-auto flex max-w-prose items-start gap-2 rounded-xl px-3 py-2 text-sm ring-1 animate-in fade-in-0", clase)}>
        <Icono className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>{texto}</span>
      </p>
    );
  }
  const esUsuario = autor === "usuario";
  const { cuerpo, opciones } = esUsuario ? { cuerpo: texto, opciones: [] as string[] } : separarOpciones(texto);
  return (
    <div className={cn("flex items-end gap-2 animate-in fade-in-0 slide-in-from-bottom-1", esUsuario ? "justify-end" : "justify-start")}>
      {!esUsuario && (
        <span className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-sm" aria-hidden>
          <IsotipoLymbika className="h-5 w-5" />
        </span>
      )}
      <div
        className={cn(
          "max-w-[88%] break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed shadow-sm sm:max-w-[80%]",
          esUsuario
            ? "whitespace-pre-wrap rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm border border-sky-100 bg-gradient-to-br from-white via-sky-50/70 to-blue-50 text-slate-800"
        )}
      >
        <span className="sr-only">{esUsuario ? "Tú: " : "Asistente: "}</span>
        {esUsuario
          ? texto
          : partirConGraficas(cuerpo, graficas).map((p, i) =>
              "grafica" in p ? <GraficaChat key={`g${i}`} grafica={p.grafica} /> : <TextoSeguro key={`t${i}`} texto={p.texto} />
            )}
        {!esUsuario && onOpcion && opciones.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {opciones.map((o, i) => (
              <button
                key={o}
                type="button"
                onClick={() => onOpcion(o)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold shadow-sm transition active:scale-[0.98]",
                  i === 0 ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:brightness-110" : "bg-white text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50"
                )}
              >
                {o}
              </button>
            ))}
          </div>
        )}
        {!esUsuario && <AccionesWhatsapp texto={textoConGraficas(cuerpo, graficas)} />}
      </div>
    </div>
  );
}

/**
 * Copiar la respuesta (ya con formato de WhatsApp) o abrir WhatsApp con ella
 * lista: el equipo se coordina por WhatsApp y así no se reescribe nada.
 */
function AccionesWhatsapp({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(aWhatsapp(texto));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-sky-100 pt-2">
      <button
        type="button"
        onClick={() => void copiar()}
        className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
      >
        {copiado ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        {copiado ? "Copiado" : "Copiar"}
      </button>
      <a
        href={enlaceWhatsapp(texto)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
        WhatsApp
      </a>
    </div>
  );
}
