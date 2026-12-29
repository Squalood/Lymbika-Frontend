"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { hoyJuarez as hoyLocal } from "@/lib/dia-juarez";
import { cerrarTareasPreoperatorias, leerRealizada, responderRealizada, type RespuestaRealizada, type VistaRealizada } from "@/app/data/actions/cirugia-realizada-actions";

/**
 * «¿Ya se realizó?» (28-dic-2026, Dr. Parra): la cirugía cuya fecha pasó sin registrar no se muestra
 * como atrasada; se pregunta con cuatro respuestas. La usan el Inicio del médico y el expediente de
 * Operación (mismo componente, mismas reglas; los permisos los decide Strapi). Si ya se operó,
 * propone cerrar las tareas que solo servían antes de operar (Strapi nunca propone cobro, estudios
 * ni seguimiento). Doble toque y falta de conexión no cambian nada.
 */

const dia = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const NAVY = "#102443";

type Props = {
  caso: string;
  /** Si ya se tiene (p. ej. del aviso), no se pide otra vez; si no, se lee al montar. */
  paciente?: string | null;
  fecha?: string | null;
  /** Terminó todo (respondió y, si aplica, decidió sobre las tareas). */
  onListo?: (v: VistaRealizada | null) => void;
  /** Cuando no hay nada que preguntar ni proponer, no se pinta nada. */
  compacto?: boolean;
  /** Algo más que solo vale mientras se pregunta (p. ej. «Ahora no» en Inicio). */
  mientrasPregunta?: React.ReactNode;
};

