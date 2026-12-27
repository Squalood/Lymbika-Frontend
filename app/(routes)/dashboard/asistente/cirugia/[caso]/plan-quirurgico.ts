/**
 * Asistente quirúrgico (Fase 3, 27-dic-2026, Dr. Parra: «que el cirujano prepare una cirugía desde
 * su consultorio con el menor esfuerzo posible»). Lógica pura, sin modelo: a partir de lo que ya
 * existe (el caso con su paquete autorizado, la consulta, el paquete del cirujano y los encargos al
 * equipo) arma la lista de documentos del momento del paciente, quién resuelve cada cosa y el
 * siguiente paso.
 *
 * Reglas:
 * - Nada clínico se inventa. Lo que solo el médico sabe (diagnóstico, técnica, riesgos, fármacos,
 *   fechas) queda como «‹…›» y un documento con huecos no se puede aprobar.
 * - Sin plantilla institucional autorizada no hay consentimiento ni formato del hospital: «Falta
 *   formato» o «Plantilla pendiente», nunca un borrador que parezca definitivo.
 * - Lo aprobado se guarda en los documentos de la consulta del caso (contrato que ya existe), así
 *   que «aprobado» = hay un documento con ese título.
 */

import type { Consulta, Documento } from "../../consulta/tipos";
import type { SituacionCaso } from "../../medico/resuelve-lymbika";
import type { Ficha, VistaCaso } from "../../paquetes/tipos";

export type Momento = "preparacion" | "dia_de_cirugia" | "posoperatorio";
export type Quien = "medico" | "lymbika" | "hospital" | "direccion_medica";
export type EstadoDoc = "aprobado" | "enviado" | "borrador" | "falta_dato" | "no_disponible" | "no_aplica";
export type Clave =
  | "estudios"
  | "valoracion"
  | "resumen"
  | "presupuesto"
  | "materiales"
  | "proveedores"
  | "documentacion"
  | "indicaciones_hospital"
  | "egreso"
  | "seguimiento";

/** Cómo se delega a Lymbika con lo que ya existe. */
export type Delegar =
  | { via: "conseguir"; claves: string[] }
  | { via: "coordinar"; tipo: "hospital" | "materiales" | "cirugia" | "seguimiento"; detalle: string };

export type ItemPlan = {
  clave: Clave;
  titulo: string;
  /** Documento que se guarda en la consulta al aprobar (null = se resuelve en otra parte del caso). */
  documento: { tipo: Documento["tipo"]; titulo: string } | null;
  estado: EstadoDoc;
  quien: Quien;
  /** Una línea: por qué está así o qué falta. */
  detalle: string;
  /** Lo que solo el médico decide (se muestra como pregunta). */
  decision: string | null;
  delegar: Delegar | null;
  borrador: string | null;
  momento: Momento[];
};

export type Plan = { momento: Momento; items: ItemPlan[]; siguiente: { texto: string; clave: Clave | null } };

export const HUECO = /‹[^›]*›/;
export const QUIEN: Record<Quien, string> = { medico: "Tú", lymbika: "Lymbika", hospital: "El hospital", direccion_medica: "Dirección médica" };
export const MOMENTO: Record<Momento, string> = { preparacion: "Preparando la cirugía", dia_de_cirugia: "Listo para operar", posoperatorio: "Después de la cirugía" };

const hueco = (q: string) => `‹${q}›`;
const linea = (t: string, v: string | null | undefined, falta: string) => `${t}: ${v?.trim() || hueco(falta)}`;
const lista = (xs: string[]) => (xs.length ? xs.map((x) => `- ${x}`).join("\n") : "- " + hueco("ninguno; confirma"));

const ESTADOS_DESPUES = new Set(["in_follow_up", "closed_won"]);

export function momentoDe(v: VistaCaso, situacion: SituacionCaso | null, hoy: string): Momento {
  if (ESTADOS_DESPUES.has(v.caso.estado)) return "posoperatorio";
  if (situacion?.cirugia?.fecha && situacion.cirugia.fecha.slice(0, 10) < hoy) return "posoperatorio";
  if (v.autorizacionClinica ?? v.listo) return "dia_de_cirugia";
  return "preparacion";
}

