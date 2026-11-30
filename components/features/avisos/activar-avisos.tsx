"use client";

import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { avisosSoportados, desbloquearAudio, registrarServiceWorker, sonar } from "./notificar";

type Permiso = NotificationPermission | "sin-soporte" | "cargando";

/** iPhone/iPad: Safari solo notifica si la página está en la pantalla de inicio (iOS 16.4+). */
const esIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/**
 * Pide permiso de notificaciones la primera vez. El permiso solo se puede
 * pedir dentro de un clic (Safari y Chrome ignoran la petición sin gesto), y en
 * ese mismo clic se desbloquea el audio y suena una prueba para que la persona
 * sepa cómo se oye un aviso urgente.
 */
export function ActivarAvisos({ className }: { className?: string }) {
  const [permiso, setPermiso] = useState<Permiso>("cargando");
  const [ios, setIos] = useState(false);

  useEffect(() => {
    // Se lee al montar (no en el render) para no desajustar la hidratación.
    const p: Permiso = avisosSoportados() ? Notification.permission : "sin-soporte";
    setPermiso(p);
    setIos(esIOS());
    if (p === "granted") void registrarServiceWorker();
  }, []);

  async function activar() {
    desbloquearAudio();
    try {
      const r = await Notification.requestPermission();
      setPermiso(r);
      if (r === "granted") {
        await registrarServiceWorker();
        sonar();
      }
    } catch {
      setPermiso(avisosSoportados() ? Notification.permission : "sin-soporte");
    }
  }

  if (permiso === "cargando" || permiso === "granted") return null;
  if (permiso === "sin-soporte") {
    return ios ? (
      <p className={cn("text-xs text-muted-foreground", className)}>
        Para recibir avisos en el iPhone, agrega esta página a la pantalla de inicio (Compartir › Agregar a inicio) y ábrela desde ahí.
      </p>
    ) : null;
  }
  if (permiso === "denied") {
    return <p className={cn("text-xs text-muted-foreground", className)}>Avisos bloqueados en este navegador: actívalos en la configuración del sitio.</p>;
  }
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Button type="button" size="sm" variant="outline" onClick={() => void activar()} className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800">
        <BellRing className="mr-1 h-4 w-4" aria-hidden />
        Activar avisos
      </Button>
      <span className="text-xs text-muted-foreground">
        Suena y avisa cuando llega algo urgente, aunque estés en otra pestaña.
        {ios && " En iPhone, solo desde la pantalla de inicio."}
      </span>
    </div>
  );
}
