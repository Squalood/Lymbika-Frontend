"use client";

import { useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Bug, Lightbulb, Loader2, MessageSquare, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { enviarSugerencia } from "@/app/data/actions/sugerencia-actions";

type Tipo = "idea" | "error" | "otro";

const TIPOS: { valor: Tipo; etiqueta: string; icono: LucideIcon }[] = [
  { valor: "idea", etiqueta: "Idea", icono: Lightbulb },
  { valor: "error", etiqueta: "Algo falla", icono: Bug },
  { valor: "otro", etiqueta: "Otro", icono: MessageSquare },
];

const MAX = 2000;

/**
 * Botón discreto del encabezado para que cualquiera del equipo proponga
 * mejoras o reporte fallas. Se guarda en Strapi (colección `sugerencia`) con
 * el autor de la sesión; técnico y dirección las revisan en el admin.
 */
export default function SugerirMejora() {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<Tipo>("idea");
  const [texto, setTexto] = useState("");
  const [enviando, startTransition] = useTransition();

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const r = await enviarSugerencia({ tipo, texto, pagina: pathname || undefined }).catch(() => ({
        ok: false as const,
        error: "No se pudo enviar la sugerencia. Intenta de nuevo.",
      }));
      if (!r.ok) return void toast.error(r.error);
      toast.success("¡Gracias! Tu sugerencia llegó al equipo.");
      setTexto("");
      setTipo("idea");
      setAbierto(false);
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => !enviando && setAbierto(v)}>
      <DialogTrigger asChild>
        <button
          type="button"
          title="Sugerir mejora"
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-background px-2.5 text-sm text-slate-700 transition-colors hover:bg-amber-50 hover:text-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden />
          <span className="hidden sm:inline">Sugerir mejora</span>
          <span className="sr-only sm:hidden">Sugerir mejora</span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <form onSubmit={enviar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Sugerir mejora</DialogTitle>
            <DialogDescription>Cuéntanos qué mejorarías o qué no funcionó. No incluyas datos de pacientes.</DialogDescription>
          </DialogHeader>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Tipo</legend>
            <div className="flex flex-wrap gap-2">
              {TIPOS.map(({ valor, etiqueta, icono: Icono }) => (
                <label
                  key={valor}
                  className={cn(
                    "flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    tipo === valor ? "border-primary bg-primary/10 text-primary" : "border-slate-200 hover:bg-muted"
                  )}
                >
                  <input type="radio" name="tipo-sugerencia" value={valor} checked={tipo === valor} onChange={() => setTipo(valor)} className="sr-only" />
                  <Icono className="h-4 w-4" aria-hidden />
                  {etiqueta}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="texto-sugerencia" className="mb-2 block text-sm font-medium">
              Tu sugerencia
            </label>
            <Textarea
              id="texto-sugerencia"
              rows={5}
              maxLength={MAX}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={tipo === "error" ? "Qué hiciste, qué esperabas y qué pasó…" : "Sería útil que el asistente…"}
              className="text-base sm:text-sm"
              required
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {texto.length}/{MAX}
            </p>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={enviando || !texto.trim()}>
              {enviando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
              Enviar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