/** Encargo ya enviado al equipo cuyo título empieza con `prefijo` (y, si se da, contiene `texto`). */
function encargo(s: SituacionCaso | null, prefijo: string, texto?: string) {
  return s?.encargos.find((e) => e.que.startsWith(prefijo) && (!texto || e.que.includes(texto))) ?? null;
}

const docDe = (c: Consulta | null, titulo: string) => (c?.documentos ?? []).find((d) => d.titulo === titulo) ?? null;

export function armarPlan(entrada: { v: VistaCaso; consulta: Consulta | null; ficha: Ficha | null; situacion: SituacionCaso | null; hoy: string }): Plan {
  const { v, consulta, ficha, situacion, hoy } = entrada;
  const momento = momentoDe(v, situacion, hoy);
  const paciente = v.caso.paciente;
  const cirugia = [v.paquete?.cirugia, v.paquete?.nombre].filter(Boolean).join(" · ") || hueco("procedimiento");
  const hospital = v.hospital?.nombre ?? null;
  const encabezado = [
    `Paciente: ${paciente}${v.edad != null ? `, ${v.edad} años` : ""}`,
    `Procedimiento programado: ${cirugia}`,
    linea("Hospital", hospital, "hospital"),
    linea("Diagnóstico", consulta?.diagnostico, "diagnóstico"),
  ].join("\n");
  const pendientes = v.requisitos.filter((r) => r.aplica !== "no" && r.estado !== "revisado" && r.estado !== "no_aplica");
  const items: ItemPlan[] = [];
  const conDoc = (titulo: string, tipo: Documento["tipo"] = "nota") => ({ tipo, titulo });

  // 1. Solicitud de estudios: los del paquete y los de este paciente que aún no se tienen.
  {
    const estudios = pendientes.filter((r) => r.tipo === "estudio" || r.tipo === "protocolo");
    const titulo = "Solicitud de estudios";
    const hecho = docDe(consulta, titulo);
    const faltanFecha = v.requisitos.some((r) => r.aplica === "falta_fecha");
    items.push({
      clave: "estudios",
      titulo,
      documento: conDoc(titulo, "estudios"),
      estado: hecho ? "aprobado" : !estudios.length ? "no_aplica" : "borrador",
      quien: "medico",
      detalle: hecho ? "Guardada en la consulta." : estudios.length ? `${estudios.length} por pedir: ${estudios.map((r) => r.nombre).join(", ")}.` : "No falta ningún estudio del paquete.",
      decision: faltanFecha ? "Falta la fecha de nacimiento: algunos estudios dependen de la edad." : null,
      delegar: estudios.some((r) => r.estado === "falta") ? { via: "conseguir", claves: estudios.filter((r) => r.estado === "falta").map((r) => r.clave) } : null,
      borrador: estudios.length ? `${encabezado}\n\nSolicito:\n${lista(estudios.map((r) => r.nombre))}\n\nIndicación: protocolo preoperatorio.` : null,
      momento: ["preparacion"],
    });
  }

  // 2. Valoración preoperatoria (si el paquete la pide para este paciente).
  {
    const vpo = v.requisitos.find((r) => r.tipo === "valoracion");
    const titulo = "Solicitud de valoración preoperatoria";
    const hecho = docDe(consulta, titulo);
    const aplica = vpo && vpo.aplica !== "no" && vpo.estado !== "no_aplica";
    items.push({
      clave: "valoracion",
      titulo,
      documento: conDoc(titulo),
      estado: hecho ? "aprobado" : !aplica ? "no_aplica" : vpo!.estado === "revisado" ? "aprobado" : "borrador",
      quien: aplica && vpo!.estado !== "falta" ? "lymbika" : "medico",
      detalle: !vpo ? "El paquete no la pide." : !aplica ? (vpo.aplica === "no" ? "No aplica por edad." : "Marcada «No aplica».") : `Estado: ${vpo.estado === "falta" ? "falta" : vpo.estado}.`,
      decision: vpo?.aplica === "falta_fecha" ? "Depende de la edad: falta la fecha de nacimiento." : null,
      delegar: aplica && vpo!.estado === "falta" ? { via: "conseguir", claves: [vpo!.clave] } : null,
      borrador: aplica
        ? `${encabezado}\n\nSolicito valoración preoperatoria para el procedimiento indicado.\n${linea("Antecedentes", consulta?.antecedentes, "antecedentes relevantes")}\n${linea("Alergias", consulta?.alergias, "alergias")}\nMotivo de la valoración: riesgo quirúrgico y anestésico.`
        : null,
      momento: ["preparacion"],
    });
  }

  // 3. Resumen clínico: solo lo que ya está escrito en la consulta.
  {
    const titulo = "Resumen clínico";
    const hecho = docDe(consulta, titulo);
    const partes: Array<[string, string | null | undefined]> = [
      ["Motivo", consulta?.motivo],
      ["Antecedentes", consulta?.antecedentes],
      ["Alergias", consulta?.alergias],
      ["Exploración", consulta?.exploracion],
      ["Diagnóstico", consulta?.diagnostico],
      ["Plan", consulta?.plan],
    ];
    const escritas = partes.filter(([, x]) => x?.trim());
    const plantilla = v.documentos.find((d) => d.clave === "resumen_clinico");
    items.push({
      clave: "resumen",
      titulo,
      documento: conDoc(titulo),
      estado: hecho ? "aprobado" : escritas.length ? "borrador" : "falta_dato",
      quien: "medico",
      detalle: hecho
        ? "Guardado en la consulta."
        : escritas.length
          ? `Con lo escrito en la consulta (${escritas.map(([t]) => t.toLowerCase()).join(", ")}).${plantilla?.formato === "plantilla_pendiente" ? " La plantilla institucional sigue pendiente." : ""}`
          : "La consulta aún no tiene datos clínicos escritos.",
      decision: null,
      delegar: null,
      borrador: escritas.length ? `${encabezado}\n\n${partes.map(([t, x]) => `${t}: ${x?.trim() || hueco(t.toLowerCase())}`).join("\n")}` : null,
      momento: ["preparacion", "dia_de_cirugia"],
    });
  }

  // 4. Presupuesto hospitalario: lo hace Lymbika con el precio autorizado.
  {
    const enviado = encargo(situacion, "Cotización hospitalaria");
    items.push({
      clave: "presupuesto",
      titulo: "Presupuesto hospitalario",
      documento: null,
      estado: v.cotizacion ? "aprobado" : enviado ? "enviado" : "borrador",
      quien: "lymbika",
      detalle: v.cotizacion
        ? `Cotización v${v.cotizacion.version}: ${v.cotizacion.importe.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })} en ${v.cotizacion.hospital}.`
        : enviado
          ? `Pedido a Lymbika · ${enviado.quien ? `lo lleva ${enviado.quien}` : "falta que alguien lo tome"}.`
          : "Lymbika la emite con el precio autorizado del paquete.",
      decision: hospital ? null : "Elige el hospital.",
      delegar: !v.cotizacion && !enviado && hospital ? { via: "coordinar", tipo: "hospital", detalle: `${cirugia} en ${hospital}` } : null,
      borrador: null,
      momento: ["preparacion"],
    });
  }

  // 5. Equipo, materiales e implantes: lo que el cirujano configuró más lo de este paciente.
  {
    const material = (v.material ?? []).map((m) => (m.delPaciente ? `${m.nombre} (solo este paciente)` : m.nombre));
    const equipo = (v.equipoQuirurgico ?? []).map((e) => (e.delPaciente ? `${e.nombre} (solo este paciente)` : e.nombre));
    const titulo = "Solicitud de equipo, materiales e implantes";
    const hecho = docDe(consulta, titulo);
    const enviado = encargo(situacion, "Cotizar materiales e implantes", "Equipo y materiales");
    items.push({
      clave: "materiales",
      titulo,
      documento: conDoc(titulo),
      estado: hecho ? "aprobado" : "borrador",
      quien: "medico",
      detalle: hecho ? (enviado ? "Aprobada y enviada a Lymbika." : "Aprobada; falta enviarla a Lymbika.") : `${material.length} de material y ${equipo.length} del equipo quirúrgico en tu paquete.`,
      decision: "¿Lleva implantes? Escribe cuáles y la medida, o «No lleva».",
      delegar: hecho && !enviado ? { via: "coordinar", tipo: "materiales", detalle: `Equipo y materiales · ${cirugia}${hospital ? ` en ${hospital}` : ""}` } : null,
      borrador: `${encabezado}\n\nEquipo quirúrgico:\n${lista(equipo)}\n\nMaterial e instrumental:\n${lista(material)}\n\nImplantes: ${hueco("cuáles y medida, o «No lleva»")}`,
      momento: ["preparacion"],
    });
  }

  // 6. Coordinación con proveedores: la hace Lymbika (los proveedores y montos no se le muestran al médico).
  {
    const enviado = encargo(situacion, "Cotizar materiales e implantes", "Proveedores");
    items.push({
      clave: "proveedores",
      titulo: "Coordinación con proveedores",
      documento: null,
      estado: enviado ? "enviado" : "borrador",
      quien: "lymbika",
      detalle: enviado ? `Pedido a Lymbika · ${enviado.quien ? `lo lleva ${enviado.quien}` : "falta que alguien lo tome"}.` : "Lymbika confirma con proveedores el material y el equipo del paquete.",
      decision: null,
      delegar: enviado ? null : { via: "coordinar", tipo: "materiales", detalle: `Proveedores · ${cirugia}${hospital ? ` en ${hospital}` : ""}` },
      borrador: null,
      momento: ["preparacion"],
    });
  }

  // 7. Documentación quirúrgica: formatos del hospital y plantillas institucionales; nunca se inventan.
  {
    const docs = v.documentos.filter((d) => d.clave !== "indicaciones_medicas");
    const sinFormato = docs.filter((d) => d.formato !== "autorizado");
    const consentimiento = docs.find((d) => d.clave === "consentimiento_informado");
    items.push({
      clave: "documentacion",
      titulo: "Documentación quirúrgica",
      documento: null,
      estado: !sinFormato.length ? "aprobado" : "no_disponible",
      quien: consentimiento && consentimiento.formato !== "autorizado" ? "direccion_medica" : "hospital",
      detalle: sinFormato.length
        ? sinFormato.map((d) => `${d.nombre}: ${d.formato === "plantilla_pendiente" ? "plantilla pendiente de aprobar" : d.formato === "sin_hospital" ? "falta el hospital" : "falta formato del hospital"}`).join(" · ")
        : "Formatos autorizados listos.",
      decision: null,
      delegar: null,
      borrador: null,
      momento: ["preparacion", "dia_de_cirugia", "posoperatorio"],
    });
  }

  // 8. Indicaciones hospitalarias: el documento estructurado que ya existe en el caso.
  {
    const ind = v.documentos.find((d) => d.clave === "indicaciones_medicas");
    items.push({
      clave: "indicaciones_hospital",
      titulo: "Indicaciones hospitalarias",
      documento: null,
      estado: !ind ? "no_disponible" : ind.estado === "listo" ? "aprobado" : ind.estado === "borrador" ? "borrador" : "falta_dato",
      quien: "medico",
      detalle: !ind ? "Este hospital no las pide aquí." : ind.estado === "listo" ? "Firmadas." : ind.estado === "borrador" ? "Borrador sin firmar." : "Dieta, soluciones, cuidados y medicamentos: los escribes o dictas tú.",
      decision: ind && ind.estado !== "listo" ? "Escríbelas o díctalas y fírmalas." : null,
      delegar: null,
      borrador: null,
      momento: ["preparacion", "dia_de_cirugia"],
    });
  }

  // 9. Indicaciones de egreso: estructura de la guía; el contenido lo pone el médico.
  {
    const titulo = "Indicaciones de egreso";
    const hecho = docDe(consulta, titulo);
    const revision = ficha?.seguimiento?.[0] ?? null;
    items.push({
      clave: "egreso",
      titulo,
      documento: conDoc(titulo),
      estado: hecho ? "aprobado" : "borrador",
      quien: "medico",
      detalle: hecho ? "Guardadas en la consulta." : "Medicamentos, herida, actividad y signos de alarma los escribes tú.",
      decision: null,
      delegar: null,
      borrador: [
        `Paciente: ${paciente}`,
        `Procedimiento: ${cirugia}${hospital ? ` en ${hospital}` : ""}`,
        "",
        `Medicamentos (nombre, dosis, vía, frecuencia y duración): ${hueco("escribe o dicta")}`,
        `Cuidados de la herida: ${hueco("escribe o dicta")}`,
        `Alimentación: ${hueco("escribe o dicta")}`,
        `Actividad y restricciones: ${hueco("escribe o dicta")}`,
        `Signos de alarma (acudir a urgencias): ${hueco("escribe o dicta")}`,
        `Próxima revisión: ${revision ?? hueco("fecha")}`,
      ].join("\n"),
      momento: ["dia_de_cirugia", "posoperatorio"],
    });
  }

  // 10. Seguimiento posoperatorio: las revisiones que el cirujano puso en su paquete.
  {
    const hechos = consulta?.seguimientos ?? [];
    const plan = ficha?.seguimiento ?? [];
    items.push({
      clave: "seguimiento",
      titulo: "Seguimiento posoperatorio",
      documento: null,
      estado: hechos.length && hechos.length >= plan.length ? "aprobado" : "borrador",
      quien: "medico",
      detalle: hechos.length
        ? `${plan.length > hechos.length ? `${hechos.length} de ${plan.length}` : hechos.length} programada${hechos.length === 1 ? "" : "s"}: ${hechos.map((s) => s.fecha.slice(0, 10)).join(", ")}.`
        : plan.length
          ? `Tu paquete dice: ${plan.join(" · ")}.`
          : "Tu paquete no tiene revisiones; escribe cuándo.",
      decision: hechos.length >= plan.length && hechos.length ? null : "Elige la fecha de cada revisión.",
      delegar: null,
      borrador: plan.length ? plan.join("\n") : null,
      momento: ["dia_de_cirugia", "posoperatorio"],
    });
  }

  return { momento, items, siguiente: siguientePaso(items, momento, v) };
}

