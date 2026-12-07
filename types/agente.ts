/**
 * Contrato del servicio del asistente (Lymbika-Backend, `agente/servicio`).
 * Espejo de `PropuestaParaUI` en `src/servicios/propuestas.ts`: si allá cambia,
 * se actualiza aquí.
 */

export const CAMPOS_PROPUESTA = [
  "estado",
  "nextAction",
  "nextActionOwner",
  "nextActionDue",
  "blocker",
  "surgeryDate",
  "surgeryDateConfirmed",
  "channel",
  "nextReviewDate",
] as const;

export type CampoPropuesta = (typeof CAMPOS_PROPUESTA)[number];

/**
 * `nextActionOwner` llega como nombre visible, no como id. En propuestas que no
 * son de caso (estudio, tarea, alta) `campo` ya es una etiqueta legible.
 */
export type Cambio = { campo: CampoPropuesta | string; actual: unknown; propuesto: unknown };

export type TipoPropuesta = "caso" | "estudio" | "tarea" | "crear_caso" | "cita";

/**
 * Tarjetas del triage de WhatsApp. Las arma el servicio (no el modelo); no se
 * aprueban: una persona copia o abre el mensaje y lo envía ella.
 */
export type TarjetaAgente =
  | {
      tipo: "respuesta_whatsapp";
      id: string;
      /** Nombre de pila del contacto. */
      para: string | null;
      /** "…2147": solo los últimos 4 dígitos. */
      telefono: string | null;
      /** wa.me con el texto; null si el teléfono no es válido. */
      enlace: string | null;
      texto: string;
      doctor: string;
      origenHorarios: "google" | "doctoralia" | "whatsapp";
      casoDocumentId: string | null;
      folio: string | null;
    }
  | { tipo: "mensaje_medico"; id: string; doctor: string; enlace: string | null; texto: string }
  /** Tarea que le dejaste a alguien: avisarle por WhatsApp con el mensaje listo. */
  | { tipo: "aviso_tarea"; id: string; para: string; enlace: string | null; texto: string; folio: string | null; casoDocumentId: string | null }
  | {
      tipo: "escalado";
      id: string;
      destino: string | null;
      disponible: boolean | null;
      enlace: string | null;
      resumen: string;
      motivo: string;
      folio: string | null;
      casoDocumentId: string | null;
      /** true: el sistema lo escaló solo (síntomas, queja, precio o tema clínico), sin modelo. */
      automatico: boolean;
    };

/** Mensaje de WhatsApp que una persona pega para atenderlo. */
export type Entrante = { mensaje: string; telefono?: string; nombre?: string };

export type PropuestaParaUI = {
  /** "P-" + 12 hex. Id corto que entiende el modelo. */
  propuestaId: string;
  tipo: TipoPropuesta;
  /** "Actualizar caso", "Registrar estudio", "Crear tarea", "Crear caso nuevo". */
  titulo: string;
  /** Token firmado (HMAC) que aplica la propuesta sin pasar por el modelo. */
  token: string;
  folio: string | null;
  casoDocumentId: string;
  cambios: Cambio[];
  nota: string;
  /** ISO; 24 h después de generarse. */
  expira: string;
};

export type EstadoPropuesta =
  | "pendiente"
  | "aplicando"
  | "aplicada"
  | "rechazada"
  | "reemplazada"
  | "error";

/** Códigos del sobre de error del servicio, más los locales de la conexión. */
export type CodigoErrorAgente =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "AMBIGUOUS"
  | "CONFLICT"
  | "STALE_DATA"
  | "APPROVAL_REQUIRED"
  | "EXPIRED"
  | "UNAVAILABLE"
  | "UNKNOWN_EFFECT"
  | "SIN_CONFIGURAR";

export type ErrorAgente = { ok: false; codigo: CodigoErrorAgente; error: string };

/**
 * Gráfica del chat: la arma el servicio con lo que devolvió una herramienta
 * (Strapi, sin IA); el modelo solo la coloca con [[grafica:G1]] en el texto.
 */
export type GraficaAgente = {
  id: string;
  tipo: "barras" | "avance";
  titulo: string;
  filas: Array<{ etiqueta: string; valor: number }>;
  total: number;
  meta?: number;
  fuente: string;
};

export type RespuestaChat =
  | { ok: true; respuesta: string; sesionId: string | null; propuestas: PropuestaParaUI[]; tarjetas: TarjetaAgente[]; graficas: GraficaAgente[] }
  | ErrorAgente;

