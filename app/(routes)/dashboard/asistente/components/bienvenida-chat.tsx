import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import OrbeIA from "./orbe-ia";
import { CATEGORIAS, type Accion } from "./acciones-rapidas";

/**
 * Chat vacío: el agente saluda y ofrece cuatro cosas que puede hacer ya, como
 * tarjetas grandes (lo primero que se toca en el teléfono). Son los mismos
 * atajos de siempre (`accionesRapidas`); el resto sigue en "Más atajos".
 */
export default function BienvenidaChat({
  nombre,
  acciones,
  deshabilitado,
  onAccion,
  amplio = false,
}: {
  nombre: string | null;
  /** Pantalla completa (Lymbika IA): saludo grande y atajos en dos columnas. */
  amplio?: boolean;
  acciones: Accion[];
  deshabilitado: boolean;
  onAccion: (a: Accion) => void;
}) {
  return (
    <div className={cn("flex flex-col items-center px-1 pb-2 text-center", amplio ? "pt-[8vh]" : "pt-4", " motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95")}>
      <OrbeIA tamano={amplio ? "xl" : "lg"} />
      <h3 className={cn("mt-3 font-bold tracking-tight text-slate-900", amplio ? "text-2xl sm:text-3xl" : "text-xl")}>{nombre ? `¿En qué te ayudo, ${nombre}?` : "¿En qué te ayudo?"}</h3>
      <p className={cn("mt-1 text-[15px] text-slate-500", amplio ? "max-w-md" : "max-w-xs")}>Pídemelo como a un compañero. Nada se guarda hasta que tú lo apruebas.</p>
      <div className={cn("mt-5 grid w-full gap-2", amplio && "mt-8 sm:grid-cols-2")}>
        {acciones.slice(0, 4).map((a, i) => (
          <button
            key={a.etiqueta}
            type="button"
            onClick={() => onAccion(a)}
            disabled={deshabilitado && !a.plantilla}
            style={{ animationDelay: `${120 + i * 70}ms` }}
            className="group flex min-h-14 items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-navy/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] disabled:opacity-50 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:fill-mode-both"
          >
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", a.categoria === "whatsapp" ? CATEGORIAS.whatsapp.ficha : "bg-navy/[0.07] text-navy")} aria-hidden>
              <a.icono className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-slate-900">{a.etiqueta}</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-navy" aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
