"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BookingDialog } from "@/components/booking-dialog";
import { useSiteConfig } from "@/components/site-config-provider";
import { Button } from "@/components/ui/button";
import WhatsAppQrDialog from "@/components/whatsapp-qr-dialog";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { contactoDoctor, mensajeCita } from "@/lib/doctor-perfil";
import { whatsappLink } from "@/lib/site-config";

/** Lo que necesita cualquier botón de cita o de WhatsApp del perfil. */
export type DatosCita = {
  nombre: string;
  contactButton?: string | null;
  /** Variante de /schedules del doctor; si viene, reemplaza al calendario y a WhatsApp. */
  agendaHref?: string;
};

type Props = {
  cita: DatosCita;
  children: ReactNode;
  className?: string;
  /** Se agrega al mensaje de WhatsApp ("Me salió la creatinina alta…"). */
  motivo?: string | null;
  /** Va a WhatsApp aunque el doctor tenga calendario (preguntas, mandar estudios). */
  soloWhatsapp?: boolean;
  onAbrir?: () => void;
};

/**
 * Único lugar que decide a dónde lleva "Solicitar cita": página de /schedules, calendario propio
 * o WhatsApp (QR en escritorio). Cuando el agendador de Lymbika (/api/citas) llegue al perfil,
 * se conecta aquí y todos los botones de la página lo usan.
 */
export default function BotonCita({ cita, children, className, motivo, soloWhatsapp, onAbrir }: Props) {
  const { whatsappNumber } = useSiteConfig();
  const isDesktop = useIsDesktop();
  const [qrAbierto, setQrAbierto] = useState(false);
  const contacto = contactoDoctor(cita.contactButton, whatsappNumber);

  if (!soloWhatsapp && cita.agendaHref) {
    return (
      <Button asChild className={className}>
        <Link href={cita.agendaHref}>{children}</Link>
      </Button>
    );
  }

  if (!soloWhatsapp && contacto.tipo === "calendario") {
    return (
      <BookingDialog
        src={contacto.url}
        title={`Solicitar cita — ${cita.nombre}`}
        trigger={
          <Button className={className} onClick={onAbrir}>
            {children}
          </Button>
        }
      />
    );
  }

  const numero = contacto.tipo === "whatsapp" ? contacto.numero : whatsappNumber;
  const url = whatsappLink(numero, mensajeCita(cita.nombre, motivo));
  return (
    <>
      <Button
        className={className}
        onClick={() => {
          onAbrir?.();
          if (isDesktop) setQrAbierto(true);
          else window.open(url, "_blank", "noopener");
        }}
      >
        {children}
      </Button>
      <WhatsAppQrDialog url={url} open={qrAbierto} onOpenChange={setQrAbierto} size={240} />
    </>
  );
}
