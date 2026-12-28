"use client";

import { useMemo, useSyncExternalStore } from "react";
import { interpretar, leerCrudo, suscribir } from "@/lib/case/seleccion";

/** Cirugía, ciudad y sede que el paciente ya eligió en esta pestaña; null en el servidor. */
export function useSeleccion() {
  const crudo = useSyncExternalStore(suscribir, leerCrudo, () => null);
  return useMemo(() => interpretar(crudo), [crudo]);
}
