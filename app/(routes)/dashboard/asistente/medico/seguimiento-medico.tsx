import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { CitaDelDia } from "../consulta/tipos";
import type { SituacionCaso } from "./resuelve-lymbika";
import { queSigue, rutaCirugia, type CirugiaMedico } from "./cirugias-medico";

/**
 * Seguimiento del médico (27-dic-2026), arriba de «Mis pacientes», y «Lo que viene» de su Agenda.
 * Solo con lo que ya existe: revisiones que el equipo tiene programadas (tareas «Dar seguimiento»),
 * sus cirugías con paquete y sus citas. No toca la vista de casos, que comparte con el equipo.
 */

const ZONA = "America/Ciudad_Juarez";
const dia = (f: string) => new Date(f.length === 10 ? `${f}T12:00:00Z` : f).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: f.length === 10 ? "UTC" : ZONA });
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
const tarjeta = "divide-y divide-slate-100 overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-slate-200/70";

type Fila = { clave: string; cuando: string; orden: string; titulo: string; detalle: string; href: string };

function revisiones(casos: SituacionCaso[]): Fila[] {
  return casos.flatMap((s) =>
    s.encargos
      .filter((e) => e.estado !== "listo" && /^Dar seguimiento/i.test(e.que))
      .map((e) => ({
        clave: `seg-${s.caso}-${e.que}`,
        cuando: e.para ? dia(e.para.slice(0, 10)) : "Sin fecha",
        orden: e.para?.slice(0, 10) ?? "9999",
        titulo: s.paciente,
        detalle: `Revisión · ${e.que.replace(/^Dar seguimiento:?\s*/i, "") || "seguimiento"}${e.atrasado ? " · atrasada" : ""}`,
        href: `/dashboard/asistente/pacientes?caso=${s.caso}`,
      })),
  );
}

export function SeguimientoMedico({ casos, cirugias }: { casos: SituacionCaso[]; cirugias: CirugiaMedico[] }) {
  const filas = revisiones(casos).sort((a, b) => a.orden.localeCompare(b.orden));
  if (!filas.length && !cirugias.length) return null;
  return (
    <section id="seguimiento" aria-labelledby="seguimiento-t" className="space-y-5">
      {cirugias.length > 0 && (
        <div>
          <h2 className="mb-3 px-1 text-[13px] font-semibold text-slate-500">Cirugías</h2>
          <ul className={tarjeta}>
            {cirugias.map((c) => (
              <li key={c.caso}>
                <Link href={rutaCirugia(c.caso)} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/80 sm:px-5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-[#102443]">{c.paciente}</span>
                    <span className="block truncate text-xs text-slate-500">{[c.procedimiento, c.hospital].filter(Boolean).join(" · ")}</span>
                    <span className="block truncate text-xs font-medium text-[#2459E8]">{queSigue(c)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {filas.length > 0 && (
        <div>
          <h2 id="seguimiento-t" className="mb-3 px-1 text-[13px] font-semibold text-slate-500">Seguimiento</h2>
          <Lista filas={filas} />
        </div>
      )}
    </section>
  );
}

function Lista({ filas }: { filas: Fila[] }) {
  return (
    <ul className={tarjeta}>
      {filas.map((f) => (
        <li key={f.clave}>
          <Link href={f.href} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50/80 sm:px-5">
            <span className="w-24 shrink-0 text-[13px] font-semibold tabular-nums first-letter:uppercase text-[#102443] sm:w-28">{f.cuando}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] text-[#102443]">{f.titulo}</span>
              <span className="block truncate text-xs text-slate-500">{f.detalle}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Agenda: citas, cirugías programadas y revisiones, en orden; solo de hoy en adelante. */
export function LoQueViene({ citas, cirugias, casos, hoy, porCita }: { citas: CitaDelDia[]; cirugias: CirugiaMedico[]; casos: SituacionCaso[]; hoy: string; porCita: boolean }) {
  // El médico por cita ya ve sus valoraciones en «Tus valoraciones»: aquí solo cirugías y revisiones.
  const deCitas: Fila[] = (porCita ? [] : citas)
    .filter((c, i, xs) => xs.findIndex((x) => x.caso === c.caso && x.inicio === c.inicio) === i)
    .map((c) => ({ clave: `cita-${c.caso}-${c.inicio}`, cuando: `${dia(c.inicio)} ${hora(c.inicio)}`, orden: c.inicio, titulo: c.paciente ?? c.folio ?? "Paciente", detalle: `${porCita ? "Valoración" : "Consulta"}${c.confirmada ? " · confirmó" : " · por confirmar"}`, href: `/dashboard/asistente/pacientes?caso=${c.caso}` }));
  const deCirugias: Fila[] = cirugias
    .filter((c) => c.fecha && c.fecha >= hoy && c.momento !== "posoperatorio")
    .map((c) => ({ clave: `qx-${c.caso}`, cuando: dia(c.fecha!), orden: `${c.fecha}T00:00`, titulo: c.paciente, detalle: `Cirugía${c.hospital ? ` · ${c.hospital}` : ""}${c.confirmada ? "" : " · por confirmar"}`, href: rutaCirugia(c.caso) }));
  const deRevisiones = revisiones(casos).filter((f) => f.orden >= hoy && f.orden !== "9999");
  const filas = [...deCitas, ...deCirugias, ...deRevisiones].filter((f) => f.orden.slice(0, 10) >= hoy).sort((a, b) => a.orden.localeCompare(b.orden)).slice(0, 8);
  if (!filas.length) return null;
  return (
    <section aria-labelledby="viene" className="space-y-3">
      <h2 id="viene" className="px-1 text-[13px] font-semibold text-slate-500">Lo que viene</h2>
      <Lista filas={filas} />
    </section>
  );
}
