"use client";

import { usePathname } from "next/navigation";

/**
 * Lo del sitio público (barra con carrito y favoritos, pie corporativo, barra del carrito)
 * no va en los espacios de trabajo de /dashboard/asistente: ahí el médico tiene su entorno
 * profesional y el equipo su propia barra (visión «Lymbika OS», dic-2026). Envuelve
 * componentes de servidor como `children` sin volverlos de cliente.
 */
const PRIVADAS = ["/dashboard/asistente"];

export default function SoloSitioPublico({ children }: { children: React.ReactNode }) {
  const ruta = usePathname() ?? "";
  if (PRIVADAS.some((p) => ruta === p || ruta.startsWith(`${p}/`))) return null;
  return <>{children}</>;
}
