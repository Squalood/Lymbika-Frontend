/**
 * Respuesta de Strapi GET /api/operacion/configuracion (controller
 * `operacion/controllers/configuracion.ts`). Solo la ve dirección
 * (nivelEquipo direccion o direccion_medica). Son los mismos datos del admin:
 * perfil del usuario, Agenda de médico, procedimiento `triage-whatsapp` y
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

export type ConfiguracionOperacion = {
  equipo: PersonaEquipo[];
  roles: Array<{ id: number; nombre: string }>;
  areas: string[];
  niveles: string[];
  agendas: AgendaMedico[];
  doctores: Array<{ documentId: string; nombre: string }>;
  triage: { responsable: string | null; respaldo: string | null; configurado: boolean };
  rutinas: {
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
  };
  bitacora: Array<{ texto: string; fecha: string; autor: string | null }>;
};

export type ResultadoConfig<T = Record<string, never>> = ({ ok: true } & T) | { ok: false; error: string };