export type ResultadoAplicar =
  | { ok: true; folio: string | null; aplicados: Cambio[]; duplicado: boolean }
  | ErrorAgente;

/** Resultado de importar un chat de WhatsApp (sin IA; el chat no se guarda). */
export type AnalisisChat = {
  mensajes: number;
  desde: string | null;
  hasta: string | null;
  paciente: { nombre: string | null; telefonoTermina: string | null };
  estudios: Array<{ tipo: string; fecha: string | null }>;
  cotizacion: boolean;
  citas: string[];
  cirugia: string | null;
  pago: boolean;
  sintomas: boolean;
  etapaSugerida: string;
  siguientePaso: string;
  resumen: string;
};

export type RespuestaImportar =
  | {
      ok: true;
      caso: { folio: string | null; documentId: string } | null;
      candidatos: Array<{ folio: string | null; nombrePila: string; telefonoTermina: string | null }>;
      analisis: AnalisisChat;
      alerta: { folio: string; notificados: number } | null;
      propuestas: PropuestaParaUI[];
      siguiente: string;
    }
  | ErrorAgente;

// ── Panel "Hoy" (Strapi: GET /operacion/hoy) ────────────────────────────────

export type TareaHoy = {
  documentId: string;
  titulo: string;
  estado: string;
  prioridad: string;
  vencimiento: string | null;
  aceptacion: string;
  tipoTrabajo: string;
  confidencial: boolean;
  /** whatsapp / escalamiento / agente / manual… (opcional: Strapi anterior no lo manda). */
  origen?: string | null;
  /** Tarea de captura del día (clave estable) y el botón que la resuelve. */
  captura?: string;
  accion?: AccionCaptura | null;
  /** paciente/servicio: nombre completo del paciente (sin abreviar) y procedimiento (opcionales: Strapi anterior no los manda). */
  caso: { documentId: string; caseNumber: string; paciente?: string | null; servicio?: string | null } | null;
  /** Escalamiento de vencidos (Strapi operacion/utils/vencidos.ts): días desde el vencimiento original. */
  diasAtraso?: number;
  /** Fecha a la que la persona se comprometió a cerrarla. */
  fechaCompromiso?: string | null;
  /** 7+ días de atraso sin compromiso vigente: dirección ya la ve y se pide fecha. */
  pideCompromiso?: boolean;
  /** Clave del proyecto si es un requisito (se cierra solo con evidencia). */
  proyecto?: string | null;
};

/** Proyecto sin caso que se sigue hasta cerrarse (p. ej. Regulatorio Farma RC). */
export type ProyectoHoy = {
  clave: string;
  nombre: string;
  estado: "abierto" | "cerrado";
  total: number;
  hechas: number;
  abiertas: number;
  vencidas: number;
  sinEvidencia: number;
  /** Tiene requisitos y ninguno abierto. */
  cerrable: boolean;
  /** Supervisión o dirección: capturan requisitos y cierran el proyecto. */
  puedeCapturar: boolean;
  tareas: Array<{ documentId: string; titulo: string; estado: string; vencimiento: string | null; evidencia: string | null; diasAtraso: number; responsable: string | null }>;
};

/** Botón que resuelve una captura (espejo de `AccionCaptura` en Strapi, operacion/utils/jornada.ts). */
export type AccionCaptura =
  | "atender_whatsapp"
  | "importar_chat"
  | "casos_sin_siguiente"
  | "registrar_cotizacion"
  | "registrar_estudio"
  | "bitacora";

export type ItemEntrega = {
  texto: string;
  folio?: string | null;
  caso?: string | null;
  siguientePaso?: string;
  pregunta?: string;
};

export type EntregaHoy = {
  documentId: string;
  tipo: string;
  fecha: string;
  titulo: string;
  contenido: { titulo: string; items: ItemEntrega[]; notas?: string[] } | null;
};

/** Reporte guardado (supervisión de las 17:30, cierre del día). */
export type ReporteHoy = {
  documentId: string;
  titulo: string;
  fecha?: string;
  contenido: { titulo: string; items: ItemEntrega[]; notas?: string[] } | null;
};

export type AvanceDia = { completadas: number; meta: number; faltan: number; porcentaje: number };

export type PendienteRosa = { persona: string; motivo: string; minutos?: number; siguiente?: string | null };

export type CumplimientoPersona = AvanceDia & {
  persona: string;
  registros: number;
  faltaCaptura: boolean;
  evidencia: Array<{ titulo: string; folio: string | null; evidencia: string | null }>;
};

