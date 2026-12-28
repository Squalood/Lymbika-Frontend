"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import WhatsAppQrDialog from "@/components/whatsapp-qr-dialog";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { mensajeCita } from "@/lib/doctor-perfil";
import { whatsappLink } from "@/lib/site-config";

// Se descarga al abrirlo: la mayoría de las visitas solo lee el perfil.
const CitaDialog = dynamic(() => import("./cita-dialog"), { ssr: false });

/** Lo que necesita cualquier botón de cita o de WhatsApp del perfil. */
export type DatosCita = {
  slug: string;
  nombre: string;
  foto?: string;
  /** "$1,200" */
  precio?: string;
  mapsUrl?: string;
  /** Solo dígitos: el del doctor (`contactButton`) o el del sitio. */
  whatsapp: string;
  /** Tiene "Agenda de citas" activa en Strapi. */
  agenda: boolean;
  /** El visitante tiene sesión iniciada. */
  sesion: boolean;
  /** Variante de /schedules, para quien consulta en la sucursal y aún no tiene agenda. */
  schedulesHref?: string;
};

type Props = {
  cita: DatosCita;
  children: ReactNode;
  className?: string;
  /** Llena el motivo de la cita y el mensaje de WhatsApp ("Me salió la creatinina alta…"). */
  motivo?: string | null;
  /** Va a WhatsApp aunque el doctor tenga agenda (preguntas, mandar estudios). */
  soloWhatsapp?: boolean;
  onAbrir?: () => void;
};

/**
 * Único lugar que decide a dónde lleva "Solicitar cita": el agendador de Lymbika si el doctor tiene
 * agenda, si no su página de /schedules y si no WhatsApp (QR en escritorio).
 */
export default function BotonCita({ cita, children, className, motivo, soloWhatsapp, onAbrir }: Props) {
  const isDesktop = useIsDesktop();
  const [abierto, setAbierto] = useState(false);
  const url = whatsappLink(cita.whatsapp, mensajeCita(cita.nombre, motivo));
  const conAgenda = cita.agenda && !soloWhatsapp;

  if (!soloWhatsapp && !cita.agenda && cita.schedulesHref) {
    return (
      <Button asChild className={className}>
        <Link href={cita.schedulesHref}>{children}</Link>
      </Button>
    );
  }

  return (
    <>
      <Button
        className={className}
        onClick={() => {
          onAbrir?.();
          if (conAgenda || isDesktop) setAbierto(true);
          else window.open(url, "_blank", "noopener");
        }}
      >
        {children}
      </Button>
      {conAgenda
        ? abierto && <CitaDialog cita={cita} motivo={motivo} whatsapp={url} celular={!isDesktop} onCerrar={() => setAbierto(false)} />
        : <WhatsAppQrDialog url={url} open={abierto} onOpenChange={setAbierto} size={240} />}
    </>
  );
}
