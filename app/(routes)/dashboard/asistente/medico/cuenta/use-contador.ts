"use client";

/**
 * Contadores que no se pierden ni se duplican (30-dic-2026). Cada toque nace con su `opKey`, se ve al
 * instante y se manda en orden; sin conexión espera en este navegador y se reintenta con la misma
 * clave, así que Strapi nunca lo cuenta dos veces. Un doble toque accidental (< 500 ms) cuenta uno.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PREFIJO_CUENTA } from "@/lib/datos-locales";
import { anular, contar } from "./acciones";
import type { MovimientoHoy, NuevoMovimiento } from "./tipos";

type Pendiente = { accion: "contar"; m: NuevoMovimiento } | { accion: "anular"; opKey: string };
const corta = (k: string) => k.replace(/^\d+:/, "");

export function useContador({ usuario, movimientos, alGuardar, alFallar }: { usuario: number; movimientos: MovimientoHoy[]; alGuardar: () => Promise<void> | void; alFallar: (error: string) => void }) {
  const clave = `${PREFIJO_CUENTA}cola:u${usuario}`;
  const [cola, setCola] = useState<Pendiente[]>([]);
  const colaRef = useRef<Pendiente[]>([]);
  const mandando = useRef(false);
  const ultimo = useRef<{ k: string; en: number }>({ k: "", en: 0 });
  const avisos = useRef({ alGuardar, alFallar });
  avisos.current = { alGuardar, alFallar };

  const escribir = useCallback(
    (c: Pendiente[]) => {
      colaRef.current = c;
      setCola(c);
      try {
        if (c.length) localStorage.setItem(clave, JSON.stringify(c));
        else localStorage.removeItem(clave);
      } catch {}
    },
    [clave],
  );

  const mandar = useCallback(async () => {
    if (mandando.current) return;
    mandando.current = true;
    let guardo = false;
    try {
      while (colaRef.current.length) {
        const p = colaRef.current[0];
        const r = await (p.accion === "contar" ? contar(p.m) : anular(p.opKey)).catch(() => null);
        if (!r || (!r.ok && !r.definitivo)) break; // sin red: se queda en la fila
        if (!r.ok) avisos.current.alFallar(r.error);
        guardo = true;
        // Antes de sacarlo de la fila se vuelve a leer la cuenta: el número no brinca.
        if (colaRef.current.length === 1) await avisos.current.alGuardar();
        escribir(colaRef.current.slice(1));
      }
    } finally {
      mandando.current = false;
    }
    if (guardo && !colaRef.current.length) return;
  }, [escribir]);

  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(clave) ?? "[]");
      if (Array.isArray(c) && c.length) escribir(c);
    } catch {}
    void mandar();
    const id = setInterval(() => colaRef.current.length && void mandar(), 10_000);
    const enLinea = () => void mandar();
    window.addEventListener("online", enLinea);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", enLinea);
    };
  }, [clave, escribir, mandar]);

  const sumar = useCallback(
    (m: Omit<NuevoMovimiento, "opKey" | "fecha">): string | null => {
      const k = `${m.tipo}|${m.lugar}|${m.nombre ?? ""}`;
      const ahora = Date.now();
      if (ultimo.current.k === k && ahora - ultimo.current.en < 500) return null;
      ultimo.current = { k, en: ahora };
      const opKey = `m-${ahora.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      escribir([...colaRef.current, { accion: "contar", m: { ...m, opKey, fecha: new Date(ahora).toISOString() } }]);
      void mandar();
      return opKey;
    },
    [escribir, mandar],
  );
  const deshacer = useCallback(
    (opKey: string) => {
      const k = corta(opKey);
      if (colaRef.current.some((p) => p.accion === "anular" && p.opKey === k)) return;
      escribir([...colaRef.current, { accion: "anular", opKey: k }]);
      void mandar();
    },
    [escribir, mandar],
  );

  /** Lo de Strapi más lo que falta por mandar. */
  const vigentes = useMemo(() => {
    const m = new Map<string, MovimientoHoy>(movimientos.map((x) => [corta(x.opKey), { ...x, opKey: corta(x.opKey) }]));
    for (const p of cola) {
      if (p.accion === "contar") {
        if (!m.has(p.m.opKey)) m.set(p.m.opKey, { opKey: p.m.opKey, tipo: p.m.tipo, lugar: p.m.lugar, nombre: p.m.nombre ?? null, precio: p.m.precio ?? null, metodo: p.m.metodo, consulta: p.m.consulta ?? null });
      } else m.delete(p.opKey);
    }
    return [...m.values()];
  }, [movimientos, cola]);

  return { vigentes, porMandar: cola.length, sumar, deshacer };
}
