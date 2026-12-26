/**
 * Abrir una consulta nueva desde cualquier pantalla del médico (Inicio, Agenda, Tu red).
 * Lo que trae (paciente de la cita, paso inicial, lo que el doctor escribió o dictó) viaja en
 * sessionStorage y no en la URL: es información clínica y la URL queda en el historial.
 * El consultorio lo lee una vez al abrir con `?nueva=1` y lo borra.
 */
export type Paso = "nota" | "receta" | "documentos" | "farmacia" | "calculadoras";
export type PedidoConsulta = { paciente?: { nombre?: string | null; telefono?: string | null; caso?: string | null }; paso?: Paso; texto?: string; /** Abre «Coordinar con Lymbika» al entrar. */ coordinar?: boolean; /** Abre la cirugía (o «Coordinar», si su especialidad no opera). */ cirugia?: boolean };

export const CLAVE_NUEVA = "consultorio:nueva";
export const RUTA_CONSULTA = "/dashboard/asistente/consulta";

export function rutaNuevaConsulta(pedido: PedidoConsulta = {}): string {
  try {
    window.sessionStorage.setItem(CLAVE_NUEVA, JSON.stringify(pedido));
  } catch {
    /* sin almacenamiento: abre la consulta vacía */
  }
  return `${RUTA_CONSULTA}?nueva=1`;
}

export function tomarPedido(): PedidoConsulta | null {
  try {
    const v = window.sessionStorage.getItem(CLAVE_NUEVA);
    window.sessionStorage.removeItem(CLAVE_NUEVA);
    return v ? (JSON.parse(v) as PedidoConsulta) : null;
  } catch {
    return null;
  }
}
