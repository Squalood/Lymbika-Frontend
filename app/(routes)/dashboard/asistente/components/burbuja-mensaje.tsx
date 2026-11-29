import { cn } from "@/lib/utils";

export type Autor = "usuario" | "asistente" | "sistema";

/** Texto plano con saltos de línea: no se interpreta markdown ni HTML del modelo. */
export default function BurbujaMensaje({ autor, texto }: { autor: Autor; texto: string }) {
  if (autor === "sistema") {
    return (
      <p role="status" className="mx-auto max-w-prose text-center text-xs text-muted-foreground">
        {texto}
      </p>
    );
  }
  const esUsuario = autor === "usuario";
  return (
    <div className={cn("flex", esUsuario ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm leading-relaxed",
          esUsuario
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm border bg-background text-foreground"
        )}
      >
        <span className="sr-only">{esUsuario ? "Tú: " : "Asistente: "}</span>
        {texto}
      </div>
    </div>
  );
}
