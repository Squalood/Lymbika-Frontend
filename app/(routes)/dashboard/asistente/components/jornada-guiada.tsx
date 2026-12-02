"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, ClipboardCopy, Eye, Scissors, Siren } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PendienteBandeja } from "@/types/agente";
import { priorizar, relevoDe, textoRelevo, type Nivel } from "./jornada";

/** Lo que pasó al registrar un pendiente: se muestra hasta que la persona sigue. */
export type ResultadoJornada = { titulo: string; quePaso: string; quienSigue: string; paraCuando: string };

const ETIQUETA: Record<Nivel, { texto: string; icono: typeof Siren; clase: string }> = {
  urgencia: { texto: "Urgencia registrada", icono: Siren, clase: "bg-red-50 text-red-800 ring-red-200" },
  cirugia: { texto: "Cirugía próxima", icono: Scissors, clase: "bg-amber-50 text-amber-900 ring-amber-200" },
  avance: { texto: "Avance del caso", icono: ArrowRight, clase: "bg-blue-50 text-blue-800 ring-blue-200" },
  resto: { texto: "Pendiente", icono: CalendarClock, clase: "bg-slate-100 text-slate-700 ring-slate-200" },
};

const claveRetomar = (yo: string | null, hoy: string) => `lymbika:jornada:${yo ?? "anon"}:${hoy}`;

/**
 * Jornada guiada (LOS-002 v1.5, modo sombra N0–N1). Al entrar: una acción en
 * "Empieza aquí" y hasta dos prioridades después, cada una con qué necesita y
 * qué destraba. El botón abre el flujo que ya existe (la ficha del pendiente en
 * la bandeja); el registro lo hace la persona ahí. Tras registrar, muestra qué
 * pasó, quién sigue y para cuándo, y la prioridad se recalcula. Al cierre,
 * prepara el relevo para copiarlo al grupo: el asistente no envía nada.
 */
