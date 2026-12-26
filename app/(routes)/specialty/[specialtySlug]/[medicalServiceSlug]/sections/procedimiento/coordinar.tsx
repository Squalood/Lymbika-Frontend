"use client";

import { usePaquete } from "./paquete-context";
import Link from "next/link";
import * as gtag from "@/lib/gtag";
import { BOTON } from "@/components/features/clinics/clinic-buttons";

/** "Quiero que coordinen mi caso": abre el intake de casos con el servicio ya elegido. */
export default function Coordinar({ servicio, texto }: { servicio: string; texto: string }) {
  const { hospital } = usePaquete();
  return (
    <div className="pt-6">
      <Link
        href={`/case/start?servicio=${encodeURIComponent(servicio)}${hospital ? "&hospital=" + encodeURIComponent(hospital) : ""}`}
        onClick={() => gtag.event({ action: "clinica_coordinar_caso", category: "clinica", label: servicio })}
        className={`${BOTON.primario} w-full`}
      >
        {texto}
      </Link>
    </div>
  );
}
