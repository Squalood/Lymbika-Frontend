"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, ImagePlus, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { buscarPacientes, destinoFoto, type PacienteParaFoto } from "@/app/data/actions/agente-actions";

/**
 * 📷 Foto al paciente: receta, comprobante, documento o estudio impreso. Se
 * busca al paciente por nombre (o folio), se toma o elige la foto y se guarda
 * en los documentos del caso: los mismos que se ven en Operación. Nadie la
 * "lee": solo queda guardada (que el asistente la interprete depende de la
 * decisión de privacidad A1).
 *
 * La subida va directo del navegador a Strapi por la ruta de documentos del
 * caso (la misma de Operación), porque Amplify topa las peticiones en ~6 MB.
 * Antes se comprime en el teléfono (máx. 1600 px, JPEG) para que suba rápido.
 */

const MAX_MB = 10;
const LADO_MAX = 1600;

async function comprimir(f: File): Promise<File> {
  if (!f.type.startsWith("image/") || f.type === "image/gif") return f;
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    if (escala === 1 && f.size < 1.5 * 1024 * 1024) return f;
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext("2d")?.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", 0.82));
    return blob ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch {
    return f; // si el navegador no la puede leer, sube la original
  }
}

type Props = { onCerrar: () => void; onListo: (mensaje: string) => void };

export default function SubirFoto({ onCerrar, onListo }: Props) {
  const [texto, setTexto] = useState("");
  const [opciones, setOpciones] = useState<PacienteParaFoto[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [paciente, setPaciente] = useState<PacienteParaFoto | null>(null);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [guardando, setGuardando] = useState(false);
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);

  // Búsqueda por nombre o folio, con una pausa corta mientras escribe.
  useEffect(() => {
    if (paciente || texto.trim().length < 2) {
      setOpciones([]);
      return;
    }
    let vigente = true;
    setBuscando(true);
    const t = setTimeout(async () => {
      const r = await buscarPacientes(texto).catch(() => []);
      if (vigente) {
        setOpciones(r);
        setBuscando(false);
      }
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [texto, paciente]);

  function agregar(lista: FileList | null) {
    if (!lista?.length) return;
    const nuevos = Array.from(lista).filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
    if (nuevos.length < lista.length) toast.error("Solo fotos o PDF.");
    setArchivos((a) => [...a, ...nuevos].slice(0, 6));
  }

  async function guardar() {
    if (!paciente || !archivos.length) return;
    setGuardando(true);
    try {
      const d = await destinoFoto(paciente.documentId);
      if (!d.ok) return void toast.error(d.error);
      const listos = await Promise.all(archivos.map(comprimir));
      if (listos.some((f) => f.size > MAX_MB * 1024 * 1024)) return void toast.error(`Cada archivo debe pesar máximo ${MAX_MB} MB.`);
      const datos = new FormData();
      listos.forEach((f) => datos.append("files", f));
      const res = await fetch(d.url, { method: "POST", body: datos });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        return void toast.error(j?.error?.message ?? "No se pudo guardar. Intenta de nuevo.");
      }
      const n = listos.length;
      toast.success("Guardado en el caso.");
      onListo(`📷 ${n === 1 ? "1 archivo guardado" : `${n} archivos guardados`} en el caso de ${paciente.nombre} (${paciente.folio}). Lo ves en Operación › documentos.`);
      onCerrar();
    } catch {
      toast.error("No se pudo conectar. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section aria-label="Subir foto al paciente" className="space-y-3 rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50/70 to-white p-4 shadow-sm">
      <header className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold text-slate-900">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-cyan-500 to-teal-500 text-white">
            <Camera className="h-4 w-4" aria-hidden />
          </span>
          Foto al paciente
        </p>
        <button type="button" onClick={onCerrar} className="rounded-full p-1 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
          <X className="h-4 w-4" />
        </button>
      </header>

      {/* 1. Paciente */}
      {paciente ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-cyan-200">
          <span className="text-sm">
            <b>{paciente.nombre}</b> <span className="text-muted-foreground">· {paciente.folio}</span>
          </span>
          <button type="button" onClick={() => setPaciente(null)} className="text-sm font-semibold text-primary hover:underline">
            Cambiar
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor="foto-paciente" className="text-sm font-semibold text-slate-700">
            ¿De qué paciente?
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input id="foto-paciente" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre o folio" className="pl-9" autoComplete="off" />
          </div>
          {buscando && <p className="text-xs text-muted-foreground">Buscando…</p>}
          {!buscando && texto.trim().length >= 2 && !opciones.length && <p className="text-xs text-muted-foreground">No encontré a nadie con ese nombre.</p>}
          {opciones.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {opciones.map((p) => (
                <button key={p.documentId} type="button" onClick={() => setPaciente(p)} className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-slate-200 hover:ring-cyan-400">
                  <b>{p.nombre}</b> <span className="text-muted-foreground">· {p.folio}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Fotos */}
      <div className="flex flex-wrap gap-2">
        <input ref={camara} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => agregar(e.target.files)} />
        <input ref={galeria} type="file" accept="image/*,application/pdf" multiple className="sr-only" onChange={(e) => agregar(e.target.files)} />
        <Button type="button" variant="outline" onClick={() => camara.current?.click()} className="h-11 rounded-full">
          <Camera className="mr-1.5 h-4 w-4" aria-hidden />
          Tomar foto
        </Button>
        <Button type="button" variant="outline" onClick={() => galeria.current?.click()} className="h-11 rounded-full">
          <ImagePlus className="mr-1.5 h-4 w-4" aria-hidden />
          Elegir de la galería
        </Button>
      </div>
      {archivos.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {archivos.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
              {f.name.length > 24 ? `${f.name.slice(0, 21)}…` : f.name}
              <button type="button" onClick={() => setArchivos((a) => a.filter((_, j) => j !== i))} aria-label={`Quitar ${f.name}`} className="text-slate-400 hover:text-slate-700">
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 3. Guardar */}
      <Button
        type="button"
        onClick={() => void guardar()}
        disabled={!paciente || !archivos.length || guardando}
        className={cn("h-11 w-full rounded-full bg-gradient-to-r from-cyan-600 to-teal-600 font-bold text-white hover:brightness-110")}
      >
        {guardando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-2 h-4 w-4" aria-hidden />}
        Guardar en el caso
      </Button>
      <p className="text-xs text-muted-foreground">Se guarda en los documentos del caso. El asistente no la lee.</p>
    </section>
  );
}
