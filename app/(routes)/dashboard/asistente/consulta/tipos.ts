/** Tipos del consultorio (Strapi `api::consulta.consulta`). */

export type LineaReceta = {
  producto: string | null;
  nombre: string;
  presentacion: string | null;
  dosis: string | null;
  via: string | null;
  frecuencia: string | null;
  duracion: string | null;
  cantidad: number;
  indicaciones: string | null;
  /** Lo dejó pese a la alergia anotada: su motivo y la huella de lo que se revisó (la valida Strapi). */
  alergia?: { motivo: string; huella: string; en: string | null } | null;
};

/** Resultado de comparar la receta con las alergias, por sustancia (`POST /api/consultas/doctor/alergias`). */
export type ConflictoAlergia = {
  indice: number;
  nombre: string;
  estado: "conflicto" | "no_pude" | "ok";
  motivo: string | null;
  huella: string | null;
  confirmado: { motivo: string } | null;
};

export type TipoDocumento = "certificado" | "constancia" | "incapacidad" | "justificante" | "referencia" | "estudios" | "nota";
export type Documento = { tipo: TipoDocumento; titulo: string; texto: string; creadoEn: string };
export type Seguimiento = { fecha: string; mensaje: string; creadoEn: string; tarea: string | null };
export type Membrete = Partial<Record<"nombre" | "especialidad" | "cedula" | "cedulaEspecialidad" | "universidad" | "telefono" | "direccion" | "correo", string>>;
export type Signos = Partial<Record<"ta" | "fc" | "fr" | "temp" | "spo2" | "peso" | "talla" | "glucosa" | "imc" | "perimetro", string>>;

export type Consulta = {
  documentId: string;
  folio: string;
  estado: "borrador" | "cerrada";
  fecha: string;
  pacienteNombre: string | null;
  pacienteEdad: string | null;
  pacienteSexo: "F" | "M" | "otro" | null;
  pacienteTelefono: string | null;
  signos: Signos | null;
  alergias: string | null;
  antecedentes: string | null;
  motivo: string | null;
  exploracion: string | null;
  diagnostico: string | null;
  plan: string | null;
  indicaciones: string | null;
  receta: LineaReceta[] | null;
  documentos: Documento[] | null;
  /** Fotos o PDF que el doctor adjuntó al agente (se guardan en la consulta). */
  archivos?: ArchivoConsulta[] | null;
  membrete: Membrete | null;
  seguimientos: Seguimiento[] | null;
  pedidoEstado: "sin_pedido" | "pendiente" | "surtido" | "cancelado";
  pedidoEn: string | null;
  surtidoEn: string | null;
  farmacia: { documentId: string; nombre: string } | null;
  /** Caso del paciente en coordinación (si se coordinó con Lymbika o vino de una cita). */
  caso?: { documentId: string; caseNumber: string | null } | null;
  cobroConsulta: { documentId: string; price: number | null } | null;
  /** Paciente de EJEMPLO de la primera vez: no cuenta en reportes, no va a la farmacia ni al equipo. */
  esEjemplo?: boolean | null;
};

export type ResumenConsulta = Pick<Consulta, "documentId" | "folio" | "fecha" | "estado" | "pacienteNombre" | "pacienteEdad" | "diagnostico" | "pedidoEstado" | "esEjemplo">;

/** Primera vez del médico, guardada en su cuenta (`GET /consultas/doctor/primera-vez`). */
export type PrimeraVezCuenta = { saltada: boolean; saltadaEn: string | null; ejemplo: { documentId: string; probado: boolean } | null };

export type DatosConsultorio = {
  membrete: Membrete;
  /** color = el de la marca de la farmacia (el mismo del POS); tiñe la pantalla del doctor. */
  farmacias: { documentId: string; nombre: string; color?: string | null }[];
  /** Lo que más receta este doctor, con la pauta de la última vez (receta en un toque). */
  frecuentes?: Array<LineaReceta & { veces: number }>;
  /** La farmacia de su última receta enviada (o la única activa): el doctor no tiene que elegirla. */
  farmaciaPorOmision?: string | null;
  /** Lo que este doctor ha recetado para cada diagnóstico (sale de sus recetas): sugerencias en la receta. */
  porDiagnostico?: RecetasDeDiagnostico[];
  cobros: { documentId: string; nombre: string; precio: number | null }[];
};

