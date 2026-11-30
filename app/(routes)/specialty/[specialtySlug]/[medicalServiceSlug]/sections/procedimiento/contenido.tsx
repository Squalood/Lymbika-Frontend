import { Check } from "lucide-react";
import type { ProcedimientoType } from "@/types/clinic";
import ClinicSection from "@/components/features/clinics/clinic-section";

/** "¿Es para mí?": casos en los que aplica el procedimiento. */
export function ParaQuien({ servicio, titulo, nota }: { servicio: ProcedimientoType; titulo: string; nota: string }) {
  const lista = (servicio.paraQuien ?? []).filter((x) => x.text);
  if (lista.length === 0) return null;

  return (
    <ClinicSection titulo={titulo}>
      <div className="rounded-3xl border bg-white p-4 shadow-sm md:p-6">
        <ul>
          {lista.map((x) => (
            <li key={x.id} className="mt-2 flex items-start gap-2.5 text-[14.5px] leading-snug first:mt-0">
              <Check className="mt-0.5 size-[18px] shrink-0 text-primary" strokeWidth={2.6} aria-hidden />
              {x.text}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">{nota}</p>
      </div>
    </ClinicSection>
  );
}

/** "Cómo funciona": pasos numerados. */
export function ComoFunciona({ servicio, titulo }: { servicio: ProcedimientoType; titulo: string }) {
  const pasos = (servicio.pasos ?? []).filter((p) => p.titulo);
  if (pasos.length === 0) return null;

  return (
    <ClinicSection titulo={titulo}>
      <ol className="rounded-3xl border bg-white px-4 py-1.5 shadow-sm md:grid md:grid-cols-4 md:gap-4 md:p-5">
        {pasos.map((p, i) => (
          <li key={p.id} className="flex items-start gap-3 border-b py-2.5 last:border-0 md:flex-col md:border-0 md:py-0">
            <span className="grid size-[26px] shrink-0 place-items-center rounded-lg bg-primary/10 text-[13px] font-extrabold text-primary">
              {i + 1}
            </span>
            <span className="flex flex-col leading-snug">
              <b className="text-[15px] font-bold text-navy">{p.titulo}</b>
              {p.descripcion && <small className="text-[13px] text-muted-foreground">{p.descripcion}</small>}
            </span>
          </li>
        ))}
      </ol>
    </ClinicSection>
  );
}
