import { Check, Loader2 } from "lucide-react";
import OrbeIA from "./orbe-ia";

/**
 * Lo que el agente va haciendo, paso por paso, mientras responde. Los pasos son
 * las etapas que ya reporta el servicio (`/api/agente/progreso`); aquí solo se
 * acumulan para que se vea el recorrido y no un "Pensando…" que no dice nada.
 */
export default function AgenteTrabajando({ pasos }: { pasos: string[] }) {
  const lista = pasos.length ? pasos : ["Leyendo tu mensaje"];
  return (
    <div role="status" className="flex items-start gap-2.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2">
      <OrbeIA activo tamano="sm" className="mt-0.5" />
      <div className="min-w-0 max-w-[calc(100%-2.625rem)] rounded-3xl rounded-tl-lg bg-white px-4 py-3 shadow-sm ring-1 ring-slate-200/80">
        <p className="bg-gradient-to-r from-navy via-blue-600 to-navy bg-[length:200%_100%] bg-clip-text text-[15px] font-semibold text-transparent motion-safe:animate-pulse">
          Trabajando en ello…
        </p>
        <ol className="mt-2 space-y-1.5">
          {lista.map((p, i) => {
            const actual = i === lista.length - 1;
            return (
              <li key={`${i}-${p}`} className="flex items-start gap-2 text-sm motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-left-1">
                {actual ? (
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 motion-safe:animate-spin" aria-hidden />
                ) : (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-navy" aria-hidden />
                )}
                <span className={actual ? "text-slate-900" : "text-slate-500"}>{p}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
