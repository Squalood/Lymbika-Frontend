import { Plus } from "lucide-react";
import type { FaqItemType } from "@/types/faq";

/**
 * FAQ de la ficha de clínica (diseño nuevo): cada pregunta es una tarjeta que
 * se abre. Usa <details> nativo, así que es server component sin JS y las
 * respuestas van en el HTML para Google.
 */
export default function ClinicFaq({ preguntas }: { preguntas: FaqItemType[] }) {
  if (preguntas.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {preguntas.map((f) => (
        <details key={f.id} className="group rounded-3xl border bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 font-semibold text-navy [&::-webkit-details-marker]:hidden">
            {f.question}
            <Plus className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45" aria-hidden />
          </summary>
          <p className="px-4 pb-4 text-[15px] leading-relaxed text-muted-foreground">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
