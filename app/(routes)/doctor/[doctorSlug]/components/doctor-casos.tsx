"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccionCaso } from "@/lib/doctor-perfil";
import { cn } from "@/lib/utils";
import BotonCita, { type DatosCita } from "./boton-cita";
import { BOTON_BORDE, BOTON_LIMA } from "./estilos";
import Seccion from "./seccion";

export type CasoPerfil = {
  id: number;
  chip: string;
  titulo: string;
  frase?: string;
  oferta?: string;
  incluye: string[];
  precio?: string;
  nota?: string;
  motivo?: string;
  principal: { texto: string; accion: AccionCaso };
  secundario?: { texto: string; accion: AccionCaso };
};

/** "¿Qué te está pasando?": el paciente elige su caso y ve qué incluye y cómo seguir. */
export default function DoctorCasos({ casos, cita }: { casos: CasoPerfil[]; cita: DatosCita }) {
  const [elegido, setElegido] = useState(0);
  if (casos.length === 0) return null;
  const c = casos[elegido];

  return (
    <Seccion id="casos" kicker="Tu caso" titulo="¿Qué te está pasando?">
      <div className="flex flex-wrap gap-2">
        {casos.map((x, i) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={i === elegido}
            onClick={() => setElegido(i)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-semibold transition",
              i === elegido ? "border-navy bg-navy text-white" : "bg-white text-navy hover:border-primary hover:text-primary"
            )}
          >
            {x.chip}
          </button>
        ))}
      </div>

      <article className="mt-4 grid gap-6 rounded-3xl border bg-white p-6 shadow-sm md:grid-cols-2" aria-live="polite">
        <div>
          <h3 className="text-xl font-bold text-navy">{c.titulo}</h3>
          {c.frase && <p className="mt-3 border-l-4 border-[#c8f031] pl-4 text-lg text-navy/80">“{c.frase}”</p>}
          {(c.precio || c.nota) && (
            <p className="mt-5 flex flex-wrap items-baseline gap-x-3">
              {c.precio && <span className="text-2xl font-extrabold text-navy">{c.precio}</span>}
              {c.nota && <span className="text-sm text-muted-foreground">{c.nota}</span>}
            </p>
          )}
        </div>
        <div className="flex flex-col">
          {c.oferta && <p className="text-sm font-semibold uppercase tracking-wider text-primary">{c.oferta}</p>}
          <ul className="mt-3 space-y-2">
            {c.incluye.map((t) => (
              <li key={t} className="flex items-start gap-2 text-navy/85">
                <Check className="mt-1 h-4 w-4 shrink-0 text-[#0f9d8a]" aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Accion {...c.principal} motivo={c.motivo} cita={cita} className={BOTON_LIMA} />
            {c.secundario && <Accion {...c.secundario} motivo={c.motivo} cita={cita} className={BOTON_BORDE} />}
          </div>
        </div>
      </article>
    </Seccion>
  );
}

function Accion({
  texto,
  accion,
  motivo,
  cita,
  className,
}: {
  texto: string;
  accion: AccionCaso;
  motivo?: string;
  cita: DatosCita;
  className: string;
}) {
  if (accion.tipo === "pagina") {
    return (
      <Button asChild className={className}>
        <Link href={accion.href}>{texto}</Link>
      </Button>
    );
  }
  return (
    <BotonCita cita={cita} motivo={motivo} soloWhatsapp={accion.tipo === "whatsapp"} className={className}>
      {texto}
    </BotonCita>
  );
}