const PRIORIDAD: EstadoDoc[] = ["falta_dato", "borrador", "enviado", "no_disponible"];

/** El siguiente paso: primero lo que decide el médico, luego lo que puede delegar, luego lo que espera. */
export function siguientePaso(items: ItemPlan[], momento: Momento, v: VistaCaso): Plan["siguiente"] {
  if (!v.fechaNacimiento) return { texto: "Escribe la fecha de nacimiento: algunos estudios dependen de la edad.", clave: null };
  const ahora = items.filter((i) => i.momento.includes(momento));
  const tuyo = ahora.find((i) => i.quien === "medico" && (i.estado === "borrador" || i.estado === "falta_dato") && i.clave !== "seguimiento");
  if (tuyo) return { texto: `${tuyo.titulo}: revisa el borrador y apruébalo.`, clave: tuyo.clave };
  const delegable = ahora.find((i) => i.delegar && i.estado !== "enviado" && i.estado !== "aprobado");
  if (delegable) return { texto: `${delegable.titulo}: pídeselo a Lymbika.`, clave: delegable.clave };
  if (momento === "preparacion") {
    if (v.preparacion && !v.preparacion.completa) return { texto: `Falta: ${v.preparacion.pendientes[0]}${v.preparacion.pendientes.length > 1 ? ` y ${v.preparacion.pendientes.length - 1} más` : ""}.`, clave: null };
    return { texto: "La preparación está completa: tú decides la autorización clínica.", clave: null };
  }
  const seg = ahora.find((i) => i.clave === "seguimiento" && i.estado !== "aprobado");
  if (seg) return { texto: "Programa el seguimiento posoperatorio.", clave: "seguimiento" };
  const espera = ahora.find((i) => PRIORIDAD.includes(i.estado) && i.quien !== "medico");
  if (espera) return { texto: `${espera.titulo}: lo resuelve ${QUIEN[espera.quien].toLowerCase()}.`, clave: espera.clave };
  return { texto: "Todo lo de este momento está listo.", clave: null };
}

/** Aprobar = guardar en la consulta, reemplazando la versión anterior del mismo título. */
export function documentosConAprobado(actuales: Documento[] | null, nuevo: { tipo: Documento["tipo"]; titulo: string; texto: string }, ahora: string): Documento[] {
  return [...(actuales ?? []).filter((d) => d.titulo !== nuevo.titulo), { ...nuevo, creadoEn: ahora }];
}
