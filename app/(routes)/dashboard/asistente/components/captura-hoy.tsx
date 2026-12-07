"use client";

import { CircleAlert, FileUp, FlaskConical, MessageSquareReply, PenLine, Receipt, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccionCaptura } from "@/types/agente";
import { sinFolio } from "./sin-folio";

/**
 * "Nunca sin pendientes": cuando el día no trae tareas suficientes, el panel
 * dice qué capturar y con qué botón. Cada botón abre la herramienta del chat
 * que ya existe (atender WhatsApp, importar chat, plantilla de nota), así que
 * todo sigue pasando por propuestas y el botón Aprobar.
 */

export const BOTON_CAPTURA: Record<AccionCaptura, { etiqueta: string; icono: LucideIcon }> = {
  atender_whatsapp: { etiqueta: "Atender WhatsApp", icono: MessageSquareReply },
  importar_chat: { etiqueta: "Importar chat", icono: FileUp },
  casos_sin_siguiente: { etiqueta: "Ver casos", icono: CircleAlert },
  registrar_cotizacion: { etiqueta: "Registrar cotización", icono: Receipt },
  registrar_estudio: { etiqueta: "Registrar estudio", icono: FlaskConical },
  bitacora: { etiqueta: "Escribir avance", icono: PenLine },
};

/** Lo que se ofrece si Strapi no manda plan (dirección, o Strapi anterior): registrar avance o un WhatsApp. */
const CAPTURA_GENERICA: Array<{ clave: string; titulo: string; accion: AccionCaptura }> = [
  { clave: "bitacora", titulo: "Registra en la bitácora lo que avanzaste hoy en tus casos", accion: "bitacora" },
  { clave: "whatsapp", titulo: "¿Te escribió un paciente? Regístralo como caso con su siguiente paso", accion: "atender_whatsapp" },
];

export function BotonCaptura({ accion, onAccion }: { accion: AccionCaptura; onAccion: (a: AccionCaptura) => void }) {
  const b = BOTON_CAPTURA[accion];
  if (!b) return null;
  const Icono = b.icono;
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => onAccion(accion)}
      className="shrink-0 border-violet-200 text-violet-800 hover:bg-violet-50 hover:text-violet-900"
    >
      <Icono className="h-4 w-4 sm:mr-1" aria-hidden />
      <span className="sr-only sm:not-sr-only">{b.etiqueta}</span>
    </Button>
  );
}

type Props = {
  items: Array<{ clave: string; titulo: string; accion: AccionCaptura }>;
  /** Sin tareas en ninguna lista: el bloque se vuelve el centro del panel. */
  vacio: boolean;
  onAccion: (a: AccionCaptura) => void;
};

export default function CapturaHoy({ items, vacio, onAccion }: Props) {
  const lista = items.length ? items : vacio ? CAPTURA_GENERICA : [];
  if (!lista.length) return null;
  return (
    <div className="rounded-xl border border-violet-200 bg-violet-50/50 px-3 py-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-violet-900">
        <PenLine className="h-4 w-4" aria-hidden /> {vacio ? "Lo siguiente: registrar" : "Por registrar hoy"}
      </h2>
      {vacio && <p className="mt-1 text-xs text-violet-900/80">Lo que no queda registrado no cuenta en tu avance ni en el reporte del día.</p>}
      <ul className="divide-y divide-black/5">
        {lista.map((i) => (
          <li key={i.clave} className="flex items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-0">{sinFolio(i.titulo)}</span>
            <BotonCaptura accion={i.accion} onAccion={onAccion} />
          </li>
        ))}
      </ul>
    </div>
  );
}
