"use client";

import { useFormStatus } from "react-dom";
import MarcaLymbika, { COLOR } from "./marca";

/**
 * Pantalla de paso con la marca actual (26-dic-2026, Dr. Parra: al entrar, salir o cambiar de
 * cuenta se asomaba la identidad anterior de Lymbika —la barra y el pie del sitio público, o el
 * panel de antes— mientras el servidor decidía a dónde ir). Cubre toda la ventana con la marca
 * nueva mientras dura el paso. Es solo visual: no toca la sesión, las cookies ni los permisos.
 */
export function PantallaTransicion({ texto }: { texto: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      style={{ backgroundColor: COLOR.fondo }}
    >
      <MarcaLymbika />
      <span className="flex items-center gap-2 text-sm font-medium text-slate-500">
        <span
          aria-hidden
          className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-200"
        >
          <span
            className="block h-full w-1/2 rounded-full motion-safe:animate-pulse"
            style={{ background: `linear-gradient(90deg, ${COLOR.azul}, ${COLOR.turquesa})` }}
          />
        </span>
        {texto}
      </span>
    </div>
  );
}

/** Dentro de un `<form>`: muestra la pantalla de paso mientras su acción está en curso. */
export function TransicionDeFormulario({ texto }: { texto: string }) {
  const { pending } = useFormStatus();
  return pending ? <PantallaTransicion texto={texto} /> : null;
}
