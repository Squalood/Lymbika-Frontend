"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const CLAVE = "asistente:texto-grande";
/** 16 px → 18 px. Todo lo de Tailwind está en rem, así que crece parejo. */
const ESCALA = "112.5%";

/**
 * Botón "Aa": agranda el texto mientras se está en el asistente. Es una
 * preferencia de quien mira (localStorage); al salir de la ruta se restaura el
 * tamaño normal del sitio.
 */
export default function TamanoTexto() {
  const [grande, setGrande] = useState(false);

  useEffect(() => {
    try {
      setGrande(localStorage.getItem(CLAVE) === "1");
    } catch {
      /* sin almacenamiento: tamaño normal */
    }
  }, []);

  useEffect(() => {
    const raiz = document.documentElement;
    raiz.style.fontSize = grande ? ESCALA : "";
    return () => {
      raiz.style.fontSize = "";
    };
  }, [grande]);

  function alternar() {
    const nuevo = !grande;
    setGrande(nuevo);
    try {
      localStorage.setItem(CLAVE, nuevo ? "1" : "0");
    } catch {
      /* se aplica solo en esta visita */
    }
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={grande}
      aria-label={grande ? "Volver al texto normal" : "Agrandar el texto"}
      title={grande ? "Texto normal" : "Texto más grande"}
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        grande ? "border-primary bg-primary text-primary-foreground" : "border-slate-200 bg-background text-slate-800 hover:bg-blue-50"
      )}
    >
      Aa
    </button>
  );
}
