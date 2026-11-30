import { Check } from "lucide-react";
import type { ClinicaNuevaType } from "@/types/clinic";
import ClinicSection from "@/components/features/clinics/clinic-section";

/** "Además, te ayudamos con": los `features` de la clínica (título + descripción). */
export default function Ayuda({ clinica, titulo }: { clinica: ClinicaNuevaType; titulo: string }) {
  const lista = (clinica.features ?? []).filter((f) => f.title);
  if (lista.length === 0) return null;

  return (
    <ClinicSection titulo={titulo}>
      <ul className="rounded-3xl border bg-white px-4 py-1 shadow-sm md:grid md:grid-cols-3 md:gap-6 md:p-6">
        {lista.map((f) => (
          <li key={f.id} className="flex gap-3 border-b py-3.5 last:border-0 md:border-0 md:py-0">
            <Check className="mt-0.5 size-[18px] shrink-0 text-primary" strokeWidth={2.6} aria-hidden />
            <span className="flex flex-col leading-snug">
              <b className="text-[15px] font-bold text-navy">{f.title}</b>
              {f.description && <small className="mt-0.5 text-[13px] text-muted-foreground">{f.description}</small>}
            </span>
          </li>
        ))}
      </ul>
    </ClinicSection>
  );
}
