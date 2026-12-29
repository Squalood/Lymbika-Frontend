/** Tipos del agente proactivo del médico (respuesta de `GET /api/avisos-medico`). */
export type EstadoAviso = "propuesto" | "aceptado" | "cambiado" | "ahora_no" | "en_curso" | "terminado";

export type AvisoMedico = {
  id: string;
  estado: EstadoAviso;
  texto: string;
  detalle: string;
  preparado: string;
  href: string | null;
  /** conseguir = requisito de cirugía; abrir = algo que revisa él; tarea = encargo al equipo; realizada = «¿Ya se realizó?». */
  accion: "conseguir" | "abrir" | "tarea" | "realizada" | null;
  caso: string | null;
  paciente: string | null;
  cirugia: string | null;
  requisito: string | null;
  resultado: string | null;
  seguimiento: { texto: string; retrasado: boolean; nuevaFecha: string | null } | null;
  porEquipo: boolean;
  /** Frena una cirugía próxima o ya pasada: sale aunque ya haya 3. */
  urgente?: boolean;
  /** Lo llenó otro (asistente o Lymbika): pide «Ya lo revisé». */
  revisar?: boolean;
};

export type AvisosMedico = {
  activo: boolean;
  perfil: "general" | "especialista" | "cirujano" | null;
  hoy?: string;
  /** Nombre de quien le asiste, si tiene: habilita «Que lo haga mi asistente». */
  asistente?: string | null;
  avisos: AvisoMedico[];
};

/** Datos clínicos de la cirugía que confirma el cirujano (`/api/avisos-medico/clinico/:caso`). */
export type ClaveCritica = "lado" | "nivel" | "alergias" | "medicamentos" | "dosis";
export type CampoClinico = { clave: ClaveCritica; nombre: string; valor: string; estado: "falta" | "por_confirmar" | "confirmado"; confirmadoPor: string | null; confirmadoEn: string | null; /** Lo que él dijo, tal cual (alergias leídas del texto). */ frase?: string | null };
export type PreguntaClinica = { clave: ClaveCritica; texto: string; opciones: Array<{ valor: string; texto: string }>; escribir: boolean };
export type DatosClinicos = {
  caso: string;
  paciente: string | null;
  campos: CampoClinico[];
  preguntas: PreguntaClinica[];
  porConfirmar: ClaveCritica[];
  igual: { desde: string; folio: string | null; copia: string[] } | null;
  asistente: string | null;
  encargo: { estado: string; quien: string; vence: string | null; revision: string | null } | null;
  avisos?: string[];
  copiado?: string[];
  encargado?: string | null;
};
export type CambioClinico = { texto?: string; lado?: string | null; nivel?: string | null; alergias?: string | null; confirmar?: ClaveCritica[]; igual?: boolean; quien?: "asistente" | "lymbika" };
/** El texto de Inicio o de «Preparar» llega a la pantalla del caso por sessionStorage, nunca por la URL. */
export const CLAVE_CLINICO = "lymbika-clinico:";