export default function JornadaGuiada({
  tareas,
  hoy,
  yo,
  nombre,
  cierreCerca,
  necesitaDe,
  resultado,
  onResolver,
  onSeguir,
}: {
  tareas: PendienteBandeja[];
  hoy: string;
  yo: string | null;
  nombre: string | null;
  cierreCerca: boolean;
  necesitaDe: (t: PendienteBandeja) => string;
  resultado: ResultadoJornada | null;
  onResolver: (t: PendienteBandeja) => void;
  onSeguir: () => void;
}) {
  // "Retomar al volver": el último pendiente que abrió hoy y no cerró va primero.
  const [retomar, setRetomar] = useState<string | null>(null);
  useEffect(() => {
    try {
      setRetomar(localStorage.getItem(claveRetomar(yo, hoy)));
    } catch {}
  }, [yo, hoy]);
  const lista = useMemo(() => priorizar(tareas, hoy, necesitaDe, retomar), [tareas, hoy, necesitaDe, retomar]);
  const [primera, ...resto] = lista;
  const siguientes = resto.slice(0, 2);
  const [verRelevo, setVerRelevo] = useState(false);
  const filasRelevo = useMemo(() => relevoDe(tareas, necesitaDe), [tareas, necesitaDe]);

  function resolver(t: PendienteBandeja) {
    try {
      localStorage.setItem(claveRetomar(yo, hoy), t.documentId);
    } catch {}
    setRetomar(t.documentId);
    onResolver(t);
  }

  async function copiarRelevo() {
    try {
      await navigator.clipboard.writeText(textoRelevo(filasRelevo, nombre));
      toast.success("Relevo copiado. Pégalo en el grupo de coordinación y espera el «recibido».");
    } catch {
      toast.error("No se pudo copiar. Selecciona el texto y cópialo a mano.");
    }
  }

  const esRetomada = primera && primera.t.documentId === retomar;

  return (
    <section aria-label="Tu jornada" className="space-y-3 border-b border-slate-100 px-4 py-4 sm:px-6">
      {resultado && (
        <div role="status" className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Quedó registrado: {resultado.titulo}
          </p>
          <dl className="mt-2 grid gap-1 text-[15px] text-emerald-950 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-emerald-700">Qué pasó</dt>
              <dd>{resultado.quePaso}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-emerald-700">Quién sigue</dt>
              <dd>{resultado.quienSigue}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-emerald-700">Para cuándo</dt>
              <dd>{resultado.paraCuando}</dd>
            </div>
          </dl>
          <button type="button" onClick={onSeguir} className="mt-2 text-sm font-semibold text-emerald-800 underline underline-offset-4">
            Entendido
          </button>
        </div>
      )}

      {primera ? (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-2 ring-primary/30">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{esRetomada ? "Retoma donde te quedaste" : "Empieza aquí"}</p>
          <Pastilla nivel={primera.nivel} />
          <h2 className="mt-2 text-xl font-bold leading-snug text-slate-900">{primera.necesita}</h2>
          <p className="mt-1 text-[15px] text-slate-600">
            <span className="font-medium text-slate-800">Al resolverlo: </span>
            {primera.destraba}
          </p>
          <Button className="mt-3 h-12 w-full text-base sm:w-auto" onClick={() => resolver(primera.t)} data-jornada="resolver">
            Resolver ahora <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
          </Button>
        </div>
      ) : (
        <p className="rounded-2xl bg-slate-50 p-4 text-[15px] text-slate-700 ring-1 ring-slate-200">
          No tienes pendientes abiertos. Si llega algo nuevo aparecerá aquí.
        </p>
      )}

      {siguientes.length > 0 && (
        <div>
          <p className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Después</p>
          <ul className="mt-1 divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
            {siguientes.map((p) => (
              <li key={p.t.documentId}>
                <button type="button" onClick={() => resolver(p.t)} className="flex min-h-[56px] w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-slate-900">{p.necesita}</span>
                    <span className="block text-sm text-slate-600">{p.destraba}</span>
                  </span>
                  <Pastilla nivel={p.nivel} corta />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={cn("rounded-2xl p-3 ring-1", cierreCerca ? "bg-amber-50 ring-amber-200" : "ring-slate-200")}>
        <button type="button" onClick={() => setVerRelevo((v) => !v)} className="flex w-full items-center justify-between gap-2 text-left text-[15px] font-semibold text-slate-800" aria-expanded={verRelevo}>
          <span>{cierreCerca ? "Se acerca tu salida: prepara el relevo" : "Preparar relevo"}</span>
          <span className="text-sm font-normal text-slate-500">{filasRelevo.length} abiertos</span>
        </button>
        {verRelevo && (
          <div className="mt-2 space-y-2">
            <ul className="space-y-1 text-sm">
              {filasRelevo.map((f, i) => (
                <li key={i} className="rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                  <span className="font-semibold">{f.folio}</span> · {f.etapa} ·{" "}
                  <span className={cn(!f.responsable && "font-semibold text-red-700")}>{f.responsable ?? "Sin responsable"}</span> ·{" "}
                  <span className={cn(!f.fecha && "font-semibold text-red-700")}>{f.fecha ?? "Sin fecha"}</span>
                </li>
              ))}
            </ul>
            {filasRelevo.some((f) => !f.responsable || !f.fecha) && (
              <p className="flex items-start gap-2 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> Asigna responsable y fecha a lo marcado antes de entregar.
              </p>
            )}
            <Button variant="outline" className="h-11 w-full sm:w-auto" onClick={() => void copiarRelevo()}>
              <ClipboardCopy className="mr-1 h-4 w-4" aria-hidden /> Copiar relevo
            </Button>
          </div>
        )}
      </div>

      <p className="flex items-center gap-1.5 px-1 text-xs text-slate-500">
        <Eye className="h-3.5 w-3.5" aria-hidden /> El asistente ordena y sugiere; tú registras cada decisión.
      </p>
    </section>
  );
}

function Pastilla({ nivel, corta }: { nivel: Nivel; corta?: boolean }) {
  const e = ETIQUETA[nivel];
  const Icono = e.icono;
  return (
    <span className={cn("mt-2 inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1", e.clase, corta && "mt-0")}>
      <Icono className="h-3.5 w-3.5" aria-hidden /> {corta ? e.texto.split(" ")[0] : e.texto}
    </span>
  );
}
