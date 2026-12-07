"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Copy, MessageCircle, Send, Siren, Stethoscope, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { marcarEsperandoRespuesta } from "@/app/data/actions/agente-actions";
import type { TarjetaAgente } from "@/types/agente";
import { hrefCaso } from "./texto-seguro";
import { pacienteDeFolio } from "./sin-folio";

/**
 * Tarjetas del triage de WhatsApp. El asistente nunca le escribe al contacto:
 * aquí la persona copia el mensaje o lo abre en su WhatsApp y lo envía ella.
 * Al usar los botones de la respuesta, el caso queda "esperando respuesta"
 * (sin recordatorios ni presión al contacto). Los enlaces son solo de wa.me
 * (los valida el Server Action).
 */

const ORIGEN: Record<"google" | "doctoralia" | "whatsapp", string> = {
  google: "Horarios verificados en Google Calendar",
  doctoralia: "Horarios que revisaste en Doctoralia",
  whatsapp: "Horarios que dio el médico por WhatsApp",
};

function copiar(texto: string) {
  return navigator.clipboard
    .writeText(texto)
    .then(() => true)
    .catch(() => false);
}

function Botones({ texto, enlace, etiquetaAbrir, onUsado }: { texto: string; enlace: string | null; etiquetaAbrir: string; onUsado?: () => void }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {enlace && (
        <Button asChild size="lg" className="h-11 bg-green-600 text-white hover:bg-green-700">
          <a href={enlace} target="_blank" rel="noopener noreferrer" onClick={() => onUsado?.()}>
            <Send className="mr-2 h-4 w-4" aria-hidden />
            {etiquetaAbrir}
          </a>
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="h-11"
        onClick={async () => {
          if (await copiar(texto)) {
            setCopiado(true);
            onUsado?.();
            toast.success("Mensaje copiado.");
          } else toast.error("No se pudo copiar; selecciona el texto y cópialo a mano.");
        }}
      >
        {copiado ? <Check className="mr-2 h-4 w-4" aria-hidden /> : <Copy className="mr-2 h-4 w-4" aria-hidden />}
        {copiado ? "Copiado" : "Copiar mensaje"}
      </Button>
    </div>
  );
}

export default function TarjetaWhatsapp({ tarjeta }: { tarjeta: TarjetaAgente }) {
  const [enviada, setEnviada] = useState(false);

  if (tarjeta.tipo === "respuesta_whatsapp") {
    const marcar = () => {
      if (enviada) return;
      setEnviada(true);
      if (tarjeta.casoDocumentId) {
        void marcarEsperandoRespuesta(tarjeta.casoDocumentId).then((r) => {
          if (!r.ok) toast.error(r.error);
        });
      }
    };
    return (
      <section aria-label={`Respuesta para WhatsApp ${tarjeta.para ?? ""}`} className="space-y-3 rounded-2xl border border-l-4 border-green-200 border-l-green-500 bg-background p-4 shadow-sm animate-in fade-in-0 slide-in-from-bottom-2">
        <header className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
            <MessageCircle className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-green-800 ring-1 ring-green-200">Respuesta lista para enviar</span>
            <p className="text-lg font-bold">
              Para {tarjeta.para ?? "el contacto"}
              {tarjeta.telefono && <span className="ml-1 text-sm font-medium text-muted-foreground">({tarjeta.telefono})</span>}
            </p>
            <p className="text-xs text-muted-foreground">
              {ORIGEN[tarjeta.origenHorarios]} · {tarjeta.doctor}
              {tarjeta.folio && (
                <>
                  {" · "}
                  <Link href={hrefCaso(tarjeta.folio, tarjeta.casoDocumentId)} className="font-medium text-primary hover:underline">
                    Ver caso
                  </Link>
                </>
              )}
            </p>
          </div>
        </header>
        <p className="whitespace-pre-wrap rounded-xl bg-green-50/60 p-3 text-[15px] leading-relaxed ring-1 ring-green-100">{tarjeta.texto}</p>
        <Botones texto={tarjeta.texto} enlace={tarjeta.enlace} etiquetaAbrir="Abrir en WhatsApp" onUsado={marcar} />
        <p className={cn("text-xs", enviada ? "text-green-800" : "text-muted-foreground")}>
          {enviada
            ? tarjeta.casoDocumentId
              ? "✅ Listo: el contacto quedó como “esperando respuesta”. Cuando conteste, pégame lo que dijo."
              : "✅ Listo. Cuando conteste, pégame lo que dijo."
            : "Revísalo y envíalo tú. El asistente no le escribe al contacto ni le manda recordatorios."}
        </p>
      </section>
    );
  }

  if (tarjeta.tipo === "mensaje_medico") {
    return (
      <section aria-label={`Mensaje para ${tarjeta.doctor}`} className="space-y-3 rounded-2xl border border-l-4 border-sky-200 border-l-sky-500 bg-background p-4 shadow-sm animate-in fade-in-0 slide-in-from-bottom-2">
        <header className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700">
            <Stethoscope className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <span className="inline-block rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-800 ring-1 ring-sky-200">Pedir agenda al médico</span>
            <p className="text-lg font-bold">{tarjeta.doctor}</p>
          </div>
        </header>
        <p className="whitespace-pre-wrap rounded-xl bg-sky-50/60 p-3 text-[15px] leading-relaxed ring-1 ring-sky-100">{tarjeta.texto}</p>
        <Botones texto={tarjeta.texto} enlace={tarjeta.enlace} etiquetaAbrir={`Abrir WhatsApp de ${tarjeta.doctor}`} />
        <p className="text-xs text-muted-foreground">Cuando el médico te dé horarios, pégamelos y armo la respuesta para el contacto.</p>
      </section>
    );
  }

  if (tarjeta.tipo === "aviso_tarea") {
    const nombre = tarjeta.para.split(" ")[0];
    return (
      <section aria-label={`Avisar a ${tarjeta.para}`} className="space-y-3 rounded-2xl border border-l-4 border-emerald-200 border-l-emerald-500 bg-gradient-to-br from-emerald-50/70 to-white p-4 shadow-sm animate-in fade-in-0 slide-in-from-bottom-2">
        <header className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Send className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800 ring-1 ring-emerald-200">Tarea creada</span>
            <p className="text-lg font-bold">Avísale a {nombre}</p>
          </div>
        </header>
        <p className="whitespace-pre-wrap rounded-xl bg-white p-3 text-[15px] leading-relaxed ring-1 ring-emerald-100">{tarjeta.texto}</p>
        <Botones texto={tarjeta.texto} enlace={tarjeta.enlace} etiquetaAbrir={`Avisar a ${nombre} por WhatsApp`} />
        {!tarjeta.enlace && <p className="text-xs text-muted-foreground">{nombre} no tiene WhatsApp en Configuración › Equipo: copia el mensaje y mándaselo tú.</p>}
      </section>
    );
  }

  // Escalado a una persona
  return (
    <section
      aria-label={`Escalado a ${tarjeta.destino ?? "el equipo"}`}
      className={cn(
        "space-y-3 rounded-2xl border border-l-4 bg-background p-4 shadow-sm animate-in fade-in-0 slide-in-from-bottom-2",
        tarjeta.automatico ? "border-red-200 border-l-red-500" : "border-amber-200 border-l-amber-500"
      )}
    >
      <header className="flex items-start gap-3">
        <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", tarjeta.automatico ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>
          {tarjeta.automatico ? <Siren className="h-5 w-5" aria-hidden /> : <UserRoundCheck className="h-5 w-5" aria-hidden />}
        </span>
        <div className="min-w-0">
          <span
            className={cn(
              "inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1",
              tarjeta.automatico ? "bg-red-50 text-red-800 ring-red-200" : "bg-amber-50 text-amber-900 ring-amber-200"
            )}
          >
            Lo atiende una persona
          </span>
          <p className="text-lg font-bold">
            {tarjeta.destino ? `Escalado a ${tarjeta.destino}` : "Escalado al equipo"}
            {tarjeta.disponible === false && <span className="ml-2 text-xs font-medium text-muted-foreground">(fuera de su horario)</span>}
          </p>
          <p className="text-xs text-muted-foreground">
            {tarjeta.motivo}
            {tarjeta.folio && (
              <>
                {" · "}
                <Link href={hrefCaso(tarjeta.folio, tarjeta.casoDocumentId)} className="font-medium text-primary hover:underline">
                  {pacienteDeFolio(tarjeta.folio) ?? "Ver caso"}
                </Link>
              </>
            )}
          </p>
        </div>
      </header>
      <p className="rounded-xl bg-muted/50 p-3 text-[15px] leading-relaxed">{tarjeta.resumen}</p>
      {tarjeta.enlace ? (
        <Botones texto={tarjeta.resumen} enlace={tarjeta.enlace} etiquetaAbrir={`Avisar a ${tarjeta.destino ?? "la persona"} por WhatsApp`} />
      ) : (
        <p className="text-xs text-muted-foreground">
          Ya tiene la tarea en su dashboard.{tarjeta.destino ? ` ${tarjeta.destino} no tiene WhatsApp en su perfil para avisarle desde aquí.` : ""}
        </p>
      )}
    </section>
  );
}
