import type { CitaDelDia, DiaDoctor, PorCita, ResumenConsulta } from "../consulta/tipos";

/**
 * «Lo que sigue» del médico (26-dic-2026): sus citas y lo que de verdad espera algo de él, en
 * un solo orden. Inicio muestra las 3 primeras y «Ver todo» la lista completa
 * (`/dashboard/asistente/pendientes`). Solo con datos reales, como antes «Para hoy».
 */

const ZONA = "America/Ciudad_Juarez";
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
const dia = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: ZONA });
const diaLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date(iso));

export type Siguiente =
  | { tipo: "cita"; clave: string; cuando: string; cita: CitaDelDia; primera: boolean }
  | { tipo: "pendiente"; clave: string; t: string; d: string; ir: string };

export function loQueSigue({
  hoy,
  porCita,
  consultas,
  dia: diaDoc,
  citasPorCita,
}: {
  hoy: string;
  porCita: boolean;
  consultas: ResumenConsulta[];
  dia: DiaDoctor | null;
  citasPorCita: PorCita | null;
}): Siguiente[] {
  const hoyCitas = diaDoc?.citas ?? [];
  const proximas = porCita ? (citasPorCita?.proximas ?? []).filter((c) => diaLocal(c.inicio) !== hoy) : [];
  const citas: Siguiente[] = [
    ...hoyCitas.map((c) => ({ c, cuando: hora(c.inicio) })),
    ...proximas.map((c) => ({ c, cuando: `${dia(c.inicio)} · ${hora(c.inicio)}` })),
  ].map(({ c, cuando }, i) => ({ tipo: "cita", clave: `cita-${c.caso}-${c.inicio}`, cuando, cita: c, primera: i === 0 }));

  const enFarmacia = consultas.filter((c) => c.pedidoEstado === "pendiente");
  const sinTerminar = consultas.filter((c) => c.estado === "borrador" && c.fecha.slice(0, 10) < hoy && (c.pacienteNombre?.trim() || c.diagnostico?.trim()));
  const decidiendo = citasPorCita?.embudo.decidiendo ?? 0;
  const pendientes: Siguiente[] = [
    ...(enFarmacia.length
      ? [{ tipo: "pendiente" as const, clave: "farmacia", t: enFarmacia.length === 1 ? `Receta de ${enFarmacia[0].pacienteNombre?.trim() || "tu paciente"} sin surtir` : `${enFarmacia.length} recetas sin surtir en farmacia`, d: "La farmacia la tiene; el paciente aún no pasa.", ir: `/dashboard/asistente/consulta?id=${enFarmacia[0].documentId}` }]
      : []),
    ...(sinTerminar.length
      ? [{ tipo: "pendiente" as const, clave: "borradores", t: sinTerminar.length === 1 ? `Consulta de ${sinTerminar[0].pacienteNombre?.trim() || "un paciente"} sin terminar` : `${sinTerminar.length} consultas sin terminar`, d: "Quedaron como borrador en días anteriores.", ir: `/dashboard/asistente/consulta?id=${sinTerminar[0].documentId}` }]
      : []),
    ...(porCita && decidiendo
      ? [{ tipo: "pendiente" as const, clave: "decidiendo", t: `${decidiendo} ${decidiendo === 1 ? "paciente decide" : "pacientes deciden"} su cirugía`, d: "El equipo tiene su cotización; ve qué sigue con cada uno.", ir: "/dashboard/asistente/pacientes" }]
      : []),
  ];
  // Primero la cita más cercana, luego lo pendiente y después las demás citas.
  return [...citas.slice(0, 1), ...pendientes, ...citas.slice(1)];
}
