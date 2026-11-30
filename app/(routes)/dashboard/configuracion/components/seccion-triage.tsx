"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { guardarTriage } from "@/app/data/actions/configuracion-actions";
import type { ConfiguracionOperacion, PersonaEquipo } from "@/types/configuracion";
import { erroresPorCampo, schemaTriage, type FormTriage } from "../esquemas";
import { Campo, SelectNativo } from "./campos";

/**
 * Quién atiende lo que el asistente escala de WhatsApp (síntomas, quejas,
 * precios especiales, dudas): el procedimiento `triage-whatsapp` de Strapi.
 * Los bloques son los del perfil de cada persona (los mismos de Equipo): el
 * escalamiento va al responsable dentro de su bloque y al respaldo fuera de él.
 */
export default function SeccionTriage({ triage, equipo }: { triage: ConfiguracionOperacion["triage"]; equipo: PersonaEquipo[] }) {
  const router = useRouter();
  const activos = equipo.filter((p) => p.activo);
  const porId = (id: string | null) => equipo.find((p) => p.documentId === id);
  const resp = porId(triage.responsable);
  const resp2 = porId(triage.respaldo);
  const [f, setF] = useState<FormTriage>({
    responsable: triage.responsable ?? "",
    respaldo: triage.respaldo ?? "",
    responsableInicio: resp?.bloqueInicio ?? "",
    responsableFin: resp?.bloqueFin ?? "",
    respaldoInicio: resp2?.bloqueInicio ?? "",
    respaldoFin: resp2?.bloqueFin ?? "",
  });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, startTransition] = useTransition();

  /** Al elegir a alguien, se precarga su bloque actual del perfil. */
  function elegir(quien: "responsable" | "respaldo", documentId: string) {
    const p = porId(documentId);
    setF((x) => ({ ...x, [quien]: documentId, [`${quien}Inicio`]: p?.bloqueInicio ?? "", [`${quien}Fin`]: p?.bloqueFin ?? "" }));
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const v = schemaTriage.safeParse(f);
    if (!v.success) return setErrores(erroresPorCampo(v.error));
    setErrores({});
    startTransition(async () => {
      const r = await guardarTriage(f).catch(() => ({ ok: false as const, error: "No se pudo guardar el triage. Intenta de nuevo." }));
      if (!r.ok) {
        if ("campos" in r && r.campos) setErrores(r.campos);
        return void toast.error(r.error);
      }
      toast.success("Triage guardado.");
      router.refresh();
    });
  }

  const err = (k: string) => errores[k];

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Quién recibe lo que el asistente escala de WhatsApp: síntomas, quejas, precios especiales o cuando no está seguro. Ningún WhatsApp se conecta a un bot: siempre responde una persona.
      </p>
      {!triage.configurado && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Aún no está configurado: al guardar se crea el procedimiento «triage-whatsapp» con estos responsables.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="space-y-3 rounded-xl border bg-background p-3">
          <legend className="px-1 text-sm font-semibold">Responsable</legend>
          <Campo id="tr-resp" etiqueta="Persona" error={err("responsable")}>
            <SelectNativo id="tr-resp" value={f.responsable} onChange={(e) => elegir("responsable", e.target.value)}>
              <option value="">Elige…</option>
              {activos.map((p) => (
                <option key={p.documentId} value={p.documentId}>
                  {p.nombreCompleto || p.email}
                </option>
              ))}
            </SelectNativo>
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo id="tr-resp-ini" etiqueta="Desde" error={err("responsableInicio")}>
              <Input id="tr-resp-ini" type="time" value={f.responsableInicio} onChange={(e) => setF((x) => ({ ...x, responsableInicio: e.target.value }))} />
            </Campo>
            <Campo id="tr-resp-fin" etiqueta="Hasta" error={err("responsableFin")}>
              <Input id="tr-resp-fin" type="time" value={f.responsableFin} onChange={(e) => setF((x) => ({ ...x, responsableFin: e.target.value }))} />
            </Campo>
          </div>
        </fieldset>

        <fieldset className="space-y-3 rounded-xl border bg-background p-3">
          <legend className="px-1 text-sm font-semibold">Respaldo</legend>
          <Campo id="tr-resp2" etiqueta="Persona (opcional)" error={err("respaldo")}>
            <SelectNativo id="tr-resp2" value={f.respaldo} onChange={(e) => elegir("respaldo", e.target.value)}>
              <option value="">Sin respaldo</option>
              {activos
                .filter((p) => p.documentId !== f.responsable)
                .map((p) => (
                  <option key={p.documentId} value={p.documentId}>
                    {p.nombreCompleto || p.email}
                  </option>
                ))}
            </SelectNativo>
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo id="tr-resp2-ini" etiqueta="Desde" error={err("respaldoInicio")}>
              <Input id="tr-resp2-ini" type="time" value={f.respaldoInicio} disabled={!f.respaldo} onChange={(e) => setF((x) => ({ ...x, respaldoInicio: e.target.value }))} />
            </Campo>
            <Campo id="tr-resp2-fin" etiqueta="Hasta" error={err("respaldoFin")}>
              <Input id="tr-resp2-fin" type="time" value={f.respaldoFin} disabled={!f.respaldo} onChange={(e) => setF((x) => ({ ...x, respaldoFin: e.target.value }))} />
            </Campo>
          </div>
        </fieldset>
      </div>
      <p className="text-xs text-muted-foreground">El horario es el bloque del perfil de cada persona: cambiarlo aquí también lo cambia en Equipo.</p>

      <div className="flex justify-end">
        <Button type="submit" disabled={guardando}>
          {guardando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
          Guardar triage
        </Button>
      </div>
    </form>
  );
}
