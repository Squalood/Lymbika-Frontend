import { CANAL, ESTADO_CONTACTO, ESTADO_COORDINADOR, SIN_REGISTRAR } from "@/lib/case/labels";
import { fechaCorta, isoAInputLocal } from "@/lib/case/operations";
import type { CampoPropuesta } from "@/types/agente";
import type { CaseCanal, CaseEstado } from "@/types/case";

/** Nombre de cada campo permitido, en el vocabulario del equipo. */
export const ETIQUETA_CAMPO: Record<CampoPropuesta, string> = {
  estado: "Estado",
  nextAction: "Próxima acción",
  nextActionOwner: "Responsable",
  nextActionDue: "Fecha compromiso",
  blocker: "Bloqueo",
  surgeryDate: "Fecha de cirugía",
  surgeryDateConfirmed: "Cirugía confirmada",
  channel: "Canal",
  nextReviewDate: "Próxima revisión",
};

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Campos de la propuesta de cita (triage de WhatsApp). */
const ETIQUETA_CITA: Record<string, string> = {
  citaConsulta: "Consulta",
  doctor: "Médico",
  estadoContacto: "Contacto",
};

/** Etiqueta de un campo; las propuestas de estudio/tarea/alta ya traen la suya. */
export function etiquetaCampo(campo: string): string {
  return (ETIQUETA_CAMPO as Record<string, string>)[campo] ?? ETIQUETA_CITA[campo] ?? campo;
}

/** Valor de un cambio tal como lo lee el equipo ("Paciente decidiendo", "9 dic", "Sí"). */
export function formatoValor(campo: CampoPropuesta | string, valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return SIN_REGISTRAR;

  switch (campo) {
    case "estado":
      return ESTADO_COORDINADOR[valor as CaseEstado] ?? String(valor);
    case "channel":
      return CANAL[valor as CaseCanal] ?? String(valor);
    case "surgeryDateConfirmed":
      return valor === true ? "Sí" : valor === false ? "No" : String(valor);
    case "nextActionDue":
    case "nextReviewDate":
      return typeof valor === "string" && DIA.test(valor) ? fechaCorta(valor) : String(valor);
    case "estadoContacto":
      return (ESTADO_CONTACTO as Record<string, string>)[String(valor)] ?? String(valor);
    case "citaConsulta":
    case "surgeryDate": {
      if (typeof valor !== "string") return String(valor);
      if (DIA.test(valor)) return fechaCorta(valor);
      // ISO → día y hora de Juárez, como en Operación.
      const local = isoAInputLocal(valor);
      if (!local) return valor;
      const [dia, hora] = local.split("T");
      return `${fechaCorta(dia)}, ${hora}`;
    }
    case "nextActionOwner":
      // El servicio manda el nombre; por si llegara como objeto de Strapi.
      if (typeof valor === "object" && valor && "nombre" in valor) {
        return String((valor as { nombre: unknown }).nombre);
      }
      return String(valor);
    default:
      if (typeof valor === "string" && DIA.test(valor)) return fechaCorta(valor);
      if (typeof valor === "number" && /costo/i.test(campo)) return `$${valor.toLocaleString("es-MX")}`;
      return String(valor);
  }
}

/** "en 23 h", "en 40 min", "caducada". Para la vigencia de una propuesta. */
export function vigencia(expira: string, ahora = Date.now()): string {
  const minutos = Math.round((new Date(expira).getTime() - ahora) / 60000);
  if (Number.isNaN(minutos)) return "";
  if (minutos <= 0) return "caducada";
  if (minutos < 60) return `caduca en ${minutos} min`;
  return `caduca en ${Math.round(minutos / 60)} h`;
}
