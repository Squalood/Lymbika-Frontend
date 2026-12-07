import { cn } from "@/lib/utils";
import IsotipoLymbika from "./isotipo-lymbika";

/**
 * Avatar del asistente. Con `activo` (mientras trabaja) lleva un aro que gira:
 * se ve que el agente está haciendo algo sin leer ningún texto. Con "reducir
 * movimiento" el aro queda fijo.
 */
export default function OrbeIA({ activo = false, className, tamano = "md" }: { activo?: boolean; className?: string; tamano?: "sm" | "md" | "lg" }) {
  const caja = tamano === "lg" ? "h-14 w-14" : tamano === "sm" ? "h-8 w-8" : "h-9 w-9";
  const icono = tamano === "lg" ? "h-7 w-7" : tamano === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full", caja, className)} aria-hidden>
      {activo && (
        <span className="absolute inset-[-50%] bg-[conic-gradient(from_0deg,#0E1840,#3b82f6,#7dd3fc,#0E1840)] motion-safe:animate-spin motion-safe:[animation-duration:2.4s]" />
      )}
      <span className={cn("absolute grid place-items-center rounded-full bg-navy text-white", activo ? "inset-[2.5px]" : "inset-0")}>
        <IsotipoLymbika className={icono} />
      </span>
    </span>
  );
}
