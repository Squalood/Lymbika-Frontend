"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Dictado con el reconocimiento de voz del navegador (Web Speech API), en
 * español de México. Ojo: en Chrome y Edge el audio lo procesa el servidor del
 * fabricante del navegador, no Lymbika; por eso el botón lo dice al pasar el
 * cursor. Si el navegador no lo soporta (Firefox), `disponible` es false y el
 * botón no se muestra.
 */

type Reconocimiento = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function crear(): Reconocimiento | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Reconocimiento; webkitSpeechRecognition?: new () => Reconocimiento };
  const Clase = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Clase ? new Clase() : null;
}

export function useDictado(onTexto: (texto: string) => void) {
  const [disponible, setDisponible] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Lo que va diciendo y el navegador aún no da por final: para mostrarlo al momento. */
  const [provisional, setProvisional] = useState("");
  const rec = useRef<Reconocimiento | null>(null);
  const callback = useRef(onTexto);
  callback.current = onTexto;

  useEffect(() => {
    setDisponible(Boolean(crear()));
    return () => rec.current?.stop();
  }, []);

  const alternar = useCallback(() => {
    if (escuchando) {
      rec.current?.stop();
      return;
    }
    const r = crear();
    if (!r) return;
    r.lang = "es-MX";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let texto = "";
      let previo = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) texto += e.results[i][0].transcript;
        else previo += e.results[i][0].transcript;
      }
      setProvisional(previo.trim());
      if (texto.trim()) callback.current(texto.trim());
    };
    r.onend = () => {
      setEscuchando(false);
      setProvisional("");
    };
    r.onerror = (e) => {
      setEscuchando(false);
      setError(e.error === "not-allowed" ? "Permite el micrófono en el navegador para dictar." : "No se pudo usar el micrófono.");
    };
    rec.current = r;
    setError(null);
    try {
      r.start();
      setEscuchando(true);
    } catch {
      setEscuchando(false);
    }
  }, [escuchando]);

  return { disponible, escuchando, error, alternar, provisional };
}