export type IndicadorDireccion = {
  cumplimiento: CumplimientoPersona[];
  contactos: {
    total: number;
    porCanal: Record<string, number>;
    porPersona: Array<{ persona: string; total: number; canales: Record<string, number> }>;
  };
  sinMovimiento: { total: number; casos: Array<{ documentId: string; folio: string | null }> };
  faltaCaptura: string[];
};

/**
 * Los campos opcionales llegaron con el panel como centro de trabajo
 * (dic-2026); son opcionales para que el panel no se rompa si el frontend se
 * publica antes que Strapi.
 */
export type PanelHoy = {
  fecha: string;
  /** documentId de quien entra (para guardar en el navegador lo suyo, como las palomitas de "Tu día"). */
  yo?: string | null;
  /** Médico (usuario ligado a un doctor): ve sus herramientas de médico. */
  especialista?: boolean;
  persona: { nombre: string; horario: string; areas: string[]; nivel: string; veConfidencial: boolean; enJornada?: boolean } | null;
  /** Proyectos abiertos que sigue esta persona (supervisión, dirección o con requisitos suyos): van arriba. */
  proyectos?: ProyectoHoy[];
  /** Lo que escaló el triage o un escalamiento: síntomas, quejas, precios especiales, cirugía en riesgo. */
  escalados?: TareaHoy[];
  vencidas: TareaHoy[];
  hoy: TareaHoy[];
  bloqueadas?: TareaHoy[];
  confidenciales?: TareaHoy[];
  porAceptar: TareaHoy[];
  ultimoBrief: EntregaHoy | null;
  supervision?: ReporteHoy | null;
  cierre?: ReporteHoy | null;
  preguntasSinResponder: EntregaHoy[];
  avance?: AvanceDia | null;
  /** 90 min o más sin avance dentro de su jornada, con la tarea que sigue. */
  sinAvance?: { minutos: number; siguiente: { documentId: string; titulo: string } | null } | null;
  /** Lo que falta capturar hoy, con el botón que lo resuelve. */
  captura?: Array<{ clave: string; titulo: string; accion: AccionCaptura }>;
  /** Solo control (Rosa): a quién revisar y por qué. */
  rosa?: PendienteRosa[] | null;
  /** Solo dirección. */
  direccion?: IndicadorDireccion | null;
  /** Rutina de quien entra, según el documento de funciones cargado en Configuración. */
  rutina?: RutinaHoy | null;
};

/** Bloque de la rutina individual que toca ahora y lo que hay que registrar al terminar. */
export type RutinaHoy = {
  puesto: string;
  /** Opcionales: llegaron con "Mi jornada"; si Strapi aún no los manda, la tarjeta no los muestra. */
  mision?: string | null;
  horarioTexto?: string | null;
  bloques?: Array<{ hora: string; que: string }>;
  nota: string | null;
  ahora: { hora: string; que: string } | null;
  siguiente: { hora: string; que: string } | null;
  registrar: string | null;
  esperados: Array<{ tipo: string; etiqueta: string; hoy: number }>;
};

/** GET /api/agente/avisos (espejo de Strapi GET /operacion/avisos). */
export type AvisoNuevo = {
  id: string;
  tipo: "alerta" | "escalamiento" | "tarea";
  titulo: string;
  folio: string | null;
  /** Nombre completo del paciente (no va en las notificaciones del sistema, solo en la plataforma). */
  paciente?: string | null;
  caso: string | null;
  urgente: boolean;
  en: string;
};

export type Avisos = { ahora: string; enJornada: boolean; pendientes: number; preguntas: number; nuevos: AvisoNuevo[] };

// ── Bandeja (GET /tareas?detalle=caso) ──────────────────────────────────────

/** Lo necesario para reconocer el caso sin el folio (Strapi `detallesDeCasos`). */
export type DetalleCaso = {
  /** Nombre completo del paciente, sin abreviar (identificación clínica correcta). */
  paciente: string | null;
  /** Hash del teléfono (o nombre) para juntar al mismo paciente en casos duplicados; nunca el dato. */
  pacienteClave?: string | null;
  servicio: string | null;
  hospital: string | null;
  doctor: string | null;
  estado: string | null;
  siguientePaso: string | null;
  fechaSiguiente: string | null;
  responsableCaso: { documentId: string; nombre: string } | null;
  cotizacion: { monto: number; presentada: boolean } | null;
  cirugia: string | null;
  /** Último registro real de la bitácora (nota, captura, cambio de etapa o resumen). */
  ultimoMovimiento: { texto: string; fecha: string } | null;
};

