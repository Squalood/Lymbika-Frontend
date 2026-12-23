"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { CalendarCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import BotonCita, { type DatosCita } from "./boton-cita";
import { BOTON_LIMA } from "./estilos";

type Props = {
  nombre: string;
  detalle?: string;
  foto?: string;
  cita: DatosCita;
  /** Encabezado completo: la barra sale cuando deja de verse. */
  children: ReactNode;
};

/**
 * Encabezado compacto fijo, como el de la landing propia del doctor: al bajar se sigue viendo de
 * quién es el perfil y el botón de cita. En celular va sin botón, que ya está en la barra de abajo.
 */
export default function DoctorBarra({ nombre, detalle, foto, cita, children }: Props) {
  const encabezado = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!encabezado.current) return;
    // `top < 0`: solo cuando quedó arriba, no si todavía no entra a la pantalla.
    const observador = new IntersectionObserver(([e]) =>
      setVisible(!e.isIntersecting && e.boundingClientRect.top < 0)
    );
    observador.observe(encabezado.current);
    return () => observador.disconnect();
  }, []);

  return (
    <>
      <div ref={encabezado}>{children}</div>
      <div
        inert={!visible}
        className={cn(
          "fixed inset-x-0 top-0 z-40 border-b bg-white/90 backdrop-blur-md transition duration-200 motion-reduce:transition-none",
          visible ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0"
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-8 lg:px-24">
          {foto && (
            <Image
              src={foto}
              alt=""
              width={100}
              height={100}
              className="h-11 w-11 shrink-0 rounded-full border-2 border-[#c8f031] object-cover"
            />
          )}
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-bold text-navy">{nombre}</p>
            {detalle && <p className="truncate text-sm text-muted-foreground">{detalle}</p>}
          </div>
          <BotonCita cita={cita} className={`${BOTON_LIMA} hidden min-h-10 px-5 py-2 text-sm sm:inline-flex`}>
            <CalendarCheck aria-hidden /> Solicitar cita
          </BotonCita>
        </div>
      </div>
    </>
  );
}
