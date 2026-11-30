"use client";

import { Heart } from "lucide-react";
import ClinicSection from "@/components/features/clinics/clinic-section";
import ClinicTeam from "@/components/features/clinics/clinic-team";
import ClinicLegal from "@/components/features/clinics/clinic-legal";
import { equipoDe, plantilla } from "@/lib/clinic-catalog";
import { usePaquete } from "./paquete-context";

/**
 * Bloques que dependen del proveedor, no del servicio: salen de la clínica del
 * paquete elegido. Con una sola clínica no cambian nunca; con varias, cambian
 * al cambiar de pestaña.
 */

/** Recordatorio corto de urgencias, con los hospitales de la clínica. */
export function UrgenciaDelPaquete({ textos }: { textos: { urgenciaTitulo: string; urgenciaTexto: string } }) {
  const { paquete } = usePaquete();
  const urgencia = paquete.clinic?.urgencia;
  if (!urgencia?.titulo) return null;
  const hospitales = (paquete.clinic?.hospitals ?? []).map((h) => h.hospitalName);
  const texto = hospitales.length
    ? plantilla(textos.urgenciaTexto, { hospitales: hospitales.join(", ") })
    : urgencia.texto;

  return (
    <ClinicSection className="!pt-4">
      <div className="flex items-center gap-3 rounded-3xl border border-primary/15 bg-[#EAF1FF] px-4 py-3.5">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-xl bg-white text-primary">
          <Heart className="size-5" aria-hidden />
        </span>
        <span className="flex-1 leading-snug">
          <b className="text-[15px] font-bold text-navy">{textos.urgenciaTitulo}</b>
          {texto && <small className="block text-[13px] text-muted-foreground">{texto}</small>}
        </span>
      </div>
    </ClinicSection>
  );
}

/** "Quién lo realiza": los doctores de los paquetes de esa clínica (o el de la clínica). */
export function EquipoDelPaquete({ titulo }: { titulo: string }) {
  const { paquetes, paquete } = usePaquete();
  const deLaClinica = paquetes.filter((p) => p.clinic?.slug === paquete.clinic?.slug);
  const equipo = equipoDe(deLaClinica, paquete.clinic?.doctorPage);
  if (equipo.length === 0) return null;

  return (
    <ClinicSection titulo={titulo}>
      <ClinicTeam doctores={equipo} nota={paquete.clinic?.textoEquipo} />
    </ClinicSection>
  );
}

/** Aviso legal de la clínica (COFEPRIS, precios) + el aviso general. */
export function LegalDelPaquete({ general, privacidad }: { general: string; privacidad: string }) {
  const { paquete } = usePaquete();
  return <ClinicLegal textos={[paquete.clinic?.avisoLegal, general]} privacidad={privacidad} />;
}
