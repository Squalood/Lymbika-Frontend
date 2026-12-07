import { cn } from "@/lib/utils";

/**
 * Avatar de Lymbika IA: el isotipo a color de Lymbika (public/favicon.svg) sobre
 * blanco, para que se reconozca la marca de un vistazo. Con `activo` (mientras
 * trabaja) lleva un aro que gira; con "reducir movimiento" el aro queda fijo.
 */
export default function OrbeIA({ activo = false, className, tamano = "md" }: { activo?: boolean; className?: string; tamano?: "sm" | "md" | "lg" | "xl" }) {
  const caja = tamano === "xl" ? "h-20 w-20" : tamano === "lg" ? "h-14 w-14" : tamano === "sm" ? "h-8 w-8" : "h-9 w-9";
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded-full", caja, className)} aria-hidden>
      {activo && (
        <span className="absolute inset-[-50%] bg-[conic-gradient(from_0deg,#3d68b4,#7dd3fc,#c8d630,#3d68b4)] motion-safe:animate-spin motion-safe:[animation-duration:2.4s]" />
      )}
      <span className={cn("absolute grid place-items-center rounded-full bg-white shadow-sm ring-1 ring-slate-200", activo ? "inset-[2.5px]" : "inset-0")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático de la marca; next/image pasaría por el loader de CloudFront */}
        <img src="/favicon.svg" alt="" className="h-[82%] w-[82%]" draggable={false} />
      </span>
    </span>
  );
}