export type RecetasDeDiagnostico = { diagnostico: string; clave: string; veces: number; lineas: Array<LineaReceta & { veces: number }> };

/** «Tu clínica virtual»: cifras del doctor (GET /consultas/doctor/resumen). */
export type CifrasMes = { consultas: number; pacientes: number; nuevos: number; recetas: number; aFarmacia: number; citasPagina: number; horas: number };
export type ResumenPractica = { mes: string; actual: CifrasMes; anterior: CifrasMes; semanas: Array<{ inicio: string; consultas: number }>; total: number };

export type ProductoReceta = {
  documentId: string;
  nombre: string;
  sal: string | null;
  presentacion: string | null;
  precio: number | null;
  precioMiembro: number | null;
  conReceta: boolean;
  posologia: string | null;
  existencia: number;
};

export type Dictado = {
  campos: Partial<Record<"motivo" | "antecedentes" | "alergias" | "exploracion" | "diagnostico" | "plan" | "indicaciones", string>>;
  signos: Signos | null;
  receta: LineaReceta[];
  faltan: string[];
};

export type DocumentoPedido = {
  tipo: Exclude<TipoDocumento, "referencia" | "nota">;
  dias?: number;
  desde?: string;
  proposito?: string;
  institucion?: string;
  estudios?: string;
  horaEntrada?: string;
  horaSalida?: string;
};

/** Lo que propone el agente para la consulta abierta (Strapi no guarda nada). */
/** Archivo guardado en la consulta (media de Strapi). */
export type ArchivoConsulta = { id: number; name: string; url: string; mime: string; size: number; createdAt?: string };

export type PlanAgente = {
  respuesta: string;
  paciente: { nombre?: string; edad?: string; sexo?: "F" | "M" };
  campos: Dictado["campos"];
  signos: Signos | null;
  recetaAgregar: LineaReceta[];
  recetaQuitar: string[];
  documentos: DocumentoPedido[];
  seguimiento: { dias: number; motivo: string } | null;
  referencia: { especialidad: string; motivo: string } | null;
  avisos: string[];
  preguntas: string[];
  productos: ({ documentId: string; nombre: string; presentacion: string | null; precio: number | null; existencia: number } | null)[];
  /** Transcripción de cada archivo adjunto, tal cual (sin interpretar). */
  lecturas?: { tipo: string; contenido: string }[];
};

/** «Tu día» del modo práctica: citas de hoy de sus pacientes y consultas que lleva. */
/** `caso` es null si la cita es del agendador (colección `cita`) y no viene de un caso. */
export type CitaDelDia = { caso: string | null; inicio: string; paciente: string | null; telefono: string | null; confirmada: boolean; folio: string | null };
export type DiaDoctor = { citas: CitaDelDia[]; consultas: number };
/** Doctor «por cita» (cirujano/especialista): valoraciones de 14 días y su camino a la cirugía. */
export type Embudo = { valoracion: number; decidiendo: number; programadas: number; operadosMes: number };
export type PorCita = { proximas: CitaDelDia[]; embudo: Embudo };

/** Una práctica del doctor (Strapi `api::practica.practica`, resumida por el servidor). */
export type EventoPractica = { en: string; tipo: "abrio" | "en_camino" | "llego" | "cambio" | "cerro" | "cierre_automatico"; texto: string };
export type Practica = {
  documentId: string;
  doctor: { documentId: string; nombre: string; slug: string | null } | null;
  estado: "en_camino" | "activa" | "cerrada";
  modalidad: "consultorio" | "videollamada";
  abiertaEn: string;
  llegadaEstimada: string | null;
  llegoEn: string | null;
  cerradaEn: string | null;
  cierreAutomatico: boolean;
  /** Minutos atendiendo (desde que llegó o abrió por videollamada). */
  minutos: number;
  /** Minutos tarde contra la hora que dijo; negativo = antes. */
  retraso: number | null;
  eventos: EventoPractica[];
};
