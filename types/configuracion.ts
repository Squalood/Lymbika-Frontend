/**
 * Respuesta de Strapi GET /api/operacion/configuracion (controller
 * `operacion/controllers/configuracion.ts`). Solo la ve dirección
 * (nivelEquipo direccion o direccion_medica). Son los mismos datos del admin:
 * perfil del usuario, «Asistente: contacto de agenda» (agenda-medico), procedimiento `triage-whatsapp` y
 * Ajustes de operación; aquí no se duplica nada.
 */

export type DiaAgenda = "dom" | "lun" | "mar" | "mie" | "jue" | "vie" | "sab";

/** { lun: [["09:00","14:00"], ["16:00","19:00"]], … } — días sin tramos no van. */
export type HorarioAgenda = Partial<Record<DiaAgenda, Array<[string, string]>>>;

export type PersonaEquipo = {
  documentId: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  email: string | null;
  whatsapp: string | null;
  horasJornada: number | null;
  bloqueInicio: string | null;
  bloqueFin: string | null;
  areas: string[];
  nivel: string | null;
  veConfidencial: boolean;
  activo: boolean;
  rol: { id: number; nombre: string } | null;
};

/** Cuenta ligada a una ficha de doctor: así reconoce Strapi a un doctor (no por su correo). */
export type CuentaDoctor = {
  documentId: string;
  email: string | null;
  activo: boolean;
  rol: string | null;
  doctor: { documentId: string; nombre: string };
  /** El servidor comprobó que ya entra a su espacio (rol con casos y `me`, confirmada, activa, ficha publicada). */
  puedeEntrar?: boolean;
  /** Tiene perfil público; no hace falta para atender. */
  perfilPublico?: boolean;
  /** Lo que le falta para entrar, con cómo resolverlo (clave + texto para dirección). */
  faltan?: FaltanteAcceso[];
};

export type SolicitudMedico = {
  documentId: string;
  email: string;
  confirmado: boolean;
  nombre: string;
  cedula: string;
  especialidad: string | null;
  whatsapp: string | null;
  fecha: string | null;
  /** Ficha con el mismo nombre y sin cuenta: dirección dice si es la suya. */
  ficha: { documentId: string; nombre: string } | null;
};

export type FaltanteAcceso = { clave: "confirmar" | "bloqueada" | "ficha" | "ficha_sin_publicar" | "rol" | "rol_sin_me"; texto: string };

/** Cuenta que asiste a un doctor (p. ej. la enfermera de la farmacia): ve y captura solo lo de ese doctor. */
export type CuentaAsistente = {
  documentId: string;
  email: string | null;
  nombre: string;
  activo: boolean;
  rol: string | null;
  asisteA: { documentId: string; nombre: string };
};

export type TipoAgenda = "google" | "doctoralia" | "whatsapp";

export type AgendaMedico = {
  documentId: string;
  doctor: { documentId: string; nombre: string } | null;
  tipo: TipoAgenda;
  calendarioId: string | null;
  enlaceDoctoralia: string | null;
  whatsapp: string | null;
  duracionMin: number;
  horario: HorarioAgenda | null;
  activo: boolean;
  notas: string | null;
};

// ── Funciones y horarios (documento de rutinas individuales, p. ej. LOS-002) ──

export type BloqueRutina = { hora: string; que: string };

/** Lo que Strapi sugiere aplicar al perfil (sale del horario del documento o del .json). */
export type PerfilSugerido = {
  bloqueInicio: string | null;
  bloqueFin: string | null;
  horasJornada: number | null;
  areas?: string[];
  nivel?: string;
  veConfidencial?: boolean;
};

/** Una persona del documento tal como la lee Strapi (vista previa, sin escribir nada). */
export type PersonaRutina = {
  nombre: string;
  puesto: string;
  horarioTexto: string;
  mision: string;
  nota: string;
  bloques: BloqueRutina[];
  registrar: string;
  resolver: string;
  semanal: string;
  /** Tipos de registro que esa persona debe dejar al terminar (claves de `tiposRegistro`). */
  registros: string[];
  perfil: PerfilSugerido | null;
  /** documentId del integrante que Strapi reconoce por el nombre, o null. */
  sugerido: string | null;
};

export type VistaPreviaRutinas = {
  documento: string;
  titulo: string;
  /** Cobertura, momentos del día y regla de registro: se guardan tal cual, aquí no se editan. */
  lineamientos: unknown;
  personas: PersonaRutina[];
};

/** Lo que ya está cargado en Strapi y usa el asistente. */
export type RutinasCargadas = {
  documento: string;
  titulo: string;
  cargado: string | null;
  personas: Array<{
    nombre: string;
    puesto: string;
    horarioTexto: string;
    persona: { documentId: string; nombreCompleto: string } | null;
    registros: string[];
  }>;
};

export type TipoRegistro = { tipo: string; etiqueta: string };

/** Interruptor del correo de las rutinas automáticas (pestaña "Rutinas"). */
export type CorreoRutinas = {
  correoRutinas: boolean;
  /** OPERACION_CORREO=false en el servidor: manda sobre el interruptor. */
  correoApagadoEnServidor: boolean;
  /** OPERACION_CRON=true: las rutinas corren solas. */
  automaticas: boolean;
  /** Última vez que el reloj revisó cada rutina (ISO). */
  ultimaRevision: Record<string, string> | null;
  /** Última entrega generada por rutina (ISO). */
  ultimaEntrega: Record<string, string>;
  lista: string[];
  /** SMTP_HOST en el servidor: sin él no sale ningún correo. */
  smtp?: boolean;
  /** ¿Le llegó hoy el correo de las 8:00 a cada quien? (operacion/utils/correo-hoy.ts) */
  correoHoy?: CorreoHoy | null;
};

