/** Lo que devuelve Strapi en `/api/paquetes-cirugia/*` (26-dic-2026). */

export type Perfil = "general" | "especialista" | "cirujano";
export type EstadoRequisito = "falta" | "pedido" | "recibido" | "revisado" | "no_aplica";

export type Requisito = {
  clave: string;
  nombre: string;
  tipo: "estudio" | "valoracion" | "protocolo";
  regla: { siempre: true } | { edadMin: number };
  contenido?: string[] | null;
};

export type HospitalPaquete = { nombre: string; hospital: string | null; estado: "por_confirmar" | "confirmado"; fuente: string; serviceRate?: string | null; aprobadoEn?: string | null };

export type Porcentajes = { primerAyudante: number | null; segundoAyudante: number | null; anestesiologo: number | null };

/** Un renglón por hospital. Al cirujano solo le llegan nombre, estado, aprobado, total y precio actual. */
export type Renglon = {
  nombre: string;
  estado: HospitalPaquete["estado"];
  aprobado: boolean;
  serviceRate: string | null;
  precioActual: number | null;
  total: number | null;
  hospital?: string | null;
  precioPropuesto?: number | null;
  honorarios?: number | null;
  costos?: { hospital: number | null; insumos: number | null; otros: number | null; precioPropuesto: number | null };
  equipo?: Array<{ clave: keyof Porcentajes; rol: string; participa: boolean | null; aplica: boolean; porcentaje: number | null; monto: number | null }>;
  costo?: number;
  margen?: number | null;
  margenPct?: number | null;
  perdida?: number | null;
  faltan?: string[];
  aviso?: string | null;
};

export type Ficha = {
  documentId: string;
  nombre: string | null;
  esPlantilla: boolean;
  estado: "borrador" | "en_revision" | "aprobado" | "rechazado";
  cirugia: { documentId: string; nombre: string; slug: string } | null;
  medico: { documentId: string; nombre: string } | null;
  publicado: { documentId: string; precio: number | null; paquete: string | null; incluye: string[]; noIncluye: string[] } | null;
  nuevo: { nombre: string | null; incluye: string[]; noIncluye: string[] } | null;
  hospitales: HospitalPaquete[];
  requisitos: Requisito[];
  diferencias: { agregar?: Requisito[]; quitar?: string[] } | null;
  documentos: Array<{ clave: string; nombre: string; origen?: "hospital" | "lymbika" }>;
  precioSinHospital?: boolean;
  equipoQuirurgico: Array<{ rol: string; nombre: string | null; participa?: boolean }>;
  equipoInsumos: string[];
  seguimiento: string[];
  honorarios?: number | null;
  renglones?: Renglon[];
  porcentajes?: Porcentajes | null;
  faltanCostos?: string[];
  enviadoEn: string | null;
  aprobadoEn: string | null;
  motivoRechazo: string | null;
};

export type Opcion = {
  cirugia: { documentId: string; nombre: string; slug: string; plantilla: string };
  precios: Array<{ documentId: string; precio: number | null; paquete: string | null; medico: string | null; deLymbika: boolean; suyo: boolean; conceptos: string[]; ficha: string | null }>;
};

export type Aviso = { tipo: string; texto: string };
export type Medicamento = { nombre: string; dosis: string; via: string; frecuencia: string; duracion: string };
export type Indicaciones = { dieta: string; soluciones: string[]; cuidados: string[]; medicamentos: Medicamento[] };

export type RequisitoCaso = {
  clave: string;
  nombre: string;
  tipo: Requisito["tipo"];
  regla: Requisito["regla"];
  aplica: "siempre" | "por_edad" | "pedido_por_medico" | "falta_fecha" | "no";
  estado: EstadoRequisito;
  contenido: string[] | null;
  pendienteDireccionMedica: boolean;
  responsable: { id: number; nombre: string } | null;
  fecha: string | null;
  motivo: string | null;
  noAplicaPor: string | null;
  actualizado: string | null;
};

export type DocumentoCaso = {
  clave: string;
  nombre: string;
  origen?: "hospital" | "lymbika";
  formato: "autorizado" | "falta_formato" | "sin_hospital" | "plantilla_pendiente";
  codigo: string | null;
  estado: "falta" | "borrador" | "listo";
  datos: Indicaciones | null;
  firmadoPor: string | null;
  firmadoEn: string | null;
  avisos: Aviso[];
};

export type VistaCaso = {
  caso: { documentId: string; folio: string | null; paciente: string; estado: string };
  fechaNacimiento: string | null;
  edad: number | null;
  paquete: { documentId: string; nombre: string | null; cirugia: string | null; medico: string | null; total: number | null; precioDe?: string | null; avisoPrecio?: string | null; fichaInterna: boolean } | null;
  hospital: { documentId: string; nombre: string } | null;
  cirujano: { documentId: string; nombre: string } | null;
  requisitos: RequisitoCaso[];
  documentos: DocumentoCaso[];
  consulta: { documentId: string; folio: string; alergias: string | null } | null;
  listo: { en: string; por: string | null } | null;
  faltanParaListo: string[];
  puedeConfirmar: boolean;
  avisoListo: { texto: string; en: string } | null;
  listaMedicamentosRevisada?: boolean;
};