export default function YaSeRealizo({ caso, paciente, fecha, onListo, compacto, mientrasPregunta }: Props) {
  const [v, setV] = useState<VistaRealizada | null>(paciente !== undefined && fecha ? ({ caso, paciente, fecha, pregunta: true } as VistaRealizada) : null);
  const [leyendo, setLeyendo] = useState(!(paciente !== undefined && fecha));
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<RespuestaRealizada | null>(null);
  const [otraFecha, setOtraFecha] = useState("");
  const [hecho, setHecho] = useState<string | null>(null);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [cerradas, setCerradas] = useState<number | null>(null);

  useEffect(() => {
    if (!leyendo) return;
    let vivo = true;
    leerRealizada(caso)
      .then((r) => vivo && r.ok && setV(r.data))
      .catch(() => undefined)
      .finally(() => vivo && setLeyendo(false));
    return () => {
      vivo = false;
    };
  }, [caso, leyendo]);

  async function correr<T>(fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, despues: (d: T) => void) {
    if (ocupado) return; // doble toque: el segundo no hace nada
    setOcupado(true);
    setError(null);
    let r: { ok: true; data: T } | { ok: false; error: string };
    try {
      r = await fn();
    } catch {
      r = { ok: false, error: "Sin conexión. No se hizo nada; intenta de nuevo." };
    }
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    despues(r.data);
  }

  const responder = (respuesta: RespuestaRealizada, f?: string) =>
    correr(
      () => responderRealizada(caso, respuesta, f ?? null),
      (d) => {
        setV(d);
        setEligiendo(null);
        setHecho(d.hecho ?? "Listo.");
        const propuestas = d.tareasPreoperatorias ?? [];
        setMarcadas(propuestas.filter((t) => t.marcada !== false).map((t) => t.id)); // en duda: desmarcada
        if (!propuestas.length) onListo?.(d);
      },
    );

  const cerrar = () =>
    correr(
      () => cerrarTareasPreoperatorias(caso, marcadas),
      (d) => {
        setCerradas(d.cerradas ?? 0);
        setV(d);
        onListo?.(d);
      },
    );

  if (leyendo) return compacto ? null : <p className="text-[13px] text-slate-500">Revisando la cirugía…</p>;
  if (!v) return null;
  const propuestas = v.tareasPreoperatorias ?? [];
  if (!v.pregunta && !hecho && compacto) return null;
  const nombre = v.paciente ?? paciente ?? "el paciente";
  const hoy = hoyLocal();

  return (
    <div className="space-y-3" aria-busy={ocupado}>
      {v.pregunta && !hecho && (
        <>
          <div>
            <p className="text-[15px] font-semibold leading-snug" style={{ color: NAVY }}>
              ¿Ya se realizó la cirugía de {nombre}?
            </p>
            {v.fecha && <p className="mt-0.5 text-[13px] text-slate-500">Estaba programada para el {dia(v.fecha)}.</p>}
          </div>
          {!eligiendo && (
            <div className="grid grid-cols-2 gap-2">
              <Boton principal onClick={() => responder("si_ese_dia")} disabled={ocupado}>
                {ocupado ? "Guardando…" : "Sí, ese día"}
              </Boton>
              <Boton onClick={() => setEligiendo("si_otra_fecha")} disabled={ocupado}>
                Sí, otra fecha
              </Boton>
              <Boton onClick={() => setEligiendo("reprogramada")} disabled={ocupado}>
                Se reprogramó
              </Boton>
              <Boton onClick={() => setEligiendo("cancelada")} disabled={ocupado}>
                Se canceló
              </Boton>
            </div>
          )}
          {eligiendo && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              {eligiendo !== "cancelada" && (
                <label className="block text-[13px] font-semibold text-slate-600">
                  {eligiendo === "si_otra_fecha" ? "¿Qué día se operó?" : "Fecha nueva (si ya la sabes)"}
                  <input
                    type="date"
                    value={otraFecha}
                    onChange={(e) => setOtraFecha(e.target.value)}
                    {...(eligiendo === "si_otra_fecha" ? { max: hoy } : { min: hoy })}
                    className="mt-1 block h-11 w-full rounded-xl bg-white px-3 text-[15px] ring-1 ring-slate-200"
                  />
                </label>
              )}
              {eligiendo !== "si_otra_fecha" && <p className="text-[13px] text-slate-600">Le aviso a Lymbika para que actualice el caso. El caso no se cambia solo.</p>}
              <div className="flex gap-2">
                <Boton principal onClick={() => responder(eligiendo, otraFecha || undefined)} disabled={ocupado || (eligiendo === "si_otra_fecha" && !otraFecha)}>
                  {ocupado ? "Guardando…" : eligiendo === "si_otra_fecha" ? "Guardar" : "Avisar a Lymbika"}
                </Boton>
                <Boton onClick={() => (setEligiendo(null), setOtraFecha(""))} disabled={ocupado}>
                  Cancelar
                </Boton>
              </div>
            </div>
          )}
          {!eligiendo && mientrasPregunta}
        </>
      )}

      {hecho && (
        <p className="flex items-start gap-1.5 text-[15px] font-semibold leading-snug" style={{ color: NAVY }}>
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00B7AD]" aria-hidden /> {hecho}
        </p>
      )}

      {hecho && propuestas.length > 0 && cerradas === null && (
        <div className="space-y-2 rounded-xl bg-[#eef4ff] p-3">
          <p className="text-[13px] font-semibold" style={{ color: NAVY }}>
            Estas tareas solo servían antes de operar. ¿Las cierro?
          </p>
          <ul className="space-y-1.5">
            {propuestas.map((t) => (
              <li key={t.id}>
                <label className="flex items-start gap-2 text-[13px] text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={marcadas.includes(t.id)}
                    onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, t.id] : m.filter((x) => x !== t.id)))}
                  />
                  <span>
                    {t.titulo ?? "Tarea"}
                    {t.marcada === false && <span className="block text-[12px] text-slate-500">No estoy seguro de que ya no sirva: márcala si quieres cerrarla.</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="text-[12px] text-slate-500">Cobro, estudios, alta, egreso, equipo, incapacidad, seguro, patología y seguimiento no se tocan.</p>
          <div className="flex gap-2">
            <Boton principal onClick={cerrar} disabled={ocupado || !marcadas.length}>
              {ocupado ? "Cerrando…" : `Cerrar ${marcadas.length === 1 ? "esta" : `estas ${marcadas.length}`}`}
            </Boton>
            <Boton onClick={() => (setCerradas(0), onListo?.(v))} disabled={ocupado}>
              Dejarlas abiertas
            </Boton>
          </div>
        </div>
      )}
      {cerradas !== null && cerradas > 0 && <p className="text-[13px] font-medium text-[#2459E8]">Cerré {cerradas === 1 ? "1 tarea" : `${cerradas} tareas`}.</p>}

      {error && (
        <p role="alert" className="text-[13px] font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Boton({ principal, children, ...p }: { principal?: boolean; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={`h-11 flex-1 rounded-xl px-2 text-[14px] font-bold transition disabled:opacity-50 ${principal ? "text-white hover:brightness-110" : "bg-white text-[#102443] ring-1 ring-slate-200 hover:ring-[#2459E8]/40"}`}
      style={principal ? { background: NAVY } : undefined}
    >
      {children}
    </button>
  );
}
