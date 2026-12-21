import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import OrbeIA from "./orbe-ia";

/** Cookie de pantalla (sin datos): la última pestaña elegida, para que recargar no te cambie de lugar. */
export const COOKIE_VISTA = "asistente_vista";

/**
 * Las dos caras de la pantalla, como una app: Lymbika IA (principal) y Mi trabajo.
 * Fija arriba al desplazarse, con el número de pendientes por hacer.
 */
export default function PestanasPrincipales({
  vista,
  porHacer,
  pensando,
  onCambiar,
}: {
  vista: "ia" | "trabajo";
  porHacer: number;
  pensando: boolean;
  onCambiar: (v: "ia" | "trabajo") => void;
}) {
  const base = "flex h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-semibold transition sm:flex-none sm:px-5";
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-4 bg-slate-50/90 px-4 py-2 backdrop-blur sm:mx-0 sm:px-0">
      <nav aria-label="Secciones" className="mx-auto flex w-full max-w-md gap-1 sm:w-fit rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-200">
        <button type="button" onClick={() => onCambiar("ia")} aria-current={vista === "ia" ? "page" : undefined} className={cn(base, vista === "ia" ? "bg-[#2F6BFF] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100")}>
          <OrbeIA activo={pensando} tamano="sm" className="!h-6 !w-6" />
          Lymbika IA
        </button>
        <button type="button" onClick={() => onCambiar("trabajo")} aria-current={vista === "trabajo" ? "page" : undefined} className={cn(base, vista === "trabajo" ? "bg-[#2F6BFF] text-white shadow-sm" : "text-slate-600 hover:bg-slate-100")}>
          <Inbox className="h-4 w-4" aria-hidden />
          Mi trabajo
          {porHacer > 0 && (
            <span className={cn("min-w-6 rounded-full px-1.5 text-center text-xs font-bold leading-6", vista === "trabajo" ? "bg-white/20" : "bg-[#c8d630] text-navy")}>{porHacer}</span>
          )}
        </button>
      </nav>
    </div>
  );
}
