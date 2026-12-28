/** Tipos del agente proactivo del médico (respuesta de `GET /api/avisos-medico`). */
export type EstadoAviso = "propuesto" | "aceptado" | "cambiado" | "ahora_no" | "en_curso" | "terminado";

export type AvisoMedico = {
  id: string;
  estado: EstadoAviso;
  texto: string;
  detalle: string;
  preparado: string;
  href: string | null;
  /** conseguir = requisito de cirugía; abrir = algo que revisa él; tarea = encargo al equipo. */
  accion: "conseguir" | "abrir" | "tarea" | null;
  caso: string | null;
  paciente: string | null;
  cirugia: string | null;
  requisito: string | null;
  resultado: string | null;
  seguimiento: { texto: string; retrasado: boolean; nuevaFecha: string | null } | null;
  porEquipo: boolean;
};

export type AvisosMedico = {
  activo: boolean;
  perfil: "general" | "especialista" | "cirujano" | null;
  hoy?: string;
  /** Nombre de quien le asiste, si tiene: habilita «Que lo haga mi asistente». */
  asistente?: string | null;
  avisos: AvisoMedico[];
};
