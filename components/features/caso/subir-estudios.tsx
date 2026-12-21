"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Paperclip } from "lucide-react";

const MAX_ARCHIVOS = 5;
const MAX_BYTES = 10 * 1024 * 1024;

/** Estudios del paciente, del navegador directo al backend con el token del caso (pase y «Mi caso»). */
export function SubirEstudios({ token, refrescar = false }: { token: string; refrescar?: boolean }) {
  const router = useRouter();
  const [subiendo, setSubiendo] = useState(false);
  const [listos, setListos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function subir(lista: FileList | null) {
    const archivos = Array.from(lista ?? []);
    if (!archivos.length) return;
    if (archivos.length > MAX_ARCHIVOS) return setError(`Sube máximo ${MAX_ARCHIVOS} archivos a la vez.`);
    if (archivos.some((a) => !(a.type.startsWith("image/") || a.type === "application/pdf"))) return setError("Solo se aceptan fotos o PDF.");
    if (archivos.some((a) => a.size > MAX_BYTES)) return setError("Cada archivo debe pesar máximo 10 MB.");
    setError(null);
    setSubiendo(true);
    const datos = new FormData();
    archivos.forEach((a) => datos.append("files", a));
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cases/by-token/${token}/documents`, { method: "POST", body: datos });
      if (!res.ok) throw new Error(String(res.status));
      setListos((l) => [...l, ...archivos.map((a) => a.name)]);
      // Solo en «Mi caso»: en el pase, refrescar regresaría la dirección a /case/start.
      if (refrescar) router.refresh();
    } catch {
      setError("No se pudieron subir. Intenta de nuevo o mándalos por WhatsApp.");
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="font-bold text-navy">Sube tus estudios</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">Receta, ultrasonido o análisis. Si no tienes, no pasa nada.</p>
      <label className="mt-3 flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-primary px-4 font-semibold text-primary focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 hover:bg-primary/5">
        {subiendo ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Paperclip className="h-5 w-5" aria-hidden />}
        {subiendo ? "Subiendo…" : "Agregar foto o PDF"}
        <input
          type="file"
          multiple
          disabled={subiendo}
          accept="image/*,application/pdf"
          className="sr-only"
          onChange={(e) => {
            subir(e.target.files);
            e.target.value = "";
          }}
        />
      </label>
      <div role="status">
        {listos.map((n, i) => (
          <p key={`${n}-${i}`} className="mt-2 flex items-center gap-2 text-sm text-navy">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" aria-hidden /> <span className="truncate">{n}</span>
          </p>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  );
}
