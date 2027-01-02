/** Lo que devuelve Strapi en `/api/paquetes-cirugia/*` (26-dic-2026). */

import type { Hoja } from "./leer-hoja";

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
export type FuentePorcentaje = "acuerdo" | "plantilla" | "referencia";
export type PorcentajesConFuente = Porcentajes & { fuente?: Record<keyof Porcentajes, FuentePorcentaje | null> };
export type MargenMinimo = { pesos: number | null; porcentaje: number | null };
export type Rentabilidad = "costos_incompletos" | "costos_vencidos" | "perdida" | "margen_insuficiente" | "rentable";
export const RENTABILIDAD_TEXTO: Record<Rentabilidad, string> = {
  costos_incompletos: "Costos incompletos",
  costos_vencidos: "Costos vencidos",
  perdida: "Pérdida",
  margen_insuficiente: "Margen insuficiente",
  rentable: "Rentable",
};
/** Lo financiero, por separado. Lo decide Strapi; la pantalla solo esconde. */
export type Permisos = { capturarCostos: boolean; verCostos: boolean; verMargen: boolean; autorizarPrecios: boolean; publicar: boolean };
export type Proveedor = { nombre: string; concepto: string; monto: number };
export type CostosHospital = {
  hospital: number | null;
  implantes: number | null;
  insumos: number | null;
  proveedores: Proveedor[];
  otros: number | null;
  precioPropuesto: number | null;
  vigenteHasta: string | null;
  actualizadoEn: string | null;
  actualizadoPor: string | null;
};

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
  costos?: CostosHospital;
  equipo?: Array<{ clave: keyof Porcentajes; rol: string; participa: boolean | null; aplica: boolean; porcentaje: number | null; fuente?: FuentePorcentaje | null; monto: number | null }>;
  rentabilidad?: Rentabilidad | null;
  minimoExigido?: number | null;
  vencidos?: boolean;
  versionPrecio?: number | null;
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
  porcentajes?: PorcentajesConFuente | null;
  margenMinimo?: MargenMinimo;
  faltanCostos?: string[];
  permisos?: Permisos | null;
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
  paquete: { documentId: string; nombre: string | null; cirugia: string | null; medico: string | null; total: number | null; precioDe?: string | null; precioVersion?: number | null; avisoPrecio?: string | null; fichaInterna: boolean } | null;
  cotizacion?: Cotizacion | null;
  cotizaciones?: Cotizacion[] | null;
  avisoCotizacion?: string | null;
  puedeCotizar?: boolean;
  hospitalesConPrecio?: Array<{ nombre: string; precio: number }>;
  puedeElegirOpcion?: boolean;
  /** Precios que propuso el equipo y esperan a dirección (solo los ve el equipo). */
  propuesta?: { precios: Array<{ hospital: string; importe: number }>; incluye: string[]; vigenteHasta: string; por: string; en: string } | null;
  puedeAutorizar?: boolean;
  material?: ElementoCaso[];
  equipoQuirurgico?: ElementoCaso[];
  ajustes?: Record<TipoAjuste, Array<{ clave: string; nombre: string; por: string; en: string }>>;
  puedeAjustar?: boolean;
  preparacion?: { completa: boolean; pendientes: string[] };
  autorizacionClinica?: { en: string; por: string | null } | null;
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
  solicitud?: SolicitudCaso | null;
};

/** Lo que el cirujano dictó y mandó («Cuéntame la cirugía»). */
export type SolicitudCaso = { texto: string; hoja: Hoja; faltan: string[]; en: string; por: string };
export type RespuestaSolicitud =
  | { duda: { caso: string; folio: string | null; paciente: string } }
  | { duda?: undefined; caso: string; folio: string | null; paciente: string; creado: boolean; actualizado: boolean; responsable: string | null; vence: string | null; faltan: string[]; /** Correos que sí salieron. */ avisado?: { responsable: boolean; medico: boolean } | null };
/** Lo de la última cirugía que mandó, para repetirlo de un toque (sin nada del paciente). */
export type UltimaSolicitud = Pick<Hoja, "cirugia" | "equipo" | "implantes" | "equipoQuirurgico" | "estudios" | "hospital">;

export type TipoAjuste = "estudio" | "material" | "equipo";
export type ElementoCaso = { nombre: string; delPaciente: boolean; clave: string | null };
export type Cotizacion = {
  version: number;
  estado: "vigente" | "reemplazada";
  emitidaEn: string;
  emitidaPor: string;
  hospital: string;
  paquete: string | null;
  cirugia?: string | null;
  conceptos: string[];
  noIncluye: string[];
  importe: number;
  vigenteHasta: string;
  precioVersion: number;
  motivo: string | null;
  vencida?: boolean;
  /** Comparativo: varios hospitales. Sin `elegida`, `importe` es el menor. */
  opciones?: Array<{ hospital: string; importe: number; conceptos: string[]; noIncluye: string[] }>;
  elegida?: string | null;
};
