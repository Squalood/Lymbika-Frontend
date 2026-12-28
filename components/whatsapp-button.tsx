"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import WhatsAppQrDialog from "./whatsapp-qr-dialog";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useSiteConfig } from "@/components/site-config-provider";
import { whatsappLink } from "@/lib/site-config";

export const whatsappIcon = (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 shrink-0">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);

const buttonStyle = { position: "fixed" as const, bottom: "24px", right: "12px", zIndex: 9999 };
const buttonClass = "flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white text-sm font-semibold shadow-lg transition-colors duration-200 md:px-4 md:py-3 md:rounded-full p-3 rounded-full";

export default function WhatsAppButton() {
  const { whatsappNumber } = useSiteConfig();
  const [mounted, setMounted] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
    const observer = new MutationObserver(() => {
      setHidden(document.body.classList.contains("booking-open"));
    });
    observer.observe(document.body, { attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // En el flujo "Coordinar mi caso" tapaba el botón Continuar en móvil, y la
  // confirmación ya trae su propio botón de WhatsApp con el número de caso.
  // En /schedules la barra fija de la página ya trae WhatsApp y quedaría encima.
  // En el asistente tapaba el botón Enviar del chat en móvil (y es una pantalla
  // interna del equipo, no de pacientes).
  if (
    !mounted ||
    hidden ||
    pathname?.startsWith("/case/") ||
    pathname?.startsWith("/schedules") ||
    pathname?.startsWith("/dashboard/operations") ||
    pathname?.startsWith("/dashboard/asistente") ||
    // La portada del celular tiene su barra «Cotizar mi cirugía», que ya trae WhatsApp.
    (pathname === "/" && !isDesktop)
  )
    return null;

  return (
    <>
      {createPortal(
        isDesktop ? (
          <button
            onClick={() => setDialogOpen(true)}
            style={buttonStyle}
            className={buttonClass}
          >
            {whatsappIcon}
            <span className="hidden md:inline">Agendar por WhatsApp</span>
          </button>
        ) : (
          <Link
            href={whatsappLink(whatsappNumber)}
            target="_blank"
            rel="noopener noreferrer"
            style={buttonStyle}
            className={buttonClass}
          >
            {whatsappIcon}
            <span className="hidden md:inline">Agendar por WhatsApp</span>
          </Link>
        ),
        document.body
      )}
      <WhatsAppQrDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
}
