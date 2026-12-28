"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useSeleccion } from "@/hooks/use-seleccion";
import { rutaCotizar, type CiudadRed } from "@/lib/hospitales-red";
import { cn } from "@/lib/utils";

const PRINCIPAL = "bg-primary text-white hover:brightness-110";
const SECUNDARIA = "border border-primary/30 bg-white text-primary hover:bg-primary/5";
const BASE = "flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-center text-sm font-semibold transition";

/**
 * Las dos acciones de un hospital en todo el sitio: «Explorar hospital» (su unidad digital, con
 * `<a>` porque es un route handler) y «Cotizar aquí», que conserva la cirugía ya elegida.
 */
export default function AccionesHospital({ nombre, ciudad, unidad, servicio }: { nombre: string; ciudad: CiudadRed; unidad: string | null; servicio?: string | null }) {
  const seleccion = useSeleccion();
  const href = rutaCotizar({ servicio: servicio ?? seleccion?.servicio, hospital: nombre, ciudad });
  return (
    <div className={cn("grid gap-2", unidad && "grid-cols-2")}>
      {unidad && (
        <a href={unidad} aria-label={`Explorar ${nombre}`} className={cn(BASE, PRINCIPAL)}>
          Explorar hospital
        </a>
      )}
      <Link href={href} aria-label={`Cotizar en ${nombre}`} className={cn(BASE, unidad ? SECUNDARIA : PRINCIPAL)}>
        Cotizar aquí {!unidad && <ArrowRight className="h-4 w-4" aria-hidden />}
      </Link>
    </div>
  );
}
