/**
 * Plantillas de documentos del consultorio. Dan un borrador con los datos de
 * la consulta; el doctor lo corrige en la pantalla antes de guardar e
 * imprimir. Ninguna afirma nada clínico que el doctor no haya escrito.
 */

import { finDeReposo } from "./calculos";
import type { Consulta, TipoDocumento } from "./tipos";

export type ParametrosDocumento = {
  dias?: number;
  desde?: string;
  horaEntrada?: string;
  horaSalida?: string;
  institucion?: string;
  estudios?: string;
  proposito?: string;
};

export const DOCUMENTOS: { tipo: TipoDocumento; titulo: string; descripcion: string }[] = [
  { tipo: "certificado", titulo: "Certificado médico", descripcion: "Estado de salud (trabajo, escuela, deporte)" },
  { tipo: "constancia", titulo: "Constancia de asistencia", descripcion: "Acudió a consulta en tal horario" },
  { tipo: "incapacidad", titulo: "Reposo / incapacidad", descripcion: "Días de reposo con fechas" },
  { tipo: "justificante", titulo: "Justificante", descripcion: "Para escuela o trabajo" },
  { tipo: "estudios", titulo: "Solicitud de estudios", descripcion: "Laboratorio o imagen" },
  { tipo: "nota", titulo: "Nota libre", descripcion: "Cualquier otro documento" },
];

const FECHA_LARGA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const fechaLarga = (iso: string) => FECHA_LARGA.format(new Date(`${iso.slice(0, 10)}T12:00:00Z`));

function paciente(c: Consulta) {
  const nombre = c.pacienteNombre || "_______________________";
  return c.pacienteEdad ? `${nombre}, de ${c.pacienteEdad}` : nombre;
}

export function textoDocumento(tipo: TipoDocumento, c: Consulta, hoy: string, p: ParametrosDocumento): string {
  const fecha = fechaLarga(hoy);
  switch (tipo) {
    case "certificado":
      return [
        "A QUIEN CORRESPONDA:",
        "",
        `El que suscribe, médico legalmente autorizado para ejercer la profesión, CERTIFICA que examinó a ${paciente(c)}, el día ${fecha}, y que a la exploración física [describa el resultado de la valoración]${p.proposito ? `, por lo que [está / no está] apto(a) para ${p.proposito}` : ""}.`,
        c.signos ? `Signos vitales: ${resumenSignos(c)}.` : null,
        "",
        "Se extiende el presente a petición del interesado para los fines que convengan.",
      ].filter((x) => x !== null).join("\n");
    case "constancia":
      return [
        "A QUIEN CORRESPONDA:",
        "",
        `Hago constar que ${paciente(c)}, acudió a consulta médica el día ${fecha}${p.horaEntrada ? `, de ${p.horaEntrada}${p.horaSalida ? ` a ${p.horaSalida}` : ""} horas` : ""}.`,
        "",
        "Se extiende la presente a petición del interesado para los fines que convengan.",
      ].join("\n");
    case "incapacidad": {
      const dias = Math.max(1, Math.round(p.dias ?? 1));
      const desde = p.desde || hoy;
      const hasta = finDeReposo(desde, dias) ?? desde;
      return [
        "A QUIEN CORRESPONDA:",
        "",
        `Por medio de la presente hago constar que ${paciente(c)}, fue valorado(a) el día ${fecha} y requiere reposo por ${dias} día${dias === 1 ? "" : "s"}, del ${fechaLarga(desde)} al ${fechaLarga(hasta)}, inclusive${c.diagnostico ? `, con diagnóstico de ${c.diagnostico}` : ""}.`,
        "",
        "Se extiende la presente a petición del interesado para los fines que convengan.",
      ].join("\n");
    }
    case "justificante":
      return [
        `${p.institucion ? p.institucion.toUpperCase() : "A QUIEN CORRESPONDA"}:`,
        "",
        `Solicito se justifique la inasistencia de ${paciente(c)}, quien fue atendido(a) en consulta médica el día ${fecha}${p.dias && p.dias > 1 ? ` y requiere ${Math.round(p.dias)} días para su recuperación` : ""}.`,
        "",
        "Agradezco de antemano su atención.",
      ].join("\n");
    case "estudios":
      return [
        `Paciente: ${paciente(c)}`,
        "",
        "Favor de realizar los siguientes estudios:",
        ...(p.estudios || "").split(/\n|,/).map((x) => x.trim()).filter(Boolean).map((x) => `• ${x}`),
        "",
        c.diagnostico ? `Diagnóstico presuntivo: ${c.diagnostico}` : null,
      ].filter((x) => x !== null).join("\n");
    case "referencia":
    case "nota":
    default:
      return "";
  }
}

export function resumenSignos(c: Pick<Consulta, "signos">): string {
  const s = c.signos ?? {};
  return [
    s.ta && `TA ${s.ta} mmHg`,
    s.fc && `FC ${s.fc} lpm`,
    s.fr && `FR ${s.fr} rpm`,
    s.temp && `Temp ${s.temp} °C`,
    s.spo2 && `SpO₂ ${s.spo2} %`,
    s.peso && `Peso ${s.peso} kg`,
    s.talla && `Talla ${s.talla}`,
    s.imc && `IMC ${s.imc}`,
    s.glucosa && `Glucosa ${s.glucosa} mg/dL`,
  ]
    .filter(Boolean)
    .join(" · ");
}
