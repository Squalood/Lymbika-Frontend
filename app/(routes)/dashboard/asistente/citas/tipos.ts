/** Citas del agendador en el dashboard (Strapi: `GET /api/citas/panel`). */
export type EstadoCitaPanel = "apartada" | "confirmada" | "cancelada" | "asistio" | "no_asistio";
export type AccionCita = "confirmar" | "cancelar" | "asistio" | "no_asistio";
/** «agenda» es la del médico; las otras tres son las pestañas del equipo. */
export type VistaCitas = "por_confirmar" | "proximas" | "anteriores" | "agenda";

export type CitaPanel = {
  documentId: string;
  folio: string;
  estado: EstadoCitaPanel;
  inicio: string;
  fecha: string;
  hora: string;
  /** "martes 29 de diciembre, 3:00 p. m." */
  cuando: string;
  duracion: number;
  doctor: { documentId: string; nombre: string } | null;
  lugar: string | null;
  paciente: string;
  telefono: string;
  correo: string | null;
  paraQuien: "mi" | "familiar" | null;
  motivo: string | null;
  canceladaPor: "paciente" | "equipo" | null;
  motivoCancelacion: string | null;
  /** Quién del equipo hizo el último cambio. */
  atendidaPor: string | null;
  /** Lo que Strapi permite hacer ahora con esta cita. */
  acciones: AccionCita[];
  /** Enlace de WhatsApp con el mensaje escrito según el estado; null si el teléfono no sirve. */
  whatsapp: string | null;
};

export type MetaCitas = {
  total: number;
  page: number;
  pageCount: number;
  porConfirmar: number;
  doctores: { documentId: string; nombre: string }[];
};