export type CorreoHoy = {
  fecha: string;
  /** Minutos del día (480 = 8:00); null si está apagado. */
  hora: number | null;
  enviados: number;
  diagnostico: string | null;
  personas: Array<{ nombre: string; estado: string; texto: string; hora: string | null }>;
};

export type ConfiguracionOperacion = {
  /** Cuentas de doctor ya activas (no viene si Strapi es anterior a dic-2026). */
  cuentasDoctor?: CuentaDoctor[];
  /** Médicos que mandaron su registro corto y esperan que dirección verifique su cédula. */
  solicitudesMedico?: SolicitudMedico[];
  asistentes?: CuentaAsistente[];
  /** Rol que usan los doctores ya activos; se propone al activar uno nuevo. */
  rolDoctor?: number | null;
  equipo: PersonaEquipo[];
  roles: Array<{ id: number; nombre: string }>;
  areas: string[];
  niveles: string[];
  agendas: AgendaMedico[];
  doctores: Array<{ documentId: string; nombre: string }>;
  triage: { responsable: string | null; respaldo: string | null; configurado: boolean };
  /** Quién coordina las citas de especialidad (opcional: Strapi anterior no lo manda). */
  citas?: { responsable: string | null; respaldo: string | null; configurado: boolean };
  rutinas: CorreoRutinas;
  bitacora: Array<{ texto: string; fecha: string; autor: string | null }>;
  /** Opcionales: un Strapi anterior no los manda. */
  tiposRegistro?: TipoRegistro[];
  /**
   * Documento de rutinas cargado. Puede llegar en una clave propia; ver
   * `documentoCargado` en components/configuracion.tsx (la clave `rutinas`
   * ya es la del correo).
   */
  rutinasIndividuales?: RutinasCargadas | null;
  funciones?: RutinasCargadas | null;
};

export type ResultadoConfig<T = Record<string, never>> = ({ ok: true } & T) | { ok: false; error: string };

// ── Aprendizajes del asistente (memoria con aprobación; Strapi /api/aprendizajes) ──

export type EstadoAprendizaje = "propuesta" | "aprobada" | "retirada";
export type AlcanceAprendizaje = "equipo" | "persona" | "area";

export type Aprendizaje = {
  documentId: string;
  texto: string;
  alcance: AlcanceAprendizaje;
  area: string | null;
  persona: { documentId: string; nombre: string } | null;
  origen: "correccion" | "rechazo" | "sugerencia" | "pregunta_sin_respuesta" | "wbr";
  tema: string;
  requiereCodigo: boolean;
  estado: EstadoAprendizaje;
  propuestoPor: string | null;
  aprobadoPor: string | null;
  aprobadoEn: string | null;
  creadoEn: string | null;
};

/** Último resumen de mejoras del viernes (entrega tipo «mejoras» de quien entra). */
export type ResumenMejoras = {
  fecha: string;
  items: Array<{ texto: string; siguientePaso?: string }>;
  notas: string[];
  aprobarConUnClic: Array<{ documentId: string; texto: string; tema: string }>;
  necesitanCodigo: Array<{ documentId: string; texto: string; tema: string; fuente: "aprendizaje" | "sugerencia" }>;
  preguntasSinRespuesta: string[];
};

export type DatosAprendizajes = { lista: Aprendizaje[]; aprobados: number; maximo: number; resumen: ResumenMejoras | null };

// ── Contexto de empresa (Strapi /api/contexto-empresa; solo dirección) ──

export type ClaveSeccionContexto = "rumbo" | "compromisos" | "quien" | "reglas";
export type SeccionContexto = { clave: ClaveSeccionContexto; texto: string; confidencial: boolean };
export type VersionContexto = {
  documentId: string;
  version: number;
  estado: "vigente" | "reemplazada" | "propuesta" | "aceptada" | "rechazada";
  nota: string | null;
  autor: string | null;
  aprobadoPor: string | null;
  fecha: string | null;
};
export type DatosContexto = {
  actual: (VersionContexto & { secciones: SeccionContexto[] }) | null;
  versiones: VersionContexto[];
  propuestas: Array<VersionContexto & { secciones: SeccionContexto[] }>;
  titulos: Record<ClaveSeccionContexto, string>;
};

// ── Semana de construir empresa (Strapi /api/operacion/semana; solo dirección) ──

export type PersonaReparto = { personaId: number; documentId: string; nombre: string; objetivos: string[]; enfoque: string; horas: number };
export type EstadoDecision = "propuesta" | "aprobada" | "rechazada";
export type RepartoSemana = {
  documentId: string;
  fecha: string;
  semana: string;
  estado: EstadoDecision;
  resumen: string;
  personas: PersonaReparto[];
  descartadas?: string[];
  firma: string;
  editado?: boolean;
  decididoPor?: { nombre: string } | null;
  decididoEn?: string | null;
};
export type PropuestaViernes = {
  id: number;
  texto: string;
  tipo: "aprendizaje" | "contexto";
  seccion: ClaveSeccionContexto | null;
  cambio: string;
  estado: EstadoDecision;
  decididoPor?: { nombre: string } | null;
  contextoPropuesta?: number;
};
export type PropuestasSemana = { documentId: string; fecha: string; semana: string; propuestas: PropuestaViernes[]; firma: string };
export type DatosSemana = {
  reparto: RepartoSemana | null;
  propuestas: PropuestasSemana | null;
  /** Para editar el reparto: a quién se le puede dar qué y cuántas horas tiene en la semana. */
  equipo: Array<{ documentId: string; nombre: string; horas: number; objetivos: string[] }>;
  puedeDecidirReparto: boolean;
};
