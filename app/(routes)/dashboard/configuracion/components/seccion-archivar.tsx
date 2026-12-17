"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { archivarTareas, deshacerArchivo, type ResultadoArchivo } from "@/app/data/actions/configuracion-actions";

/** Lunes de la semana actual en Juárez (AAAA-MM-DD): corte sugerido. */
function lunesDeEstaSemana() {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Ciudad_Juarez", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Limpieza de tareas viejas: cancela las abiertas creadas antes del corte, con
 * motivo «Archivada en limpieza», para empezar la secuencia desde esta semana.
 * Primero se ve cuántas son; nada se borra y el lote se puede deshacer.
 */
export default function SeccionArchivar() {
  const [antes, setAntes] = useState(lunesDeEstaSemana);
  const [clinicas, setClinicas] = useState(false);
  const [previa, setPrevia] = useState<ResultadoArchivo | null>(null);
  const [hecho, setHecho] = useState<ResultadoArchivo | null>(null);
  const [ocupado, startTransition] = useTransition();

  const revisar = () =>
    startTransition(async () => {
      setHecho(null);
      const r = await archivarTareas(antes, false, clinicas);
      if (!r.ok) return void toast.error(r.error);
      setPrevia(r.resultado);
    });

  const archivar = () =>
    startTransition(async () => {
      const r = await archivarTareas(antes, true, clinicas);
      if (!r.ok) return void toast.error(r.error);
      setPrevia(null);
      setHecho(r.resultado);
      toast.success(`${r.resultado.archivadas} tareas archivadas.`);
    });

  const deshacer = (lote: string) =>
    startTransition(async () => {
      const r = await deshacerArchivo(lote);
      if (!r.ok) return void toast.error(r.error);
      setHecho(null);
      toast.success(`${r.recuperadas} tareas recuperadas.`);
    });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Archiva las tareas abiertas creadas antes de una fecha para que el equipo empiece limpio. No se borran: quedan canceladas con el motivo «Archivada en limpieza» y se pueden recuperar.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-sm font-medium" htmlFor="arch-antes">
          <span>Creadas antes del</span>
          <Input id="arch-antes" type="date" value={antes} onChange={(e) => (setAntes(e.target.value), setPrevia(null))} className="w-44" />
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <Checkbox checked={clinicas} onCheckedChange={(v) => (setClinicas(v === true), setPrevia(null))} />
          Incluir pendientes clínicos (decisiones y revisión de estudios)
        </label>
        <Button type="button" variant="outline" onClick={revisar} disabled={ocupado || !antes}>
          {ocupado && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
          Ver cuántas son
        </Button>
      </div>

      {previa && (
        <div className="space-y-3 rounded-xl border bg-slate-50 p-3 text-sm">
          {previa.total === 0 ? (
            <p>No hay tareas abiertas creadas antes del {previa.antes}.</p>
          ) : (
            <>
              <p className="font-semibold">{previa.total} tareas abiertas creadas antes del {previa.antes}.</p>
              <ul className="grid gap-x-6 sm:grid-cols-2">
                {previa.porPersona.map((p) => (
                  <li key={p.nombre}>
                    {p.nombre}: {p.n}
                  </li>
                ))}
              </ul>
              {previa.clinicasQueQuedan > 0 && (
                <p className="text-muted-foreground">Se quedan {previa.clinicasQueQuedan} pendientes clínicos (los cierra el médico desde el panel).</p>
              )}
              <Button type="button" onClick={archivar} disabled={ocupado}>
                {ocupado && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
                Archivar {previa.total} tareas
              </Button>
            </>
          )}
        </div>
      )}

      {hecho?.lote && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <span>
            Listo: {hecho.archivadas} tareas archivadas (lote {hecho.lote}).
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => deshacer(hecho.lote!)} disabled={ocupado || hecho.archivadas === 0}>
            Deshacer
          </Button>
        </div>
      )}
    </div>
  );
}
