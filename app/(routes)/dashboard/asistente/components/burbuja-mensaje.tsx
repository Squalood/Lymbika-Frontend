import { cn } from "@/lib/utils";
import TextoSeguro from "./texto-seguro";

export type Autor = "usuario" | "asistente" | "sistema";

/**
 * Burbuja del chat. Lo del asistente pasa por TextoSeguro (listas, negritas y
 * folios como enlace; sin HTML). Lo del usuario se muestra tal cual.
 */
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
          "max-w-[92%] break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed sm:max-w-[85%]",
          esUsuario
            ? "whitespace-pre-wrap rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm border bg-background text-foreground"
        )}
      >
        <span className="sr-only">{esUsuario ? "Tú: " : "Asistente: "}</span>
        {esUsuario ? texto : <TextoSeguro texto={texto} />}
      </div>
    </div>
  );
}
