"use client";

import { useState } from "react";
import { ArrowRight, Check, MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccionCaptura, PanelHoy as Panel } from "@/types/agente";
import type { Accion } from "./acciones-rapidas";
import Herramientas from "./herramientas";

/**
 * "Tu día": una pregunta corta a la vez en lugar de un checklist con
 * porcentaje (lo que se ve rápido se digiere). Las preguntas salen de lo que
 * falta registrar hoy (captura del panel y registros esperados de su rutina);
 * "Anotar" abre la herramienta del chat que lo resuelve. Debajo, los atajos.
 */

type Pregunta = { clave: string; texto: string; boton: string; accion: () => void };

const PREGUNTA_DE_CAPTURA: Record<string, { texto: string; boton: string }> = {
  whatsapp_hoy: { texto: "¿Ya registraste a los pacientes que escribieron hoy por WhatsApp?", boton: "Registrar ahora" },
  whatsapp_ayer: { texto: "¿Quedaron registrados los pacientes que atendiste ayer por WhatsApp?", boton: "Registrarlos" },
  importar_hoy: { texto: "¿Subimos los chats de WhatsApp de hoy?", boton: "Pegar chats" },
  cotizaciones: { texto: "¿Pediste alguna cotización hoy?", boton: "Anotar cotización" },
  estudios: { texto: "¿Pediste algún estudio hoy?", boton: "Anotar estudio" },
  sin_siguiente: { texto: "Hay casos sin siguiente paso. ¿Los dejamos listos?", boton: "Prepararlos" },
  bitacora: { texto: "¿Qué avanzaste hoy en tus casos?", boton: "Contarlo" },
};

export default function TuDia({
  panel,
  onHerramienta,
  onAccion,
}: {
  panel: Panel | null;
  onHerramienta: (h: Pick<Accion, "mensaje" | "plantilla" | "atender" | "foto">) => void;
  onAccion: (a: AccionCaptura) => void;
}) {
  const [saltadas, setSaltadas] = useState<string[]>([]);
  if (!panel) return null;

  const preguntas: Pregunta[] = [
    ...(panel.captura ?? []).map((c) => {
      const p = PREGUNTA_DE_CAPTURA[c.clave] ?? { texto: `¿Ya quedó esto? ${c.titulo}`, boton: "Hacerlo" };
      return { clave: `c:${c.clave}`, texto: p.texto, boton: p.boton, accion: () => onAccion(c.accion) };
    }),
    ...(panel.rutina?.esperados ?? [])
      .filter((e) => e.hoy === 0)
      .map((e) => ({
        clave: `r:${e.tipo}`,
        texto: `¿Ya anotaste ${e.etiqueta.charAt(0).toLowerCase()}${e.etiqueta.slice(1)} de hoy?`,
        boton: "Anotar",
        accion: () => onHerramienta({ plantilla: `${e.etiqueta} de hoy: ` }),
      })),
  ];
  const vistas = new Set<string>();
  const pendientes = preguntas.filter((p) => !vistas.has(p.texto) && vistas.add(p.texto) && !saltadas.includes(p.clave));
  const p = pendientes[0];

  return (
    <section aria-label="Tu día" className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/80">
      {p ? (
        <div className="bg-gradient-to-r from-amber-50 via-white to-emerald-50 px-5 py-5 sm:px-6">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-700">
            <MessageCircleQuestion className="h-4 w-4" aria-hidden /> Pregunta rápida
            {pendientes.length > 1 && <span className="font-medium normal-case tracking-normal text-slate-400">· 1 de {pendientes.length}</span>}
          </p>
          <p className="mt-2 text-[19px] font-bold leading-snug text-slate-900">{p.texto}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button type="button" onClick={p.accion} className="h-11 rounded-full px-6 text-[15px] font-semibold">
              {p.boton}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setSaltadas((x) => [...x, p.clave])} className="h-11 rounded-full px-5 text-[15px] text-slate-600">
              Después <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 bg-emerald-50/60 px-5 py-4 text-[15px] font-medium text-emerald-900 sm:px-6">
          <Check className="h-5 w-5 text-emerald-600" aria-hidden /> Tus registros de hoy van al día.
        </p>
      )}
      <div className="px-4 py-4 sm:px-6">
        <Herramientas panel={panel} onHerramienta={onHerramienta} />
      </div>
    </section>
  );
}