export type MiembroBandeja = { documentId: string; nombre: string; areas?: string[]; horario?: string | null; disponible?: boolean | null };

export type PendienteBandeja = {
  documentId: string;
  titulo: string;
  estado: string;
  prioridad: string;
  vencimiento: string | null;
  aceptacion: string;
  tipoTrabajo: string;
  origen: string | null;
  evidencia: string | null;
  completadaEn: string | null;
  createdAt?: string | null;
  caso: { documentId: string; caseNumber: string } | null;
  responsable: MiembroBandeja | null;
  detalleCaso: DetalleCaso | null;
};

export type Bandeja = { abiertas: PendienteBandeja[]; resueltasHoy: PendienteBandeja[]; equipo: MiembroBandeja[] };

/** Historial corto del caso para el panel de detalle. */
export type MovimientoCaso = { tipo: string; texto: string; fecha: string };

// ── «Mi trabajo» (Strapi: /api/operacion/mi-trabajo y /api/operacion/trabajo/…) ──
// Nada de esto trae folio: el caso se reconoce por paciente y acción.

export type EstadoPendiente = "accionable" | "por_tomar" | "estudio_disponible" | "en_espera" | "requiere_decision";
export type TipoAccionTrabajo = "tomar" | "preparar_mensaje" | "incorporar_estudio" | "registrar_indicacion" | "registrar_decision" | "resolver";

export type PendienteTrabajo = {
  id: string;
  titulo: string;
  paciente: string | null;
  accion: string;
  motivoHoy: string;
  detalle: string | null;
  estado: EstadoPendiente;
  accionPrincipal: { tipo: TipoAccionTrabajo; etiqueta: string };
  responsable: { documentId: string; nombre: string } | null;
  area: string;
  tipo: string;
  origen: string | null;
  prioridad: string | null;
  vencimiento: string | null;
  diasAtraso: number;
  aceptacion: string | null;
  caso: { documentId: string; procedimiento: string | null; consultorio: string | null; hospital: string | null; fechaCirugia: string | null } | null;
  distintivo: string | null;
  estudio: { documentId: string; tipo: string; estado: string; nota: string | null; motivoRevision: string | null; documentoId: number | null } | null;
  borrador: { estado: "listo" | "enviado"; texto: string; enviadoEn: string | null } | null;
  esperaA: Array<{ persona: string; accion: string }>;
  creadoEn: string | null;
};

export type CasoMedico = {
  documentId: string;
  paciente: string | null;
  procedimiento: string | null;
  etapa: string;
  siguientePaso: string | null;
  coordinador: string | null;
  estudioDisponible: boolean;
  pendientes: Array<{ id: string; accion: string; quien: string; tomado: boolean; estado: EstadoPendiente }>;
};

export type MiTrabajo = {
  fecha: string;
  persona: { nombre: string; nivel: string; areas: string[] };
  perfil: "medico" | "direccion" | "equipo";
  pendientes: PendienteTrabajo[];
  nuevosEspecialistas: PendienteTrabajo[] | null;
  escalados: PendienteTrabajo[] | null;
  misCasos: CasoMedico[] | null;
};

export type DocumentoCaso = { id: number; nombre: string; url: string; tipo: string | null };

export type CasoTrabajo = {
  caso: {
    documentId: string;
    paciente: string | null;
    procedimiento: string | null;
    hospital: string | null;
    consultorio: string | null;
    fechaCirugia: string | null;
    etapa: string;
    siguientePaso: string | null;
    coordinador: string | null;
    esperandoRespuesta: boolean;
    ultimoContacto: { texto: string; fecha: string } | null;
  };
  pendientes: PendienteTrabajo[];
  estudios: Array<{
    documentId: string;
    tipo: string;
    estado: string;
    nota: string | null;
    motivoRevision: string | null;
    fechaResultado: string | null;
    revisadoEn: string | null;
    documento: DocumentoCaso | null;
  }>;
  documentos: DocumentoCaso[];
  actividad: Array<{ tipo: string; texto: string; fecha: string; autor: string | null }>;
};

/** Resultado de una acción de «Mi trabajo»: si falla, el pendiente sigue abierto y se reintenta con la misma opKey. */
export type ResultadoTrabajo<T = Record<string, unknown>> = { ok: true; data: T } | { ok: false; error: string; reintentable: boolean };
