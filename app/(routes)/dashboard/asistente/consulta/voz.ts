// Dictado por voz del navegador (Chrome y Edge en es-MX). Sin él, el botón no sale.
export type ResultadoVoz = { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
export type Reconocedor = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: ResultadoVoz) => void) | null; onend: (() => void) | null };
type ConstructorVoz = new () => Reconocedor;

export function constructorVoz(): ConstructorVoz | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: ConstructorVoz; webkitSpeechRecognition?: ConstructorVoz };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
