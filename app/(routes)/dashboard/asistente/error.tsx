"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Red de seguridad del asistente: si algo lanza dentro de la página, se queda
 * en este aviso (con el layout y la sesión intactos) en vez del "This page
 * couldn't load" genérico de Next. Los errores esperados del chat ya se
 * atrapan en `components/asistente.tsx`.
 */
export default function ErrorAsistente({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[asistente]", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[40vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <AlertTriangle className="h-10 w-10 text-muted-foreground" aria-hidden />
      <h1 className="text-xl font-bold">El asistente tuvo un problema</h1>
      <p className="text-muted-foreground">
        No se guardó ningún cambio sin tu aprobación. Puedes reintentar o recargar la página;
        la conversación de hoy se conserva.
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => reset()}>
          Reintentar
        </Button>
        <Button onClick={() => window.location.reload()}>Recargar</Button>
      </div>
    </main>
  );
}
