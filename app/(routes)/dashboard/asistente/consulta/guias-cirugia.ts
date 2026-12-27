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
export function resumen(c: Consulta) {
  const datos = { Motivo: c.motivo, Antecedentes: c.antecedentes, Alergias: c.alergias, Exploración: c.exploracion, Diagnóstico: c.diagnostico, Plan: c.plan };
  return Object.entries(datos).filter(([, valor]) => valor?.trim()).map(([k,v]) => k + "\n" + v).join("\n\n");
}
