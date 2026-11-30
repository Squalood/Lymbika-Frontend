import { create } from "zustand";
import type { AvisoNuevo } from "@/types/agente";

/**
 * Estado de los avisos del equipo, compartido por el contador del menú
 * (navbar, menú móvil, tarjeta del dashboard) y el panel "Hoy". Lo llena
 * `SondeoAvisos`, que es el único que consulta al servidor.
 *
 * No se persiste: lleva folios y títulos de tareas, y al recargar se vuelve a
 * pedir. En localStorage solo van la marca de tiempo y los ids ya notificados
 * (sondeo-avisos.tsx).
 */
type EstadoAvisos = {
  /** Tareas abiertas vencidas o de hoy, traspasos por aceptar y preguntas sin responder. */
  pendientes: number;
  /** Lo que llegó y aún no se ve en el panel "Hoy". */
  nuevos: AvisoNuevo[];
  enJornada: boolean;
  /** false si la sesión no es del equipo (el servidor respondió 204) o aún no se consulta. */
  disponible: boolean;
  actualizar: (datos: { pendientes: number; enJornada: boolean; nuevos: AvisoNuevo[] }) => void;
  noDisponible: () => void;
  /** El panel "Hoy" está a la vista: lo nuevo ya se vio. */
  marcarVistos: () => void;
};

const MAX_NUEVOS = 50;

export const useAvisos = create<EstadoAvisos>((set) => ({
  pendientes: 0,
  nuevos: [],
  enJornada: false,
  disponible: false,
  actualizar: ({ pendientes, enJornada, nuevos }) =>
    set((s) => {
      // Sin duplicar: el mismo aviso puede llegar en dos consultas seguidas.
      const vistos = new Set(s.nuevos.map((n) => n.id));
      const agregados = nuevos.filter((n) => !vistos.has(n.id));
      return { pendientes, enJornada, disponible: true, nuevos: [...agregados, ...s.nuevos].slice(0, MAX_NUEVOS) };
    }),
  noDisponible: () => set({ disponible: false, pendientes: 0, nuevos: [] }),
  marcarVistos: () => set((s) => (s.nuevos.length ? { nuevos: [] } : s)),
}));
