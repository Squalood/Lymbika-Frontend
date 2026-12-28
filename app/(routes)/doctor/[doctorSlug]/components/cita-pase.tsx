"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { vincularCita } from "@/app/data/actions/citas-actions";
import { cancelarCita, partesFecha, TEXTO_ESTADO, urlCalendario, type CitaGuardada, type PaseCita } from "@/lib/citas";
import { hora12 } from "@/lib/doctor-perfil";
import { whatsappLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import type { DatosCita } from "./boton-cita";
import { BOTON_BORDE, BOTON_LIMA } from "./estilos";

const ETAPAS = ["Apartada", "Confirmada", "Consulta"];

type Props = {
  token: string;
  pase: PaseCita;
  cita: DatosCita;
  /** Todas las de este teléfono con el doctor; con más de una se puede elegir cuál ver. */
  citas: CitaGuardada[];
  onElegir: (token: string) => void;
  onCancelada: (pase: PaseCita) => void;
  onEnCuenta: () => void;
  onOtra: () => void;
};

/** Pase de la cita apartada desde este teléfono: estado al momento, calendario y cancelar. */
export default function CitaPase({ token, pase, cita, citas, onElegir, onCancelada, onEnCuenta, onOtra }: Props) {
  const [confirmar, setConfirmar] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const estado = TEXTO_ESTADO[pase.estado];
  const f = partesFecha(pase.fecha);
  const wa = (texto: string) => whatsappLink(cita.whatsapp, `${texto} Folio ${pase.folio} con ${cita.nombre} (${pase.cuando}).`);

  const cancelar = async () => {
    setCancelando(true);
    const r = await cancelarCita(token);
    setCancelando(false);
    setConfirmar(false);
    if (r.ok) onCancelada(r.datos);
    else toast.error(r.mensaje);
  };

  const guardarEnCuenta = async () => {
    setGuardando(true);
    const r = await vincularCita(token);
    setGuardando(false);
    if (!r.ok) return void toast.error(r.mensaje);
    toast.success("Guardada. La ves en Mis citas desde cualquier dispositivo.");
    onEnCuenta();
  };
  const ENLACE = "block w-full rounded-2xl bg-primary/5 px-4 py-3 text-center text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-60";

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
      <div className="mx-auto max-w-lg space-y-5">
        {citas.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {citas.map((c) => {
              const p = partesFecha(c.pase.fecha);
              return (
                <button
                  key={c.token}
                  type="button"
                  aria-pressed={c.token === token}
                  onClick={() => onElegir(c.token)}
                  className={cn(
                    "rounded-full border px-4 py-2 text-sm font-semibold transition",
                    c.token === token ? "border-navy bg-navy text-white" : "bg-white text-navy hover:border-primary"
                  )}
                >
                  {`${c.pase.paciente.split(" ")[0]} · ${p.dia} ${p.numero} ${p.mes}`}
                </button>
              );
            })}
          </div>
        )}
        <div aria-live="polite">
          <h3 className="text-2xl font-bold text-navy">{estado.titulo}</h3>
          <p className="mt-1 text-muted-foreground">{estado.texto}</p>
          {pase.estado !== "cancelada" && (
            <ol className="mt-4 grid grid-cols-3 gap-2 text-xs font-semibold">
              {ETAPAS.map((e, i) => (
                <li key={e} className={i < estado.avance ? "text-navy" : "text-muted-foreground"}>
                  <span className={cn("mb-1.5 block h-1.5 rounded-full", i < estado.avance ? "bg-primary" : "bg-slate-200")} aria-hidden />
                  {e}
                </li>
              ))}
            </ol>
          )}
        </div>

        <section aria-label="Pase de cita" className="rounded-3xl p-6 text-white" style={FONDO_RED}>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">Pase de cita · {pase.folio}</p>
          <p className="mt-1 text-lg font-bold">{cita.nombre}</p>
          <dl className="mt-5 grid grid-cols-2 gap-4">
            <Dato etiqueta="Fecha">
              <span className="text-lg font-bold first-letter:uppercase">{`${f.dia} ${f.numero} ${f.mes}`}</span>
            </Dato>
            <Dato etiqueta="Hora">
              <span className="text-lg font-bold">{hora12(pase.hora)}</span>
            </Dato>
            <Dato etiqueta="Paciente">{pase.paciente}</Dato>
            {(pase.lugar || cita.mapsUrl) && (
              <Dato etiqueta="Lugar">
                {pase.lugar}
                {cita.mapsUrl && (
                  <a href={cita.mapsUrl} target="_blank" rel="noopener noreferrer" className="block font-semibold text-[#c8f031] hover:underline">
                    Cómo llegar
                  </a>
                )}
              </Dato>
            )}
          </dl>
        </section>

        {cita.sesion ? (
          pase.enCuenta ? (
            <Link href="/dashboard/citas" className={ENLACE}>
              Ver todas mis citas
            </Link>
          ) : (
            <button type="button" onClick={guardarEnCuenta} disabled={guardando} className={ENLACE}>
              {guardando ? "Guardando…" : "Guardar en mi cuenta para verla en cualquier dispositivo"}
            </button>
          )
        ) : (
          <Link href={`/signin?callbackUrl=${encodeURIComponent(pase.enCuenta ? "/dashboard/citas" : `/doctor/${cita.slug}?cita=1`)}`} className={ENLACE}>
            Inicia sesión para verla en cualquier dispositivo
          </Link>
        )}

        {pase.puedeCancelar ? (
          confirmar ? (
            <div className="rounded-2xl border p-4 text-center">
              <p className="font-semibold text-navy">¿Cancelar tu cita del {pase.cuando}?</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button className={BOTON_BORDE} onClick={() => setConfirmar(false)} disabled={cancelando}>
                  No, conservarla
                </Button>
                <Button variant="destructive" className="h-auto min-h-12 whitespace-normal rounded-full" onClick={cancelar} disabled={cancelando}>
                  {cancelando ? "Cancelando…" : "Sí, cancelar"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <Button asChild className={cn("sm:col-span-2", BOTON_LIMA)}>
                <a href={urlCalendario(token)}>Agregar a mi calendario</a>
              </Button>
              <Button asChild className={BOTON_BORDE}>
                <a href={wa("Hola, quiero cambiar el horario de mi cita.")} target="_blank" rel="noopener noreferrer">
                  Cambiar horario
                </a>
              </Button>
              <Button className={BOTON_BORDE} onClick={() => setConfirmar(true)}>
                Cancelar cita
              </Button>
              <Button className={cn("sm:col-span-2", BOTON_BORDE)} onClick={onOtra}>
                Apartar otra cita
              </Button>
            </div>
          )
        ) : (
          <Button className={cn("w-full", BOTON_LIMA)} onClick={onOtra}>
            Apartar otra cita
          </Button>
        )}
        <a
          href={wa("Hola, tengo una duda sobre mi cita.")}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-center text-sm font-semibold text-primary hover:underline"
        >
          Tengo una duda, escribir por WhatsApp
        </a>
      </div>
    </div>
  );
}

/** Mientras se leen las citas guardadas. */
export function PaseSkeleton() {
  return (
    <div role="status" className="flex-1 p-5 sm:p-6">
      <span className="sr-only">Buscando tu cita…</span>
      <div className="mx-auto max-w-lg">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-2 h-5 w-full" />
        <Skeleton className="mt-5 h-6 w-full" />
        <Skeleton className="mt-5 h-60 rounded-3xl" />
        <Skeleton className="mt-5 h-12 rounded-full" />
      </div>
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-blue-100">{etiqueta}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}
