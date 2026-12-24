"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { guardarAcuerdos, leerAcuerdos, type Acuerdos, type DatosAcuerdos } from "@/app/data/actions/configuracion-actions";

/**
 * Acuerdos con los médicos que Lymbika administra (22-dic-2026, Dr. Parra:
 * «se les cobra 200 pesos por consulta, excepto a la Dra. Iracheta»). El cobro
 * de la consulta es del médico; lo de Lymbika es la cuota. Con esto «¿Cómo
 * vamos?» calcula la utilidad y la liquidación por médico. Solo dirección.
 */

const aNumero = (t: string) => (t.trim() === "" ? null : Number(t));
const aTexto = (n: number | null) => (n == null ? "" : String(n));

export default function SeccionAcuerdos() {
  const [datos, setDatos] = useState<DatosAcuerdos | null>(null);
  const [a, setA] = useState<Acuerdos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, startTransition] = useTransition();

  useEffect(() => {
    void leerAcuerdos().then((r) => {
      if (!r.ok) return setError(r.error);
      setDatos(r.datos);
      setA(r.datos.acuerdos);
    });
  }, []);

  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!a || !datos) return <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-label="Cargando" />;

  const conAcuerdo = new Set(a.medicos.map((m) => m.nombre.toLowerCase()));
  const sinAcuerdoPropio = datos.medicosConCobros.filter((m) => ![...conAcuerdo].some((n) => m.nombre.toLowerCase().includes(n)));
  const cambiar = (i: number, campo: "cuotaConsulta" | "cuotaProcedimiento", t: string) =>
    setA({ ...a, medicos: a.medicos.map((m, j) => (j === i ? { ...m, [campo]: aNumero(t) } : m)) });

  function guardar() {
    if (!a) return;
    const valores = [a.cuotaConsulta, a.cuotaProcedimiento, ...a.medicos.flatMap((m) => [m.cuotaConsulta, m.cuotaProcedimiento])];
    if (valores.some((n) => n != null && (!Number.isFinite(n) || n < 0))) return void toast.error("Los montos deben ser números de 0 en adelante.");
    startTransition(async () => {
      const r = await guardarAcuerdos(a);
      if (r.ok) toast.success("Acuerdos guardados.");
      else toast.error(r.error);
    });
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">
        El cobro de cada consulta es del médico: Lymbika lo administra y le liquida. Aquí va la cuota de Lymbika. Si dejas un monto vacío, ese médico sale como «falta capturar» en vez de inventarlo.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm">
          <span className="font-semibold">Farmacia (POS)</span>
          <Input value={a.farmacia} maxLength={80} onChange={(e) => setA({ ...a, farmacia: e.target.value })} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-semibold">Cuota por consulta (todos)</span>
          <Input inputMode="decimal" value={aTexto(a.cuotaConsulta)} onChange={(e) => setA({ ...a, cuotaConsulta: aNumero(e.target.value) })} placeholder="200" />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-semibold">Cuota por procedimiento (todos)</span>
          <Input inputMode="decimal" value={aTexto(a.cuotaProcedimiento)} onChange={(e) => setA({ ...a, cuotaProcedimiento: aNumero(e.target.value) })} placeholder="Sin definir" />
        </label>
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-bold">Médicos con acuerdo distinto</h3>
        {a.medicos.length === 0 && <p className="text-sm text-slate-500">Todos con la cuota general.</p>}
        {a.medicos.map((m, i) => (
          <div key={`${m.nombre}-${i}`} className="grid grid-cols-[1fr_7rem_7rem_auto] items-end gap-2 text-sm">
            <span className="truncate pb-2 font-medium">{m.nombre}</span>
            <Input inputMode="decimal" aria-label={`Cuota por consulta de ${m.nombre}`} value={aTexto(m.cuotaConsulta)} onChange={(e) => cambiar(i, "cuotaConsulta", e.target.value)} placeholder="Consulta" />
            <Input inputMode="decimal" aria-label={`Cuota por procedimiento de ${m.nombre}`} value={aTexto(m.cuotaProcedimiento)} onChange={(e) => cambiar(i, "cuotaProcedimiento", e.target.value)} placeholder="Proced." />
            <Button type="button" variant="ghost" size="icon" aria-label={`Quitar a ${m.nombre}`} onClick={() => setA({ ...a, medicos: a.medicos.filter((_, j) => j !== i) })}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        ))}
        {sinAcuerdoPropio.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
            <span className="text-slate-500">Con cobros en 60 días (cuota general):</span>
            {sinAcuerdoPropio.map((m) => (
              <button
                key={m.nombre}
                type="button"
                onClick={() => setA({ ...a, medicos: [...a.medicos, { doctor: m.doctor, nombre: m.nombre, cuotaConsulta: a.cuotaConsulta, cuotaProcedimiento: a.cuotaProcedimiento }] })}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                {m.nombre} · {m.lineas}
              </button>
            ))}
          </div>
        )}
      </div>

      <Button type="button" onClick={guardar} disabled={guardando}>
        {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        Guardar acuerdos
      </Button>
    </div>
  );
}
