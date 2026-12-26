"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import type { DiaDoctor, PorCita, ResumenConsulta } from "../consulta/tipos";
import { COLOR } from "./marca";
import { loQueSigue } from "./lo-que-sigue";
import { rutaNuevaConsulta } from "./nueva-consulta";

/** «Lo que sigue»: citas («Empezar» abre la consulta con el paciente) y pendientes reales. `max` = Inicio. */
export default function ListaQueSigue({
  hoy,
  porCita,
  consultas,
  dia,
  citasPorCita,
  max,
}: {
  hoy: string;
  porCita: boolean;
  consultas: ResumenConsulta[];
  dia: DiaDoctor | null;
  citasPorCita: PorCita | null;
  max?: number;
}) {
  const router = useRouter();
  const sigue = loQueSigue({ hoy, porCita, consultas, dia, citasPorCita });
  const visibles = max ? sigue.slice(0, max) : sigue;
  if (!visibles.length) {
    return <p className="rounded-[1.4rem] bg-white px-4 py-4 text-sm text-slate-500 ring-1 ring-slate-200/70 sm:px-5">Nada pendiente por ahora. Tus citas y lo que espere algo de ti aparecen aquí.</p>;
  }
  return (
    <ul className="overflow-hidden rounded-[1.4rem] bg-white shadow-[0_18px_40px_-30px_rgba(16,36,67,0.35)] ring-1 ring-slate-200/70">
      {visibles.map((x, i) => (
        <li key={x.clave} className={i ? "border-t border-slate-100" : ""}>
          {x.tipo === "cita" ? (
            <div className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
              <span className="w-24 shrink-0 text-sm font-semibold tabular-nums text-[#102443] first-letter:uppercase sm:w-32">{x.cuando}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-[#102443]">{x.cita.paciente ?? x.cita.folio ?? "Paciente"}</span>
                <span className="block text-xs text-slate-400">{x.primera ? "Próxima consulta" : "Consulta"}{x.cita.confirmada ? " · confirmó" : ""}</span>
              </span>
              <button type="button" onClick={() => router.push(rutaNuevaConsulta({ paciente: { nombre: x.cita.paciente, telefono: x.cita.telefono, caso: x.cita.caso } }))} className="h-10 shrink-0 rounded-xl px-4 text-[13px] font-semibold text-white" style={{ background: COLOR.azul }}>
                Empezar
              </button>
            </div>
          ) : (
            <Link href={x.ir} className="flex items-center gap-4 px-4 py-3.5 transition hover:bg-slate-50/80 sm:px-5">
              <span className="flex w-24 shrink-0 items-center gap-2 text-xs font-medium text-amber-700 sm:w-32">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden /> Pendiente
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] text-[#102443]">{x.t}</span>
                <span className="block text-xs text-slate-400">{x.d}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
