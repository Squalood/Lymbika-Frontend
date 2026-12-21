import { cn } from "@/lib/utils";

type Props<T extends string> = { titulo: string; opciones: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void };

/** Pregunta de una sola respuesta en botones, para contestar sin escribir. */
export function Pastillas<T extends string>({ titulo, opciones, value, onChange }: Props<T>) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-navy">{titulo}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-semibold transition",
              value === o.value ? "border-primary bg-primary text-white" : "bg-white text-navy hover:border-primary/50"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
