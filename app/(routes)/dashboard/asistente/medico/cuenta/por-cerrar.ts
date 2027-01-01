"use client";

/**
 * «Siguiente paciente» sin esperar (30-dic-2026, Dr. Parra: «super fluido»). La hoja que se deja se
 * guarda y se cierra por detrás; mientras tanto vive en sessionStorage (se borra al cerrar sesión) y
 * se reintenta sola. Solo se quita cuando Strapi confirma: si falla, se avisa y no se pierde nada.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PREFIJO_CUENTA } from "@/lib/datos-locales";
import { guardarConsulta } from "../../consulta/acciones";

type PorCerrar = { id: string; nombre: string; cambios: Record<string, unknown> };
const CLAVE = `${PREFIJO_CUENTA}por-cerrar`;

export function usePorCerrar() {
  const [lista, setLista] = useState<PorCerrar[]>([]);
  const ref = useRef<PorCerrar[]>([]);
  const mandando = useRef<Promise<void> | null>(null);

  const escribir = useCallback((l: PorCerrar[]) => {
    ref.current = l;
    setLista(l);
    try {
      if (l.length) window.sessionStorage.setItem(CLAVE, JSON.stringify(l));
      else window.sessionStorage.removeItem(CLAVE);
    } catch {}
  }, []);

  const mandar = useCallback((): Promise<void> => {
    if (!ref.current.length) return Promise.resolve();
    mandando.current ??= (async () => {
      while (ref.current.length) {
        const p = ref.current[0];
        const r = await guardarConsulta(p.id, p.cambios).catch(() => null);
        if (!r?.ok) break;
        // La receta se retiró de la farmacia por una alergia: se dice de quién es.
        if (typeof r.extra?.aviso === "string") toast.error(`${p.nombre}: ${r.extra.aviso}`, { duration: 15000 });
        escribir(ref.current.slice(1));
      }
      mandando.current = null;
    })();
    return mandando.current;
  }, [escribir]);

  useEffect(() => {
    try {
      const l = JSON.parse(window.sessionStorage.getItem(CLAVE) ?? "[]");
      if (Array.isArray(l) && l.length) escribir(l);
    } catch {}
    void mandar();
    const id = setInterval(() => ref.current.length && void mandar(), 8000);
    const enLinea = () => void mandar();
    const alSalir = (e: BeforeUnloadEvent) => ref.current.length && e.preventDefault();
    window.addEventListener("online", enLinea);
    window.addEventListener("beforeunload", alSalir);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", enLinea);
      window.removeEventListener("beforeunload", alSalir);
    };
  }, [escribir, mandar]);

  const cerrar = useCallback(
    (p: PorCerrar) => {
      escribir([...ref.current.filter((x) => x.id !== p.id), p]);
      return mandar();
    },
    [escribir, mandar],
  );
  /** Antes de volver a abrir una hoja: que ya esté guardada. */
  const pendiente = useCallback((id: string) => ref.current.some((x) => x.id === id), []);
  return { porCerrar: lista, cerrar, mandar, pendiente };
}
