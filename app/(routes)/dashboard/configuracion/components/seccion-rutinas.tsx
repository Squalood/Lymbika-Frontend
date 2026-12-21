"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { correrTablero, guardarRutinas, mandarCorreoDeHoy } from "@/app/data/actions/configuracion-actions";
import { Button } from "@/components/ui/button";
import type { ConfiguracionOperacion } from "@/types/configuracion";
import { fechaHoraJuarez } from "./campos";

/** Nombres de `RUTINAS` de Strapi (operacion/utils/reloj.ts); una desconocida se muestra con su clave. */
const NOMBRE_RUTINA: Record<string, { nombre: string; que: string }> = {
  planeador: { nombre: "Planeador", que: "Días hábiles 45 min antes del correo de las 8:00: con el contexto de empresa, una línea y hasta 2 tareas de construir empresa por persona; dirección general recibe su plan de estrategia (contratos, médicos, campañas, inversión) por separado. Si el modelo falla, el correo sale como siempre." },
  reparto: { nombre: "Estrategia y reparto de la semana", que: "Lunes 08:00, dirección general: avance por objetivo y propuesta de quién lleva qué. Se aprueba, edita o rechaza en Semana." },
  propuestas: { nombre: "Propuestas del viernes", que: "Viernes 08:30, dirección: 3 propuestas que el WBR lista. Se aprueban o rechazan en Semana." },
  manana: { nombre: "Tu día (correo de las 8:00)", que: "Sus 5 tareas con folio y botón «Empezar», cómo le fue ayer y su meta de la semana. Dirección también: con sus decisiones pendientes." },
  brief: { nombre: "Brief del día", que: "Al empezar la jornada: en el panel. Solo dirección lo recibe por correo." },
  excepciones: { nombre: "Excepciones", que: "Solo en el panel, sin correo." },
  pregunta_mediodia: { nombre: "Pregunta de seguimiento", que: "13:30, solo en el panel." },
  pregunta_tarde: { nombre: "Pregunta de seguimiento", que: "17:00, solo en el panel." },
  reporte_dia: { nombre: "Reporte del día", que: "Al final de la jornada, solo en el panel." },
  supervision: { nombre: "Así va el equipo", que: "17:00, para control." },
  recordatorio: { nombre: "Recordatorio para entrar", que: "2 h después de empezar, solo si no ha avanzado nada." },
  planeacion: { nombre: "Planeación semanal", que: "Lunes 09:00, control y dirección." },
  wbr: { nombre: "Revisión semanal", que: "Viernes 09:00, control y dirección; incluye «Construir empresa» y, para dirección, las propuestas." },
  mejoras: { nombre: "Mejoras del asistente", que: "Viernes 09:00, dirección: sugerencias, rechazos por tema, preguntas sin respuesta y los 3 cambios que más ayudarían." },
  vencidos: { nombre: "Tareas vencidas", que: "Al empezar la jornada, solo si tiene vencidas." },
  cierre: { nombre: "Cierre del día", que: "% de cumplimiento por persona, para dirección médica." },
  resumen_dia: { nombre: "Resumen del día", que: "19:00, dirección general: toda la actividad del día (casos con nombre de pila y folio en el correo, equipo, construir empresa, asistente y lo que espera de él). Reemplaza al cierre." },
  deteccion: { nombre: "Detección", que: "Revisa casos atorados y crea tareas." },
  vigia: { nombre: "Vigía", que: "9:30, 12:30 y 16:30 en días hábiles: lo que se atora en atención, proceso, sistema y plataforma." },
  caducidades: { nombre: "Medicamentos por caducar", que: "Lunes y jueves 09:00: por farmacia, lo vencido y lo que caduca en 30 días, como tarea de farmacia." },
  farmacias: { nombre: "Revisión de farmacias", que: "Lunes a sábado 09:15: ventas, cortes de caja, facturas por cobrar e inventario de cada farmacia; lo que pide acción se vuelve tarea." },
  tablero: { nombre: "Tablero del Dr. Parra", que: "Lunes 08:15: atención y comercial, control, POS y red, plataforma y web. Lo que falta va a supervisión." },
};

/**
 * Las rutinas siempre generan sus entregas y se ven en el panel Hoy; el
 * interruptor solo decide si además salen por correo. OPERACION_CORREO=false
 * en el servidor manda sobre este interruptor (las alertas clínicas salen
 * siempre).
 */
