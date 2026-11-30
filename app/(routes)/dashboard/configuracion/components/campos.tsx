"use client";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Etiqueta + control + error debajo (el mismo patrón en todas las secciones). */
export function Campo({
  id,
  etiqueta,
  error,
  ayuda,
  className,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{etiqueta}</Label>
      {children}
      {ayuda && !error && <p className="text-xs text-muted-foreground">{ayuda}</p>}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Select nativo con el estilo de los Input de shadcn: en el teléfono abre el selector del sistema. */
export function SelectNativo({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
    />
  );
}

const ZONAS = ["America/Ciudad_Juarez", "America/Mexico_City"];

/** "30 nov 2026, 17:30" en hora de Ciudad Juárez (la de la clínica), no la del navegador. */
export function fechaHoraJuarez(iso: string | null | undefined): string {
  if (!iso) return "nunca";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "nunca";
  for (const timeZone of ZONAS) {
    try {
      return new Intl.DateTimeFormat("es-MX", { timeZone, dateStyle: "medium", timeStyle: "short", hourCycle: "h23" }).format(d);
    } catch {
      // tzdata vieja sin Ciudad_Juarez: se intenta la siguiente zona.
    }
  }
  return d.toISOString().slice(0, 16).replace("T", " ");
}
