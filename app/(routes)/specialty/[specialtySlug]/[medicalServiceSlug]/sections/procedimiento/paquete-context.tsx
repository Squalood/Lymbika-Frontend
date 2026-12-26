"use client";

import { createContext, useContext, useState } from "react";
import { hospitalDeConceptos } from "@/lib/case/opciones";
import { getPackageItems } from "@/lib/package-items";
import type { PaqueteType } from "@/types/clinic";

/**
 * Paquete y hospital elegidos en la página de procedimiento. Lo leen el
 * selector de paquetes, "Págalo a meses" y la barra fija de precio, que van
 * separados por secciones de servidor (por eso un contexto y no props).
 */
type Estado = {
  paquetes: PaqueteType[];
  paquete: PaqueteType;
  indice: number;
  setIndice: (i: number) => void;
  /** Nombre del hospital elegido, o null si el procedimiento no ofrece elegir. */
  hospital: string | null;
  sedeFija: boolean;
  setHospital: (h: string) => void;
};

const Contexto = createContext<Estado | null>(null);

export function PaqueteProvider({
  paquetes,
  inicial,
  hospitales,
  children,
}: {
  paquetes: PaqueteType[];
  /** Índice del paquete que llega por ?paquete= desde la tarjeta del catálogo. */
  inicial: number;
  hospitales: string[];
  children: React.ReactNode;
}) {
  const [indice, setIndice] = useState(inicial);
  const paquete = paquetes[indice] ?? paquetes[0];
  const esCirugia = paquete.medical_service?.type === "procedure";
  const [preferencia, setHospital] = useState<string | null>(esCirugia ? null : hospitales[0] ?? null);
  const fija = esCirugia ? hospitalDeConceptos(getPackageItems(paquete)) : null;
  const sedeFija = typeof fija === "string";
  const hospital = sedeFija ? fija : preferencia;

  return (
    <Contexto.Provider
      value={{ paquetes, paquete, indice, setIndice, hospital, sedeFija, setHospital }}
    >
      {children}
    </Contexto.Provider>
  );
}

export function usePaquete() {
  const estado = useContext(Contexto);
  if (!estado) throw new Error("usePaquete va dentro de <PaqueteProvider>");
  return estado;
}
