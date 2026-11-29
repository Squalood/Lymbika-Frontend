"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Último recurso si algo del asistente lanza: el error queda dentro de la
 * ruta (el resto del dashboard sigue en pie) y se puede reintentar sin
 * recargar a mano. Los fallos esperados (servicio caído, sesión vencida) ya
 * se muestran como mensajes en el chat y no llegan aquí.
 */
export default function ErrorAsistente({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[asistente] error no controlado", error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[40vh] max-w-md flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-xl font-semibold">El asistente tuvo un problema</h2>
      <p className="text-sm text-muted-foreground">
        Nada se guardó en los casos sin tu aprobación. Puedes reintentar o recargar la página.
      </p>
      <div className="flex gap-2">
        <Button type="button" onClick={reset}>
          Reintentar
        </Button>
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>
          Recargar
        </Button>
      </div>
    </div>
  );
}
