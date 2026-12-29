import type { PorCita, ResumenConsulta } from "../consulta/tipos";
import type { SituacionCaso } from "./resuelve-lymbika";
import { rutaCirugia, type CirugiaMedico } from "./cirugias-medico";
import { diaJuarez } from "@/lib/dia-juarez";

/**
 * Asistente proactivo del Inicio (27-dic-2026). Reglas fijas, sin modelo y sin alertas inventadas:
 * cada recomendación sale de un dato que ya existe (consultas, citas, casos y sus tareas, cirugías
 * con paquete) y lleva a la pantalla donde se resuelve. Nunca autoriza ni decide nada clínico:
 * cuando algo es del médico, se le pregunta.
 */
export type Recomendacion = {
  id: string;
  texto: string;
  detalle?: string;
  href: string;
  /** «decision» = lo tiene que resolver el médico; «aviso» = para que esté al tanto. */
  tipo: "decision" | "aviso";
};

const PACIENTES = "/dashboard/asistente/pacientes";
const casoHref = (caso: string) => `${PACIENTES}?caso=${caso}`;
const diaCorto = (f: string) => new Date(`${f.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const sumarDias = (hoy: string, n: number) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios.replace("N", String(n)));

export function recomendaciones(d: {
  hoy: string;
  consultas: ResumenConsulta[];
  porCita: PorCita | null;
  /** Médico por cita (especialista o cirujano): sus citas son valoraciones. */
  esPorCita: boolean;
  casos: SituacionCaso[];
  cirugias: CirugiaMedico[];
}): Recomendacion[] {
  const { hoy, consultas, porCita, esPorCita, casos, cirugias } = d;
  const r: Recomendacion[] = [];

  // ── Lo que decide el médico ────────────────────────────────────────────────
  for (const c of cirugias) {
    if (c.porConfirmar) r.push({ id: `qx-confirmar-${c.caso}`, tipo: "decision", texto: `¿Ya se realizó la cirugía de ${c.paciente}?`, detalle: `Estaba programada para el ${diaCorto(c.fecha!)}.`, href: rutaCirugia(c.caso) });
    else if (c.momento === "preparacion" && c.preparada && !c.autorizada)
      r.push({ id: `qx-autorizar-${c.caso}`, tipo: "decision", texto: `La cirugía de ${c.paciente} está lista para tu autorización`, detalle: "Preparación administrativa completa.", href: rutaCirugia(c.caso) });
    else if (c.momento === "preparacion") {
      const revisar = c.pendientes.filter((p) => /: Recibido$/i.test(p)).map((p) => p.replace(/: Recibido$/i, ""));
      if (revisar.length)
        r.push({ id: `qx-revisar-${c.caso}`, tipo: "decision", texto: revisar.length === 1 ? `Falta revisar ${revisar[0]} antes de la cirugía` : `Faltan ${revisar.length} estudios por revisar antes de la cirugía`, detalle: c.paciente, href: rutaCirugia(c.caso) });
    }
  }
  const sinTerminar = consultas.filter((c) => c.estado === "borrador" && c.fecha.slice(0, 10) < hoy && (c.pacienteNombre?.trim() || c.diagnostico?.trim()));
  if (sinTerminar.length)
    r.push({ id: "consultas-sin-terminar", tipo: "decision", texto: plural(sinTerminar.length, `La consulta de ${sinTerminar[0].pacienteNombre?.trim() || "un paciente"} quedó sin terminar`, "N consultas quedaron sin terminar"), href: `/dashboard/asistente/consulta?id=${sinTerminar[0].documentId}` });
  const decidiendo = porCita?.embudo.decidiendo ?? 0;
  if (decidiendo) r.push({ id: "decidiendo", tipo: "decision", texto: plural(decidiendo, "Un paciente decide su cirugía", "N pacientes deciden su cirugía"), detalle: "Ve qué sigue con cada uno.", href: PACIENTES });

  // ── Para que esté al tanto (lo lleva Lymbika o el paciente) ─────────────────
  const valoraciones = porCita?.embudo.valoracion ?? 0;
  if (valoraciones)
    r.push({ id: "valoraciones", tipo: "aviso", texto: esPorCita ? plural(valoraciones, "Tienes una valoración en los próximos 14 días", "Tienes N valoraciones en los próximos 14 días") : plural(valoraciones, "Tienes una cita en los próximos 14 días", "Tienes N citas en los próximos 14 días"), href: "/dashboard/asistente/agenda" });
  const limite = sumarDias(hoy, 3);
  for (const s of casos) {
    const revision = s.encargos.find((e) => e.estado !== "listo" && /^Dar seguimiento/i.test(e.que) && e.para && e.para.slice(0, 10) <= limite);
    if (revision) r.push({ id: `seg-${s.caso}`, tipo: "aviso", texto: `${s.paciente} tiene pendiente su revisión`, detalle: `${revision.para!.slice(0, 10) < hoy ? "Se pasó del" : "Para el"} ${diaCorto(revision.para!)}.`, href: casoHref(s.caso) });
    // Lo detenido o atrasado del equipo ya sale en «Lo que Lymbika resuelve por ti»: no se repite aquí.
    if (s.cotizacion?.estado === "presentada") r.push({ id: `cot-${s.caso}`, tipo: "aviso", texto: `Lymbika presentó la cotización a ${s.paciente}`, detalle: "Esperando su decisión.", href: casoHref(s.caso) });
    if (s.cirugia && !s.cirugia.confirmada && (diaJuarez(s.cirugia.fecha) ?? "") >= hoy) r.push({ id: `qxconf-${s.caso}`, tipo: "aviso", texto: `Falta confirmar la cirugía de ${s.paciente}`, detalle: `Programada para el ${diaCorto(s.cirugia.fecha)}; la confirma Lymbika.`, href: casoHref(s.caso) });
  }
  const enFarmacia = consultas.filter((c) => c.pedidoEstado === "pendiente");
  if (enFarmacia.length) r.push({ id: "farmacia", tipo: "aviso", texto: plural(enFarmacia.length, `La receta de ${enFarmacia[0].pacienteNombre?.trim() || "tu paciente"} está en farmacia`, "N recetas esperan en farmacia"), detalle: "El paciente aún no pasa por ella.", href: `/dashboard/asistente/consulta?id=${enFarmacia[0].documentId}` });

  // Primero lo del médico; sin repetir el mismo caso dos veces seguidas en avisos.
  return [...r.filter((x) => x.tipo === "decision"), ...r.filter((x) => x.tipo === "aviso")];
}
