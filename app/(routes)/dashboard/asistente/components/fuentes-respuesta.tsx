import { ChevronDown, Search } from "lucide-react";
import { sinFolio } from "./sin-folio";

/**
 * Debajo de cada respuesta: qué revisó Lymbika IA para contestar (los pasos que
 * se vieron en vivo mientras trabajaba). Da confianza sin ruido: plegado por
 * defecto, y sin folios ni ids aunque el paso los traiga.
 */
export default function FuentesRespuesta({ pasos }: { pasos?: string[] }) {
  const limpios = [...new Set((pasos ?? []).map((p) => sinFolio(p).trim()).filter(Boolean))];
  if (!limpios.length) return null;
  return (
    <details className="group ml-11 w-fit max-w-[calc(100%-2.75rem)] text-sm [&_summary::-webkit-details-marker]:hidden">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full bg-white px-3 py-1 text-slate-600 ring-1 ring-slate-200 hover:text-slate-900">
        <Search className="h-3.5 w-3.5" aria-hidden />
        Revisó {limpios.length === 1 ? "1 fuente" : `${limpios.length} fuentes`}
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ol className="mt-2 space-y-1 border-l-2 border-navy/15 pl-3 text-slate-600">
        {limpios.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ol>
    </details>
  );
}
