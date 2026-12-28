"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useMontado } from "@/hooks/use-montado";
import { mensajeCita } from "@/lib/doctor-perfil";
import { whatsappLink } from "@/lib/site-config";
import type { DatosCita } from "./boton-cita";

const CitaDialog = dynamic(() => import("./cita-dialog"), { ssr: false });

/** Al regresar de iniciar sesión (`?cita=1`) abre el pase, para guardar la cita en la cuenta. */
export default function CitaAlVolver({ cita }: { cita: DatosCita }) {
  const montado = useMontado();
  const [abierto, setAbierto] = useState(true);

  // Sin la marca en la dirección: recargar o compartir el enlace no debe abrirlo otra vez.
  useEffect(() => window.history.replaceState(null, "", window.location.pathname), []);

  if (!montado || !abierto) return null;
  return (
    <CitaDialog
      cita={cita}
      whatsapp={whatsappLink(cita.whatsapp, mensajeCita(cita.nombre))}
      celular={!window.matchMedia("(min-width: 768px)").matches}
      onCerrar={() => setAbierto(false)}
    />
  );
}
