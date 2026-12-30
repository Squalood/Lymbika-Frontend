"use client";

/** Dentro del consultorio, para el médico general: cronómetro, procedimientos y «Siguiente paciente». */
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, LoaderCircle, SkipForward } from "lucide-react";
import { miCuenta } from "./acciones";
import Cronometro from "./cronometro";
import Procedimientos from "./procedimientos";
import type { Cuenta } from "./tipos";
import { useContador } from "./use-contador";

export default function BarraConsulta({ consulta, farmacia, desde, recetaSinEnviar, onSiguiente, onTerminar, onReferir, onEstudios, onSeguimiento }: { consulta: string; farmacia: string; desde: number; recetaSinEnviar: boolean; onSiguiente: () => Promise<void>; onTerminar: () => Promise<void>; onReferir: () => void; onEstudios: () => void; onSeguimiento: () => void }) {
  const [cuenta, setCuenta] = useState<Cuenta | null>(null);
  const leer = useCallback(async () => {
    const r = await miCuenta().catch(() => null);
    if (r?.ok) setCuenta(r.data);
  }, []);
  useEffect(() => void leer(), [leer]);
  const [ocupado, setOcupado] = useState(false);
  const correr = async (f: () => Promise<void>) => {
    setOcupado(true);
    await f();
    setOcupado(false);
  };
  const lugar = cuenta?.lugares.find((l) => l.farmacia === farmacia);
  return (
    <section className="rounded-2xl border bg-background p-3" aria-label="Consulta en curso">
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#102443]">{lugar?.nombre ?? "En consulta"}</span>
          <Cronometro key={consulta} desde={desde} />
        </span>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => void correr(onSiguiente)}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#2459E8] px-4 text-[15px] font-semibold text-white disabled:opacity-60"
        >
          {ocupado ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <SkipForward className="h-5 w-5" />} Siguiente paciente
        </button>
      </div>
      {recetaSinEnviar && <p className="mt-2 text-xs font-medium text-amber-700">La receta aún no se envía a la farmacia.</p>}
      <div className="mt-2 grid grid-cols-4 gap-1.5 text-[13px] font-semibold text-[#102443]">
        {([["Referir", onReferir], ["Estudios", onEstudios], ["Seguir", onSeguimiento], ["Terminar", () => void correr(onTerminar)]] as const).map(([t, f]) => (
          <button key={t} type="button" disabled={ocupado} onClick={f} className="min-h-11 rounded-xl bg-slate-100 px-1">{t}</button>
        ))}
      </div>
      {cuenta && lugar && <Conteo cuenta={cuenta} lugar={lugar} consulta={consulta} leer={leer} />}
    </section>
  );
}

function Conteo({ cuenta, lugar, consulta, leer }: { cuenta: Cuenta; lugar: Cuenta["lugares"][number]; consulta: string; leer: () => Promise<void> }) {
  const { vigentes, sumar, deshacer } = useContador({ usuario: cuenta.usuario, movimientos: cuenta.movimientosHoy, alGuardar: leer, alFallar: (e) => toast.error(e) });
  const n = vigentes.filter((m) => m.tipo === "procedimiento" && m.consulta === consulta).length;
  return (
    <details className="group mt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-[#2459E8]">Procedimientos{n ? ` · ${n}` : ""} <ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
      <Procedimientos lugar={lugar} vigentes={vigentes} consulta={consulta} onQuitar={deshacer} onSumar={(nombre) => sumar({ tipo: "procedimiento", lugar: lugar.clave, nombre, metodo: "efectivo", consulta })} />
    </details>
  );
}
