import { AlertTriangle, Info, Siren, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import TextoSeguro from "./texto-seguro";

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
export default function BurbujaMensaje({ autor, texto }: { autor: Autor; texto: string }) {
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
  return (
    <div className={cn("flex items-end gap-2 animate-in fade-in-0 slide-in-from-bottom-1", esUsuario ? "justify-end" : "justify-start")}>
      {!esUsuario && (
        <span className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-sm" aria-hidden>
          <Sparkles className="h-4 w-4" />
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
        {esUsuario ? texto : <TextoSeguro texto={texto} />}
      </div>
    </div>
  );
}