export default function SeccionRutinas({ rutinas }: { rutinas: ConfiguracionOperacion["rutinas"] }) {
  const router = useRouter();
  const [correo, setCorreo] = useState(rutinas.correoRutinas);
  const [guardando, startTransition] = useTransition();
  const [tablero, setTablero] = useState<string | null>(null);
  const [corriendo, startTablero] = useTransition();
  const [mandando, startMandar] = useTransition();

  function mandarHoy() {
    startMandar(async () => {
      const r = await mandarCorreoDeHoy();
      if (!r.ok) return void toast.error(r.error);
      if (r.enviados) toast.success(`Listo: salió a ${r.enviados} persona${r.enviados === 1 ? "" : "s"}.`);
      else if (r.sinEnviar) toast.error("Se generó pero no salió por correo. Abajo dice por qué.");
      else toast.success("A todos ya les había llegado.");
      router.refresh();
    });
  }

  function verTablero() {
    startTablero(async () => {
      const r = await correrTablero();
      if (!r.ok) return void toast.error(r.error);
      setTablero(r.texto);
      toast.success(r.preguntas ? `Tablero listo. ${r.preguntas} preguntas enviadas a supervisión.` : "Tablero listo.");
    });
  }

  function cambiar(valor: boolean) {
    const antes = correo;
    setCorreo(valor);
    startTransition(async () => {
      const r = await guardarRutinas(valor).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!r.ok) {
        setCorreo(antes);
        return void toast.error(r.error);
      }
      toast.success(valor ? "Correo de las rutinas encendido." : "Correo de las rutinas apagado. Las entregas siguen en el panel Hoy.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 rounded-xl border bg-background p-3">
        <div>
          <label htmlFor="correo-rutinas" className="font-medium">
            Enviar correos de las rutinas
          </label>
          <p className="text-sm text-muted-foreground">Apagado, el brief, el seguimiento y la supervisión se siguen generando y se ven en el panel Hoy; solo no salen por correo.</p>
        </div>
        <div className="flex items-center gap-2 pt-1">
          {guardando && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
          <Switch id="correo-rutinas" checked={correo} onCheckedChange={cambiar} disabled={guardando} />
        </div>
      </div>

      {rutinas.correoHoy && <CorreoDeHoy c={rutinas.correoHoy} mandar={mandarHoy} mandando={mandando} />}

      {rutinas.correoApagadoEnServidor && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          OPERACION_CORREO=false en el servidor: no sale ningún correo de rutinas aunque esté encendido aquí.
        </p>
      )}
      {!rutinas.automaticas && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          OPERACION_CRON está apagado en el servidor: las rutinas no corren solas (solo a mano).
        </p>
      )}

      <div className="space-y-3 rounded-xl border bg-background p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">Tablero del Dr. Parra</p>
            <p className="text-sm text-muted-foreground">Sale solo los lunes a las 08:15. Aquí puedes correrlo y verlo ahora.</p>
          </div>
          <Button type="button" variant="outline" onClick={verTablero} disabled={corriendo}>
            {corriendo && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
            Correr tablero ahora
          </Button>
        </div>
        {tablero && <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm leading-relaxed">{tablero}</pre>}
      </div>

      <ul className="divide-y rounded-xl border bg-background">
        {rutinas.lista.map((r) => {
          const info = NOMBRE_RUTINA[r] ?? { nombre: r, que: "" };
          return (
            <li key={r} className="grid gap-1 p-3 text-sm sm:grid-cols-3 sm:items-center">
              <div>
                <p className="font-medium">{info.nombre}</p>
                {info.que && <p className="text-xs text-muted-foreground">{info.que}</p>}
              </div>
              <p>
                <span className="text-xs text-muted-foreground sm:block">Última revisión: </span>
                {fechaHoraJuarez(rutinas.ultimaRevision?.[r])}
              </p>
              <p>
                <span className="text-xs text-muted-foreground sm:block">Última entrega: </span>
                {fechaHoraJuarez(rutinas.ultimaEntrega?.[r])}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Hora de Ciudad Juárez. «Revisión» es cuando el reloj la evaluó; «entrega», cuando generó algo para alguien.</p>
    </div>
  );
}

/** ¿Le llegó hoy el correo de las 8:00 a cada quien? Si no, por qué y el botón para mandarlo. */
function CorreoDeHoy({ c, mandar, mandando }: { c: NonNullable<ConfiguracionOperacion["rutinas"]["correoHoy"]>; mandar: () => void; mandando: boolean }) {
  const total = c.personas.length;
  const todos = total > 0 && c.enviados === total;
  return (
    <div className="space-y-3 rounded-xl border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-medium">
            <Mail className="h-4 w-4 text-[#2F6BFF]" aria-hidden />
            Correo de las 8:00 de hoy
          </p>
          <p className="text-sm text-muted-foreground">
            Llegó a {c.enviados} de {total}.
          </p>
        </div>
        {!todos && (
          <Button type="button" onClick={mandar} disabled={mandando} className="bg-[#2F6BFF] hover:bg-[#2F6BFF]/90">
            {mandando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
            Mandar el de hoy a quien no le llegó
          </Button>
        )}
      </div>
      {c.diagnostico && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {c.diagnostico}
        </p>
      )}
      <ul className="divide-y rounded-lg border text-sm">
        {c.personas.map((p) => (
          <li key={p.nombre} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="font-medium">{p.nombre}</span>
            <span className={p.estado === "enviado" ? "flex items-center gap-1 text-emerald-700" : "text-amber-800"}>
              {p.estado === "enviado" && <CheckCircle2 className="h-4 w-4" aria-hidden />}
              {p.texto}
              {p.hora && p.estado === "enviado" ? ` · ${fechaHoraJuarez(p.hora)}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
