"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { guardarCitas } from "@/app/data/actions/configuracion-actions";
import type { ConfiguracionOperacion, PersonaEquipo } from "@/types/configuracion";
import { Campo, SelectNativo } from "./campos";

/**
 * Quién coordina las citas de especialidad (procedimiento `citas-especialidad`
 * de Strapi). Toda tarea de cita de especialidad le llega a esa persona, la
 * cree el asistente o el sistema; fuera de su horario, a su respaldo.
 */
export default function SeccionCitas({ citas, equipo }: { citas: NonNullable<ConfiguracionOperacion["citas"]> | null; equipo: PersonaEquipo[] }) {
  const router = useRouter();
  const activos = equipo.filter((p) => p.activo);
  const [responsable, setResponsable] = useState(citas?.responsable ?? "");
  const [respaldo, setRespaldo] = useState(citas?.respaldo ?? "");
  const [guardando, startTransition] = useTransition();

  if (!citas) return <p className="text-sm text-muted-foreground">El servidor aún no tiene esta opción. Se activa al desplegar el backend.</p>;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!responsable) return void toast.error("Elige quién coordina las citas.");
    startTransition(async () => {
      const r = await guardarCitas({ responsable, respaldo }).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success("Guardado. Las citas de especialidad le llegan a esa persona.");
      router.refresh();
    });
  }

  const opciones = (excluir?: string) =>
    activos
      .filter((p) => p.documentId !== excluir)
      .map((p) => (
        <option key={p.documentId} value={p.documentId}>
          {p.nombreCompleto || p.email}
        </option>
      ));

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Agendar, confirmar o reprogramar una consulta con un especialista. Toda tarea de cita de especialidad le llega a esta persona, aunque no sea del área de agenda; fuera de su horario, al respaldo.
      </p>
      {!citas.configurado && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Aún no está configurado: mientras tanto las citas se reparten como agenda general.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="ci-resp" etiqueta="Coordina las citas">
          <SelectNativo id="ci-resp" value={responsable} onChange={(e) => setResponsable(e.target.value)}>
            <option value="">Elige…</option>
            {opciones()}
          </SelectNativo>
        </Campo>
        <Campo id="ci-resp2" etiqueta="Respaldo (opcional)">
          <SelectNativo id="ci-resp2" value={respaldo} onChange={(e) => setRespaldo(e.target.value)}>
            <option value="">Sin respaldo</option>
            {opciones(responsable)}
          </SelectNativo>
        </Campo>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={guardando}>
          {guardando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
          Guardar
        </Button>
      </div>
    </form>
  );
}
