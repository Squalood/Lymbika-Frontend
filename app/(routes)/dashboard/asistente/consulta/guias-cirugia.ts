import type { Consulta } from "./tipos";

// Guías de revisión. Nunca se copian como hallazgos ni órdenes al documento.
export const guias = {
  "Estudios": ["Región y niveles, modalidad y motivo de cada solicitud", "Confirma qué estudios corresponden a este caso."],
  "Resumen clínico": ["Fechas de ingreso y evolución", "Estudios, diagnóstico, procedimientos y anexos", "Verifica el origen de los datos antes de firmar."],
  "Consentimiento": ["Institución, fecha, lugar, procedimiento y equipo", "Beneficios, riesgos, alternativas y contingencias", "Persona autorizada y revocación", "Firmas de paciente o representante, médico y testigos"],
  "Nota postoperatoria": [
    "Fecha y hora, diagnóstico preoperatorio, operación planeada y realizada, diagnóstico posoperatorio",
    "Técnica, niveles, hallazgos y estudios transoperatorios",
    "Conteo de gasas, compresas e instrumental, incidentes, sangrado y transfusiones",
    "Ayudantes, instrumentista, anestesiólogo y circulante",
    "Estado inmediato, plan de manejo y pronóstico",
    "Piezas o biopsias, otros hallazgos, nombre completo y firma del responsable",
  ],
  "Indicaciones hospitalarias": ["Fecha y hora", "Órdenes intrahospitalarias, vigilancia y estudios indicados", "Responsable"],
  "Indicaciones de egreso": ["Medicamentos, dosis, vía, frecuencia y duración según indicación", "Herida, alimentación, actividad y restricciones", "Estudios, signos de alarma explicados y próxima revisión"],
};
export type Formato = keyof typeof guias;

/**
 * La cirugía en dos momentos (26-dic-2026, Dr. Parra): qué se prepara antes de operar y qué
 * después. Solo ordena los documentos que ya existían; el contenido de cada uno lo definen
 * los formatos del Dr. Parra (pendientes): aquí no se inventa texto.
 */
export const MOMENTOS: { titulo: string; formatos: Formato[] }[] = [
  { titulo: "Antes de operar", formatos: ["Estudios", "Resumen clínico", "Consentimiento", "Indicaciones hospitalarias"] },
  { titulo: "Después de operar", formatos: ["Nota postoperatoria", "Indicaciones de egreso"] },
];

/** Título con el que se guarda cada documento en la consulta. */
export const tituloDe = (f: Formato) => (f === "Estudios" ? "Solicitud de estudios" : f === "Consentimiento" ? "Consentimiento · Borrador para revisión" : f);

export type EstadoDocumento = "Falta" | "Borrador" | "Listo";
/** Listo = guardado en la consulta; Borrador = escrito aquí sin guardar (se pierde al salir); Falta = nada. */
export function estadoDe(f: Formato, guardados: { titulo: string }[], borrador: string | undefined): EstadoDocumento {
  if (guardados.some((d) => d.titulo === tituloDe(f))) return "Listo";
  return borrador?.trim() ? "Borrador" : "Falta";
}
export function resumen(c: Consulta) {
  const datos = { Motivo: c.motivo, Antecedentes: c.antecedentes, Alergias: c.alergias, Exploración: c.exploracion, Diagnóstico: c.diagnostico, Plan: c.plan };
  return Object.entries(datos).filter(([, valor]) => valor?.trim()).map(([k,v]) => k + "\n" + v).join("\n\n");
}
