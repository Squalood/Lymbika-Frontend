import { verCaso } from "../paquetes/acciones";
import type { VistaCaso } from "../paquetes/tipos";
import { momentoDe, type Momento } from "../cirugia/[caso]/plan-quirurgico";
import type { SituacionCaso } from "./resuelve-lymbika";
import { diaJuarez } from "@/lib/dia-juarez";

/**
 * Las cirugías del médico con paquete (27-dic-2026), para Inicio, Pacientes y Agenda: en qué
 * momento va cada una y qué falta, leído del caso (`GET /paquetes-cirugia/caso/:id`), sin
 * suponer nada. Un caso sin paquete, o con los paquetes pausados, simplemente no aparece.
 */
export type CirugiaMedico = {
  caso: string;
  folio: string | null;
  paciente: string;
  procedimiento: string | null;
  hospital: string | null;
  momento: Momento;
  preparada: boolean;
  autorizada: boolean;
  pendientes: string[];
  /** Requisitos que faltan, con quién los tiene (nombre de pila del equipo o nadie todavía). */
  faltan: Array<{ nombre: string; quien: string | null }>;
  /** Fecha programada (si el equipo la puso) y si ya está confirmada. */
  fecha: string | null;
  confirmada: boolean;
  /** La fecha programada ya pasó y nadie capturó que se operó. */
  porConfirmar: boolean;
};

const MAX = 10;

export async function cirugiasDelMedico(casos: SituacionCaso[], hoy: string): Promise<CirugiaMedico[]> {
  const vistas = await Promise.all(casos.slice(0, MAX).map((s) => verCaso(s.caso).then((r) => (r.ok ? { s, v: r.data } : null), () => null)));
  return deVistas(vistas, hoy);
}

/** Las mismas cirugías, con las vistas que ya trajo la lectura única de Inicio (sin otra petición por caso). */
export function cirugiasDeVistas(casos: SituacionCaso[], vistas: Array<{ caso: string; vista: VistaCaso | null }>, hoy: string): CirugiaMedico[] {
  const porCaso = new Map(vistas.map((x) => [x.caso, x.vista]));
  return deVistas(casos.slice(0, MAX).map((s) => { const v = porCaso.get(s.caso); return v ? { s, v } : null; }), hoy);
}

function deVistas(vistas: Array<{ s: SituacionCaso; v: VistaCaso } | null>, hoy: string): CirugiaMedico[] {
  return vistas
    .filter((x): x is NonNullable<typeof x> => Boolean(x?.v?.paquete))
    .map(({ s, v }) => {
      const momento = momentoDe(v);
      const fecha = diaJuarez(s.cirugia?.fecha);
      return {
        caso: v.caso.documentId,
        folio: v.caso.folio,
        paciente: v.caso.paciente,
        procedimiento: v.paquete?.cirugia ?? v.paquete?.nombre ?? null,
        hospital: v.hospital?.nombre ?? null,
        momento,
        preparada: Boolean(v.preparacion?.completa),
        autorizada: Boolean(v.autorizacionClinica ?? v.listo),
        pendientes: v.preparacion?.pendientes ?? [],
        faltan: (v.requisitos ?? [])
          .filter((r) => r.estado === "falta" && r.aplica !== "no")
          .map((r) => ({ nombre: r.nombre, quien: r.responsable?.nombre?.split(/\s+/)[0] ?? null })),
        fecha,
        confirmada: Boolean(s.cirugia?.confirmada),
        porConfirmar: momento !== "posoperatorio" && Boolean(fecha && fecha < hoy),
      };
    });
}

/** Una línea con lo que sigue en una cirugía, en palabras del cirujano. */
export function queSigue(c: CirugiaMedico): string {
  if (c.porConfirmar) return "Pasó la fecha programada: confirma si se realizó";
  if (c.momento === "posoperatorio") return "Después de la cirugía: egreso y seguimiento";
  if (c.autorizada) return c.fecha ? `Autorizada · programada${c.confirmada ? "" : " por confirmar"}` : "Autorizada · falta fecha";
  if (c.preparada) return "Preparación completa: falta tu autorización";
  const n = c.pendientes.length;
  if (!n) return "En preparación";
  const p = c.pendientes[0].replace(/: Falta$/, "").replace(/^Falta /, "");
  return `Falta ${p.charAt(0).toLowerCase()}${p.slice(1)}${n > 1 ? ` y ${n - 1} más` : ""}`;
}

export const rutaCirugia = (caso: string) => `/dashboard/asistente/cirugia/${caso}`;

/**
 * La cirugía que sigue (28-dic-2026, Inicio del cirujano): la próxima con fecha de hoy en adelante;
 * si ninguna tiene fecha, la primera en preparación. Las de después de operar no cuentan.
 */
export function proximaCirugia(cirugias: CirugiaMedico[], hoy: string): CirugiaMedico | null {
  const vivas = cirugias.filter((c) => c.momento !== "posoperatorio" && !c.porConfirmar);
  const conFecha = vivas.filter((c) => c.fecha && c.fecha >= hoy).sort((a, b) => (a.fecha! < b.fecha! ? -1 : 1));
  return conFecha[0] ?? vivas.find((c) => !c.fecha) ?? null;
}
