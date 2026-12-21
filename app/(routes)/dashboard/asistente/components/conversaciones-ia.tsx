import { ArrowLeft, MessageSquare, ShieldCheck, SquarePen } from "lucide-react";
import { cn } from "@/lib/utils";
import OrbeIA from "./orbe-ia";

export type ConversacionArchivada = { id: string; titulo: string; hora: string };

/**
 * Barra lateral de Lymbika IA (pantalla completa): nueva conversación, las de
 * hoy y la promesa de privacidad. Las conversaciones viven solo en esta
 * pestaña (sessionStorage, por id de usuario) y se borran al cerrar sesión.
 */
export default function ConversacionesIA({
  actualTitulo,
  archivo,
  deshabilitado,
  onNueva,
  onAbrir,
  onSalir,
  className,
}: {
  actualTitulo: string | null;
  archivo: ConversacionArchivada[];
  deshabilitado: boolean;
  onNueva: () => void;
  onAbrir: (id: string) => void;
  onSalir: () => void;
  className?: string;
}) {
  return (
    <aside aria-label="Conversaciones" className={cn("flex w-72 shrink-0 flex-col bg-gradient-to-b from-white via-[#F7FAFF] to-[#EEF6E6] text-navy ring-1 ring-[#E3EAF7]", className)}>
      <div className="flex items-center gap-2.5 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <OrbeIA tamano="sm" />
        <div className="leading-tight">
          <p className="font-[family-name:var(--font-titulo)] text-[18px] font-bold tracking-tight">Lymbika IA</p>
          <p className="text-xs text-slate-500">Coordinación clínica</p>
        </div>
      </div>
      <div className="px-3">
        <button
          type="button"
          onClick={onNueva}
          disabled={deshabilitado}
          className="flex h-11 w-full items-center gap-2 rounded-xl bg-[#2F6BFF] px-3 text-[15px] font-semibold text-white shadow-sm transition hover:bg-[#245AE0] disabled:opacity-50"
        >
          <SquarePen className="h-4 w-4" aria-hidden /> Nueva conversación
        </button>
      </div>
      <nav className="mt-4 min-h-0 flex-1 overflow-y-auto px-3" aria-label="Conversaciones de hoy">
        <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Hoy</p>
        <ul className="space-y-0.5">
          {actualTitulo && (
            <li>
              <span className="flex items-center gap-2 rounded-lg bg-[#E6EEFF] px-2.5 py-2 text-sm font-semibold text-[#1F4FD1] shadow-[inset_3px_0_0_#c8d630]" aria-current="true">
                <MessageSquare className="h-4 w-4 shrink-0 text-[#2F6BFF]" aria-hidden />
                <span className="truncate">{actualTitulo}</span>
              </span>
            </li>
          )}
          {archivo.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onAbrir(c.id)}
                disabled={deshabilitado}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-slate-700 transition hover:bg-white hover:shadow-sm disabled:opacity-50"
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{c.titulo}</span>
                <span className="shrink-0 text-xs text-slate-400">{c.hora}</span>
              </button>
            </li>
          ))}
          {!actualTitulo && !archivo.length && <li className="px-2.5 py-2 text-sm text-slate-500">Aún no hay conversaciones hoy.</li>}
        </ul>
      </nav>
      <div className="space-y-2 border-t border-[#E3EAF7] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="flex items-start gap-2 px-1 text-xs leading-snug text-slate-500">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          Solo en esta sesión: se borran al cerrar sesión. Nada se guarda en el sistema hasta que lo apruebas. No diagnostica ni indica tratamientos.
        </p>
        <button type="button" onClick={onSalir} className="flex h-10 w-full items-center gap-2 rounded-xl px-2.5 text-sm font-semibold text-[#1F4FD1] hover:bg-white">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Volver a Mi trabajo
        </button>
      </div>
    </aside>
  );
}
