import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { PaqueteType, ProcedimientoType } from "@/types/clinic";
import ClinicSection from "@/components/features/clinics/clinic-section";
import ClinicFaq from "@/components/features/clinics/clinic-faq";
import { plantilla } from "@/lib/clinic-catalog";
import es from "@/locals/es.json";
import Hero from "./hero";
import { PaqueteProvider } from "./paquete-context";
import SelectorPaquetes from "./selector-paquetes";
import PagoAMeses from "./pago-a-meses";
import BarraPrecio from "./barra-precio";
import Coordinar from "./coordinar";
import { ComoFunciona, ParaQuien } from "./contenido";
import { EquipoDelPaquete, LegalDelPaquete, UrgenciaDelPaquete } from "./del-paquete";

const t = es.clinicaNueva.procedimiento;

type Props = {
  servicio: ProcedimientoType;
  /** Ya filtrados y ordenados (paquetesDelProcedimiento). */
  paquetes: PaqueteType[];
  specialtySlug: string;
  /** Id que llega por ?paquete= desde la tarjeta del catálogo de la clínica. */
  paqueteInicial?: string;
  whatsappGlobal: string;
};

/**
 * Página de procedimiento (diseño nuevo): /specialty/[especialidad]/[servicio]
 * cuando el servicio no tiene landing y lo ofrece una clínica con
 * `disenoNuevo`. Lo del servicio (hero, "¿Es para mí?", pasos, FAQ) se pinta
 * en el servidor; lo que depende del paquete elegido va en el contexto.
 */
export default function PaginaProcedimiento({ servicio, paquetes: crudos, specialtySlug, paqueteInicial, whatsappGlobal }: Props) {
  // Las tarifas de esta consulta no traen su servicio (ya es este): se lo
  // ponemos para que los títulos de paquete caigan al nombre del servicio.
  const ref = { id: servicio.id, name: servicio.name, slug: servicio.slug, type: servicio.type, specialty: servicio.specialty };
  const paquetes = crudos.map((p) => ({ ...p, medical_service: ref }));

  const inicial = Math.max(0, paquetes.findIndex((p) => String(p.id) === paqueteInicial));
  const clinicas = [...new Map(paquetes.flatMap((p) => (p.clinic ? [[p.clinic.slug, p.clinic]] : []))).values()];
  const unaClinica = clinicas.length === 1 ? clinicas[0] : null;
  const hospitales = (servicio.hospitals ?? []).map((h) => h.hospitalName);
  const preguntas = servicio.faq_group?.faq ?? [];

  return (
    <div className="bg-[#F3F6FD]">
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-3 md:px-8">
        <Link
          href={unaClinica ? `/clinics/${unaClinica.slug}` : `/specialty/${specialtySlug}`}
          className="inline-flex min-h-10 items-center gap-0.5 text-[15px] font-extrabold text-primary hover:underline"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {unaClinica ? plantilla(t.volver, { clinica: unaClinica.title.trim() }) : t.volverEspecialidad}
        </Link>

        <PaqueteProvider paquetes={paquetes} inicial={inicial} hospitales={hospitales}>
          <div className="mt-2">
            <Hero
              procedimiento={{ servicio, paquetes }}
              eyebrow={(unaClinica?.title ?? "Lymbika").trim().toUpperCase()}
              textos={t}
            />
          </div>
          <ParaQuien servicio={servicio} titulo={t.esParaMi} nota={t.esParaMiNota} />
          <SelectorPaquetes textos={t} hospitales={hospitales} />
          <ComoFunciona servicio={servicio} titulo={t.comoFunciona} />
          <UrgenciaDelPaquete textos={t} />
          <PagoAMeses textos={t} />
          <EquipoDelPaquete titulo={t.quienLoRealiza} />
          {preguntas.length > 0 && (
            <ClinicSection titulo={t.faq}>
              <ClinicFaq preguntas={preguntas} />
            </ClinicSection>
          )}
          <Coordinar servicio={servicio.slug} texto={t.coordinar} />
          <LegalDelPaquete general={t.legal} privacidad={es.clinicaNueva.catalogo.avisoPrivacidad} />
          <BarraPrecio textos={t} procedimiento={servicio.name} tipo={servicio.type} whatsappGlobal={whatsappGlobal} />
        </PaqueteProvider>
      </div>
    </div>
  );
}
