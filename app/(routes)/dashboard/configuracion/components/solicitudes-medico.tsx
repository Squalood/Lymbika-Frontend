"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { activarSolicitud } from "@/app/data/actions/configuracion-actions";
import type { SolicitudMedico } from "@/types/configuracion";

/**
 * Médicos por activar (30-dic-2026): mandaron su registro corto; la foto de su cédula va por
 * correo. Un botón crea o liga su ficha, le da el rol y queda en la bitácora quién la verificó.
 */
export default function SolicitudesMedico({ solicitudes }: { solicitudes: SolicitudMedico[] }) {
  const router = useRouter();
  const [abierta, setAbierta] = useState<SolicitudMedico | null>(null);
  const [guardando, startTransition] = useTransition();
  if (!solicitudes.length) return null;

  const activar = (s: SolicitudMedico, ficha: string | null) =>
    startTransition(async () => {
      const r = await activarSolicitud(s.documentId, s.cedula, ficha).catch(() => ({ ok: false as const, error: "No se pudo activar. Intenta de nuevo." }));
      setAbierta(null);
      if (!r.ok) toast.error(r.error);
      else if (r.listo) toast.success(`${s.nombre} ya puede entrar.`);
      else toast.warning(`Quedó ligado, pero falta: ${r.faltan.map((f) => f.texto).join(" ")}`);
      router.refresh();
    });
  const icono = guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="mr-1 h-4 w-4" aria-hidden />;

  return (
    <section aria-labelledby="por-activar" className="space-y-2">
      <h2 id="por-activar" className="text-sm font-semibold">Por activar ({solicitudes.length})</h2>
      <ul className="divide-y rounded-xl border border-primary/30">
        {solicitudes.map((s) => (
          <li key={s.documentId} className="flex flex-col gap-3 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-base font-semibold">{s.nombre}</p>
              <p className="text-muted-foreground">{s.especialidad ?? "Medicina general"} · Cédula {s.cedula}</p>
              <p className="text-muted-foreground [overflow-wrap:anywhere]">{[s.whatsapp, s.email].filter(Boolean).join(" · ")}</p>
            </div>
            <Button type="button" className="h-11 w-full shrink-0 sm:w-auto" disabled={guardando} onClick={() => setAbierta(s)}>
              {icono} Activar
            </Button>
          </li>
        ))}
      </ul>

      <Dialog open={abierta !== null} onOpenChange={(v) => !v && !guardando && setAbierta(null)}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-xl sm:max-w-md">
          {abierta && (
            <>
              <DialogHeader>
                <DialogTitle>¿Verificaste la cédula {abierta.cedula}?</DialogTitle>
                <DialogDescription className="text-left">
                  Debe ser de {abierta.nombre}. Compara la foto que mandó por correo o WhatsApp. Al activar, entra a su consultorio y ve solo a sus pacientes; su perfil público no se publica.
                  {!abierta.confirmado && ` También confirmas que ${abierta.email} es su correo.`}
                </DialogDescription>
              </DialogHeader>
              {abierta.ficha && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Ya hay una ficha de {abierta.ficha.nombre}. Si es la misma persona, usa esa para no duplicarla.</p>}
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" disabled={guardando} onClick={() => (abierta.ficha ? activar(abierta, "nueva") : setAbierta(null))}>
                  {abierta.ficha ? "Es otra persona" : "Cancelar"}
                </Button>
                <Button type="button" disabled={guardando} onClick={() => activar(abierta, abierta.ficha?.documentId ?? null)}>
                  {icono} {abierta.ficha ? "Usar esa ficha y activar" : "Sí, activar"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
