import type { SituacionCaso } from "./resuelve-lymbika";

/**
 * «Lo que Lymbika hizo por mí» (27-dic-2026): solo encargos que el equipo terminó (tarea «hecha»)
 * en los casos del médico, más cotizaciones presentadas y cirugías confirmadas. Se cuenta por el
 * título de la tarea, que fija el backend (`NECESIDADES` de coordinar.ts). No incluye lo que hizo
 * el médico (consultas, recetas, documentos) ni calcula tiempo ahorrado.
 * Ventana: la de `GET /consultas/doctor/casos` (últimos 120 días).
 */
export type Logro = { clave: string; n: number; uno: string; varios: string };

const REGLAS: Array<{ clave: string; uno: string; varios: string; titulo: RegExp }> = [
  { clave: "citas", uno: "cita coordinada", varios: "citas coordinadas", titulo: /^(Agendar|Confirmar disponibilidad)/i },
  { clave: "estudios", uno: "estudio gestionado", varios: "estudios gestionados", titulo: /^(Recuperar estudio|Programar laboratorio|Programar estudio de imagen)/i },
  { clave: "referencias", uno: "referencia enviada", varios: "referencias enviadas", titulo: /^(Referencia a especialista|Valoración especializada)/i },
  { clave: "seguimientos", uno: "seguimiento realizado", varios: "seguimientos realizados", titulo: /^Dar seguimiento/i },
  { clave: "farmacia", uno: "receta surtida y entregada", varios: "recetas surtidas y entregadas", titulo: /^Surtir y entregar/i },
];
const COTIZACION = /^(Preparar cotización|Cotización hospitalaria|Cotizar materiales)/i;
const CIRUGIA = /^Coordinar cirugía/i;

export function loQueHizoLymbika(casos: SituacionCaso[]): Logro[] {
  const hechos = casos.flatMap((c) => c.encargos.filter((e) => e.estado === "listo").map((e) => ({ caso: c.caso, que: e.que })));
  const logros: Logro[] = REGLAS.map((r) => ({ clave: r.clave, uno: r.uno, varios: r.varios, n: hechos.filter((h) => r.titulo.test(h.que)).length }));
  // Por paciente: una cotización o una cirugía cuenta una vez aunque haya varias tareas.
  const cotizados = new Set([...hechos.filter((h) => COTIZACION.test(h.que)).map((h) => h.caso), ...casos.filter((c) => c.cotizacion?.estado === "presentada").map((c) => c.caso)]);
  const cirugias = new Set([...hechos.filter((h) => CIRUGIA.test(h.que)).map((h) => h.caso), ...casos.filter((c) => c.cirugia?.confirmada).map((c) => c.caso)]);
  logros.splice(2, 0, { clave: "cotizaciones", uno: "paciente con cotización preparada", varios: "pacientes con cotización preparada", n: cotizados.size });
  logros.push({ clave: "cirugias", uno: "cirugía coordinada", varios: "cirugías coordinadas", n: cirugias.size });
  return logros.filter((l) => l.n > 0);
}
