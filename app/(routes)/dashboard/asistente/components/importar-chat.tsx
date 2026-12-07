"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * Importar un chat de WhatsApp: archivo .txt exportado ("Exportar chat → Sin
 * archivos") o texto pegado. El archivo se lee en el navegador y se manda una
 * sola vez al asistente, que lo procesa en memoria sin IA y no lo guarda.
 */

/** Mismo tope que el servicio (MAX_CHAT). */
const MAX_CHAT = 200_000;

type Props = {
  ocupado: boolean;
  onImportar: (texto: string, caso?: string) => void;
  onCerrar: () => void;
};

export default function ImportarChat({ ocupado, onImportar, onCerrar }: Props) {
  const [texto, setTexto] = useState("");
  const [caso, setCaso] = useState("");
  const [archivo, setArchivo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputArchivo = useRef<HTMLInputElement>(null);

  async function leerArchivo(f: File | undefined) {
    setError(null);
    if (!f) return;
    if (!/\.txt$/i.test(f.name) && f.type !== "text/plain") return setError("Elige el .txt que exporta WhatsApp.");
    if (f.size > MAX_CHAT * 4) return setError("El archivo es demasiado grande; exporta solo las últimas semanas.");
    const contenido = await f.text();
    setTexto(contenido.slice(0, MAX_CHAT));
    setArchivo(f.name);
  }

  return (
    <section aria-labelledby="titulo-importar" className="space-y-3 rounded-2xl border border-emerald-200 bg-background p-4 shadow-sm">
      <header className="flex items-center justify-between gap-2">
        <h2 id="titulo-importar" className="font-semibold">
          Importar chat de WhatsApp
        </h2>
        <Button type="button" variant="ghost" size="icon" onClick={onCerrar} aria-label="Cerrar">
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </header>
      <p className="text-xs text-muted-foreground">
        El chat no se guarda: solo el resumen y los cambios que apruebes. Si hay síntomas, se avisa de inmediato a dirección médica.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputArchivo}
          type="file"
          accept=".txt,text/plain"
          className="hidden"
          onChange={(e) => leerArchivo(e.target.files?.[0])}
        />
        <Button type="button" variant="outline" onClick={() => inputArchivo.current?.click()} disabled={ocupado}>
          <FileUp className="mr-2 h-4 w-4" aria-hidden />
          Elegir archivo .txt
        </Button>
        {archivo && <span className="truncate text-sm text-muted-foreground">{archivo}</span>}
      </div>

      <label htmlFor="chat-pegado" className="sr-only">
        Texto del chat
      </label>
      <Textarea
        id="chat-pegado"
        rows={5}
        value={texto}
        maxLength={MAX_CHAT}
        onChange={(e) => {
          setTexto(e.target.value);
          setArchivo(null);
        }}
        placeholder="…o pega aquí el chat"
        className="font-mono text-xs"
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <label htmlFor="chat-caso" className="text-xs text-muted-foreground">
            Caso (opcional): déjalo vacío y lo busco por el teléfono del chat
          </label>
          {/* Acepta el folio interno si alguien lo tiene a mano; no se sugiere ni se muestra. */}
          <Input id="chat-caso" value={caso} maxLength={40} onChange={(e) => setCaso(e.target.value.toUpperCase())} placeholder="Opcional" />
        </div>
        <Button
          type="button"
          size="lg"
          className="h-11"
          disabled={ocupado || texto.trim().length < 10}
          onClick={() => onImportar(texto, caso.trim() || undefined)}
        >
          {ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          Analizar chat
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
