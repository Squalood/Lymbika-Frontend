"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { MiCita } from "@/app/data/services/citas-service";
import { Button } from "@/components/ui/button";
import { cancelarCita, TEXTO_ESTADO, urlCalendario, type EstadoCita } from "@/lib/citas";
import { whatsappLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const LIMA = "h-auto min-h-11 rounded-full bg-[#c8f031] px-5 font-bold text-navy hover:bg-[#c8f031] hover:brightness-95";
const BORDE = "h-auto min-h-11 rounded-full border bg-white px-5 font-semibold text-navy hover:border-primary hover:bg-white hover:text-primary";
const ETIQUETA: Record<EstadoCita, string> = {
  apartada: "bg-amber-100 text-amber-900",
  confirmada: "bg-emerald-100 text-emerald-900",
  cancelada: "bg-slate-200 text-slate-700",
  asistio: "bg-blue-100 text-blue-900",
  no_asistio: "bg-slate-200 text-slate-700",
};

export default function MisCitas({ proximas, anteriores, whatsapp }: { proximas: MiCita[]; anteriores: MiCita[]; whatsapp: string }) {
  return (
    <div className="mt-6 space-y-10">
      <section aria-labelledby="proximas">
        <h2 id="proximas" className="text-xl font-bold text-navy">
          Próximas
        </h2>
        {proximas.length ? (
          <ul className="mt-3 space-y-4">
            {proximas.map((c) => (
              <Cita key={c.token} cita={c} whatsapp={whatsapp} />
            ))}
          </ul>
        ) : (
          <div className="mt-3 rounded-3xl border bg-white p-6">
            <p className="text-muted-foreground">No tienes citas próximas. Las que apartes con tu sesión iniciada salen aquí.</p>
            <Button asChild className={cn("mt-4", LIMA)}>
              <Link href="/doctor-catalog">Buscar un especialista</Link>
            </Button>
          </div>
        )}
      </section>
      {anteriores.length > 0 && (
        <section aria-labelledby="anteriores">
          <h2 id="anteriores" className="text-xl font-bold text-navy">
            Anteriores y canceladas
          </h2>
          <ul className="mt-3 space-y-4">
            {anteriores.map((c) => (
              <Cita key={c.token} cita={c} whatsapp={whatsapp} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Cita({ cita: c, whatsapp }: { cita: MiCita; whatsapp: string }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const { titulo, texto } = TEXTO_ESTADO[c.estado];
  const vigente = c.estado === "apartada" || c.estado === "confirmada";

  const cancelar = async () => {
    setCancelando(true);
    const r = await cancelarCita(c.token);
    setCancelando(false);
    setConfirmar(false);
    if (!r.ok) return void toast.error(r.mensaje);
    toast.success("Tu cita quedó cancelada.");
    router.refresh();
  };

  return (
    <li className="rounded-3xl border bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-lg font-bold text-navy first-letter:uppercase">{c.cuando}</p>
        <span className={cn("rounded-full px-3 py-1 text-xs font-bold", ETIQUETA[c.estado])}>{titulo}</span>
      </div>
      {c.doctor && (
        <Link href={`/doctor/${encodeURIComponent(c.doctor.slug)}`} className="font-semibold text-primary hover:underline">
          {c.doctor.nombre}
        </Link>
      )}
      <p className="mt-1 text-sm text-muted-foreground">{[c.paciente, c.lugar, c.folio].filter(Boolean).join(" · ")}</p>
      {c.puedeCancelar && <p className="mt-2 text-sm text-navy/80">{texto}</p>}

      {confirmar ? (
        <div className="mt-4 rounded-2xl border p-4">
          <p className="font-semibold text-navy">¿Cancelar esta cita? La hora quedará libre para otra persona.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="destructive" className="h-auto min-h-11 rounded-full px-5" onClick={cancelar} disabled={cancelando}>
              {cancelando ? "Cancelando…" : "Sí, cancelar"}
            </Button>
            <Button className={BORDE} onClick={() => setConfirmar(false)} disabled={cancelando}>
              No, conservarla
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {c.puedeCancelar && (
            <Button asChild className={LIMA}>
              <a href={urlCalendario(c.token)}>Agregar a mi calendario</a>
            </Button>
          )}
          {vigente && (
            <Button asChild className={BORDE}>
              <a
                href={whatsappLink(whatsapp, `Hola, ${c.puedeCancelar ? "quiero cambiar el horario de mi cita" : "tengo una duda sobre mi cita"}. Folio ${c.folio}${c.doctor ? ` con ${c.doctor.nombre}` : ""} (${c.cuando}).`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {c.puedeCancelar ? "Cambiar horario" : "Escribir por WhatsApp"}
              </a>
            </Button>
          )}
          {c.puedeCancelar && (
            <Button className={BORDE} onClick={() => setConfirmar(true)}>
              Cancelar cita
            </Button>
          )}
          {!vigente && c.doctor && (
            <Button asChild className={BORDE}>
              <Link href={`/doctor/${encodeURIComponent(c.doctor.slug)}`}>Apartar de nuevo</Link>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
