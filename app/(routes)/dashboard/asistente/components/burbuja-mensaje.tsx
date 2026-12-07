"use client";

import { useState } from "react";
import { AlertTriangle, Check, Copy, Info, MessageCircle, Siren } from "lucide-react";
import OrbeIA from "./orbe-ia";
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
 * Burbuja del chat. Lo del asistente lleva avatar azul marino, fondo blanco y pasa
 * por TextoSeguro (títulos, listas, tablas, avisos de color, montos y enlaces a casos;
 * sin HTML). Lo del usuario se muestra tal cual en azul marino.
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

/**
 * La respuesta en bloques (párrafos, listas, tablas y gráficas) para que
 * entren uno tras otro. Una tabla o una lista no llevan líneas en blanco
 * dentro, así que no se parten.
 */
type Bloque = { texto: string } | { grafica: GraficaAgente };
function bloques(cuerpo: string, graficas?: GraficaAgente[]): Bloque[] {
  return partirConGraficas(cuerpo, graficas).flatMap((p): Bloque[] =>
    "grafica" in p ? [p] : p.texto.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).map((t) => ({ texto: t }))
  );
}

export default function BurbujaMensaje({
  autor,
  texto,
  graficas,
  animar = false,
  onOpcion,
}: {
  autor: Autor;
  texto: string;
  graficas?: GraficaAgente[];
  /** Respuesta recién llegada: entra por bloques, como si se escribiera en vivo. */
  animar?: boolean;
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
    <div className={cn("flex items-start gap-2.5 animate-in fade-in-0 slide-in-from-bottom-1", esUsuario ? "justify-end" : "justify-start")}>
      {!esUsuario && <OrbeIA tamano="sm" className="mt-0.5" />}
      <div
        className={cn(
          "min-w-0 break-words rounded-3xl px-4 py-3 text-[16px] leading-relaxed sm:text-[15px]",
          esUsuario
            ? "max-w-[85%] whitespace-pre-wrap rounded-br-lg bg-navy text-white sm:max-w-[75%]"
            : "max-w-[calc(100%-2.625rem)] flex-1 rounded-tl-lg bg-white text-slate-800 shadow-sm ring-1 ring-slate-200/80 sm:max-w-[92%] sm:flex-none"
        )}
      >
        <span className="sr-only">{esUsuario ? "Tú: " : "Asistente: "}</span>
        {esUsuario
          ? texto
          : bloques(cuerpo, graficas).map((p, i) => (
              <div
                key={i}
                className={cn(i > 0 && "mt-2", animar && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:fill-mode-both motion-safe:duration-500")}
                style={animar ? { animationDelay: `${i * 260}ms` } : undefined}
              >
                {"grafica" in p ? <GraficaChat grafica={p.grafica} /> : <TextoSeguro texto={p.texto} />}
              </div>
            ))}
        {!esUsuario && onOpcion && opciones.length > 0 && (
          <div
            className={cn("mt-3 flex flex-wrap gap-2", animar && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:fill-mode-both")}
            style={animar ? { animationDelay: `${bloques(cuerpo, graficas).length * 260}ms` } : undefined}
            aria-label="Respuestas rápidas"
          >
            {opciones.map((o, i) => (
              <button
                key={o}
                type="button"
                onClick={() => onOpcion(o)}
                className={cn(
                  "min-h-10 rounded-full px-4 py-2 text-[15px] font-semibold transition active:scale-[0.98]",
                  i === 0 ? "bg-navy text-white hover:bg-navy/90" : "bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50"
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
    <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
      <button
        type="button"
        onClick={() => void copiar()}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
      >
        {copiado ? <Check className="h-3.5 w-3.5 text-blue-600" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        {copiado ? "Copiado" : "Copiar"}
      </button>
      <a
        href={enlaceWhatsapp(texto)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
        WhatsApp
      </a>
    </div>
  );
}
