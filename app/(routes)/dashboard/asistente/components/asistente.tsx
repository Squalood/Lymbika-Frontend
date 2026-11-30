"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CheckCheck,
  CircleAlert,
  FileText,
  FlaskConical,
  HeartPulse,
  Info,
  ListTodo,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  PenLine,
  Receipt,
  RotateCcw,
  SendHorizontal,
  Stethoscope,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { aplicarPropuesta, enviarMensaje, importarChatWhatsApp } from "@/app/data/actions/agente-actions";
import type { CodigoErrorAgente, EstadoPropuesta, PanelHoy as Panel, PropuestaParaUI, RespuestaImportar } from "@/types/agente";
import BurbujaMensaje, { type Autor } from "./burbuja-mensaje";
import ImportarChat from "./importar-chat";
import PanelHoy from "./panel-hoy";
import TarjetaPropuesta from "./tarjeta-propuesta";
import { useDictado } from "./use-dictado";

/**
 * Asistente de casos.
 *
 * - Arriba, el panel "Hoy" (funciona sin IA). Debajo, el chat.
 * - La conversación del día se guarda en sessionStorage (solo esta pestaña;
 *   se borra al cerrarla y al cambiar de día) para que sobreviva a una recarga.
 *   No se usa localStorage: lleva folios y notas de casos.
 * - Nada se escribe sin el botón Aprobar. Un "sí" en el chat no aplica nada.
 * - Mientras el asistente trabaja se muestra qué hace ("Buscando casos…").
 */

const MAX_MENSAJE = 4000;
const SONDEO_MS = 1200;

type Mensaje = { id: number; autor: Autor; texto: string; propuestas?: string[] };

type Seguimiento = {
  propuesta: PropuestaParaUI;
  estado: EstadoPropuesta;
  error?: string;
  reintentable?: boolean;
};

type Guardado = { v: 1; mensajes: Mensaje[]; propuestas: Record<string, Seguimiento>; sesionId: string | null };

/** Errores al aplicar que no se arreglan reintentando la misma propuesta. */
const DEFINITIVOS: CodigoErrorAgente[] = ["FORBIDDEN", "STALE_DATA", "EXPIRED", "VALIDATION", "NOT_FOUND"];

const ERROR_DE_CONEXION = "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.";

const AYUDA =
  "Escribe una nota del caso en texto libre o pregunta por tus casos y tareas. Los cambios llegan como propuestas: nada se guarda hasta que las apruebes. La conversación de hoy se conserva al recargar esta pestaña.";

/**
 * La Server Action lanzó en vez de devolver `{ ok: false }`: falla de red, el
 * servidor se reinició o se desplegó una versión nueva (la pestaña conserva ids
 * de acciones que ya no existen; Next lanza UnrecognizedActionError).
 */
function esAccionVieja(e: unknown) {
  return (
    e instanceof Error &&
    (e.name === "UnrecognizedActionError" || /Server Action .* was not found/i.test(e.message))
  );
}

function avisoDeTransporte(e: unknown) {
  console.error("[asistente]", e);
  // Con la conversación en sessionStorage, recargar ya no la pierde.
  return esAccionVieja(e)
    ? "La página se actualizó en el servidor. Recárgala para seguir; la conversación de hoy se conserva."
    : ERROR_DE_CONEXION;
}

function avisarTransporte(e: unknown, aviso: string) {
  toast.error(aviso, esAccionVieja(e) ? { action: { label: "Recargar", onClick: () => window.location.reload() } } : undefined);
}

function semanaActual(hoy: string) {
  const d = new Date(`${hoy}T12:00:00Z`);
  const lunes = new Date(d);
  lunes.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const domingo = new Date(lunes);
  domingo.setUTCDate(lunes.getUTCDate() + 6);
  return { desde: lunes.toISOString().slice(0, 10), hasta: domingo.toISOString().slice(0, 10) };
}

type Accion = {
  etiqueta: string;
  icono: LucideIcon;
  /** Clases de borde, texto, icono y hover del botón (un color por acción). */
  color: string;
  mensaje?: string;
  plantilla?: string;
  importar?: true;
};

/** Un color por acción rápida, para encontrarlas de un vistazo. */
const COLOR = {
  azul: "border-blue-200 bg-blue-50/60 text-blue-800 hover:bg-blue-100 [&_svg]:text-blue-600",
  naranja: "border-orange-200 bg-orange-50/60 text-orange-800 hover:bg-orange-100 [&_svg]:text-orange-600",
  rosa: "border-pink-200 bg-pink-50/60 text-pink-800 hover:bg-pink-100 [&_svg]:text-pink-600",
  esmeralda: "border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:bg-emerald-100 [&_svg]:text-emerald-600",
  cian: "border-cyan-200 bg-cyan-50/60 text-cyan-800 hover:bg-cyan-100 [&_svg]:text-cyan-600",
  violeta: "border-violet-200 bg-violet-50/60 text-violet-800 hover:bg-violet-100 [&_svg]:text-violet-600",
  gris: "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 [&_svg]:text-gray-500",
  celeste: "border-sky-200 bg-sky-50/60 text-sky-800 hover:bg-sky-100 [&_svg]:text-sky-600",
  verde: "border-green-200 bg-green-50/60 text-green-800 hover:bg-green-100 [&_svg]:text-green-600",
  fucsia: "border-fuchsia-200 bg-fuchsia-50/60 text-fuchsia-800 hover:bg-fuchsia-100 [&_svg]:text-fuchsia-600",
} as const;

function accionesRapidas(hoy: string, administracion: boolean): Accion[] {
  const s = semanaActual(hoy);
  return [
    { etiqueta: "Mis pendientes de hoy", icono: ListTodo, color: COLOR.azul, mensaje: "¿Cuáles son mis pendientes de hoy?" },
    { etiqueta: "Casos sin siguiente paso", icono: CircleAlert, color: COLOR.naranja, mensaje: "¿Qué casos activos no tienen siguiente paso? Dame los folios." },
    { etiqueta: "Cirugías de esta semana", icono: Stethoscope, color: COLOR.rosa, mensaje: `Cuenta las cirugías del ${s.desde} al ${s.hasta} por especialista y por hospital.` },
    { etiqueta: "Prospectos de cirugía", icono: TrendingUp, color: COLOR.esmeralda, mensaje: "Lista los prospectos de cirugía con su siguiente paso." },
    { etiqueta: "Seguimiento de pacientes", icono: HeartPulse, color: COLOR.cian, mensaje: "¿Qué pacientes tienen cirugía en los próximos 7 días con pendientes, o seguimiento postoperatorio hoy?" },
    { etiqueta: "Estudios pendientes", icono: FlaskConical, color: COLOR.violeta, mensaje: "¿Qué estudios están pendientes de resultado o vencidos?" },
    { etiqueta: "Resumen del día", icono: FileText, color: COLOR.gris, mensaje: "Dame el resumen de mi día: qué completé y qué queda pendiente." },
    ...(administracion
      ? [{ etiqueta: "Facturas y pagos pendientes", icono: Receipt, color: COLOR.fucsia, mensaje: "¿Qué tareas de facturación, pagos, depósitos y conciliación tengo pendientes?" }]
      : []),
    { etiqueta: "Registrar nota de un caso", icono: PenLine, color: COLOR.celeste, plantilla: "Nota del caso LYM-: " },
    { etiqueta: "Importar chat de WhatsApp", icono: MessageCircle, color: COLOR.verde, importar: true },
  ];
}

function textoDeImportacion(r: Extract<RespuestaImportar, { ok: true }>): string {
  const a = r.analisis;
  const lineas = [
    r.caso ? `Chat de **${r.caso.folio}** (${a.mensajes} mensajes).` : `Chat de ${a.mensajes} mensajes; no encontré el caso.`,
  ];
  const puntos = [
    a.estudios.length ? `Estudios: ${a.estudios.map((e) => e.tipo + (e.fecha ? ` (${e.fecha})` : "")).join(", ")}` : null,
    a.cotizacion ? "Pide cotización" : null,
    a.citas.length ? `Cita: ${a.citas.join(", ")}` : null,
    a.cirugia ? `Fecha de cirugía: ${a.cirugia}` : null,
    a.pago ? "Pago o comprobante → tarea confidencial para administración" : null,
  ].filter(Boolean);
  if (puntos.length) lineas.push(...puntos.map((p) => `- ${p}`));
  if (r.candidatos.length) lineas.push(`Casos posibles: ${r.candidatos.map((c) => `${c.folio} (${c.nombrePila}, tel. …${c.telefonoTermina ?? "?"})`).join("; ")}`);
  lineas.push(r.siguiente);
  return lineas.join("\n");
}

type Props = { hoyInicial: Panel | null; hoy: string; administracion: boolean };

export default function Asistente({ hoyInicial, hoy, administracion }: Props) {
  const clave = `asistente:${hoy}:${hoyInicial?.persona?.nombre ?? "yo"}`;
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [propuestas, setPropuestas] = useState<Record<string, Seguimiento>>({});
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [importando, setImportando] = useState(false);
  const [etapa, setEtapa] = useState<string | null>(null);
  const [pensando, startTransition] = useTransition();
  const [aprobandoTodas, setAprobandoTodas] = useState(false);
  const [restaurado, setRestaurado] = useState(false);
  const contextoPendiente = useRef<string[]>([]);
  const siguienteId = useRef(1);
  const finRef = useRef<HTMLDivElement>(null);
  const cajaRef = useRef<HTMLTextAreaElement>(null);

  const dictado = useDictado((t) => setTexto((v) => (v.trim() ? `${v.trimEnd()} ${t}` : t)));

  // ── Conversación del día en sessionStorage ────────────────────────────────
  useEffect(() => {
    try {
      // Limpia conversaciones de días anteriores.
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k?.startsWith("asistente:") && k !== clave) sessionStorage.removeItem(k);
      }
      const crudo = sessionStorage.getItem(clave);
      if (crudo) {
        const g = JSON.parse(crudo) as Guardado;
        if (g.v === 1) {
          // Lo que estaba "aplicando" al recargar no se sabe si terminó: se puede reintentar sin duplicar.
          const props = Object.fromEntries(
            Object.entries(g.propuestas).map(([k, s]) => [k, s.estado === "aplicando" ? { ...s, estado: "error" as const, error: "Se recargó la página mientras se aplicaba; vuelve a aprobar (no se duplica).", reintentable: true } : s])
          );
          setMensajes(g.mensajes);
          setPropuestas(props);
          setSesionId(g.sesionId);
          siguienteId.current = Math.max(0, ...g.mensajes.map((m) => m.id)) + 1;
        }
      }
    } catch {
      /* sessionStorage no disponible: se trabaja solo en memoria */
    }
    setRestaurado(true);
  }, [clave]);

  useEffect(() => {
    if (!restaurado) return;
    try {
      const g: Guardado = { v: 1, mensajes, propuestas, sesionId };
      sessionStorage.setItem(clave, JSON.stringify(g));
    } catch {
      /* lleno o no disponible */
    }
  }, [mensajes, propuestas, sesionId, clave, restaurado]);

  useEffect(() => {
    if (mensajes.length) finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes.length, pensando]);

  const agregar = useCallback((autor: Autor, textoMensaje: string, ids?: string[]) => {
    setMensajes((m) => [...m, { id: siguienteId.current++, autor, texto: textoMensaje, propuestas: ids }]);
  }, []);

  function actualizar(id: string, cambio: Partial<Seguimiento>) {
    setPropuestas((p) => (p[id] ? { ...p, [id]: { ...p[id], ...cambio } } : p));
  }

  /** Sondea qué está haciendo el asistente mientras dura `trabajo`. */
  async function conProgreso<T>(trabajo: (peticionId: string) => Promise<T>): Promise<T> {
    const peticionId = crypto.randomUUID();
    setEtapa(null);
    let vivo = true;
    const sondear = async () => {
      while (vivo) {
        await new Promise((r) => setTimeout(r, SONDEO_MS));
        if (!vivo) break;
        // Route Handler, no Server Action: los actions de la pestaña van en fila.
        const e = await fetch(`/api/agente/progreso/${peticionId}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((j: { etapa?: string | null } | null) => j?.etapa ?? null)
          .catch(() => null);
        if (vivo && e) setEtapa(e);
      }
    };
    void sondear();
    try {
      return await trabajo(peticionId);
    } finally {
      vivo = false;
      setEtapa(null);
    }
  }

  function registrarPropuestas(nuevas: PropuestaParaUI[], reemplaza?: PropuestaParaUI) {
    setPropuestas((p) => {
      const siguiente = { ...p };
      for (const prop of nuevas) siguiente[prop.propuestaId] = { propuesta: prop, estado: "pendiente" };
      if (reemplaza && siguiente[reemplaza.propuestaId] && nuevas.some((n) => n.casoDocumentId === reemplaza.casoDocumentId)) {
        siguiente[reemplaza.propuestaId] = { ...siguiente[reemplaza.propuestaId], estado: "reemplazada" };
      }
      return siguiente;
    });
  }

  function enviar(contenido: string, reemplaza?: PropuestaParaUI) {
    const limpio = contenido.trim();
    if (!limpio || pensando) return;
    const avisos = contextoPendiente.current;
    const conContexto = avisos.length ? `${avisos.join("\n")}\n\n${limpio}` : limpio;
    if (conContexto.length > MAX_MENSAJE) {
      toast.error(`El mensaje es demasiado largo (máximo ${MAX_MENSAJE} caracteres).`);
      return;
    }
    agregar("usuario", limpio);
    if (!reemplaza) setTexto("");

    startTransition(async () => {
      let r: Awaited<ReturnType<typeof enviarMensaje>>;
      try {
        r = await conProgreso((peticionId) => enviarMensaje({ mensaje: conContexto, sesionId, peticionId }));
      } catch (e) {
        // Sin este catch, el rechazo sube al error boundary y Next muestra
        // "This page couldn't load" (p. ej. pestaña abierta antes de un despliegue).
        const aviso = avisoDeTransporte(e);
        agregar("sistema", aviso);
        avisarTransporte(e, aviso);
        if (!reemplaza) setTexto((actual) => actual || limpio);
        return;
      }
      if (!r.ok) {
        if (r.codigo === "NOT_FOUND" && sesionId) {
          setSesionId(null);
          agregar("sistema", `${r.error} Vuelve a enviar tu mensaje.`);
        } else agregar("sistema", r.error);
        if (r.codigo === "UNAUTHENTICATED") toast.error(r.error);
        return;
      }
      contextoPendiente.current = [];
      if (r.sesionId) setSesionId(r.sesionId);
      registrarPropuestas(r.propuestas, reemplaza);
      agregar("asistente", r.respuesta || (r.propuestas.length ? "Preparé esta propuesta:" : "Listo."), r.propuestas.map((n) => n.propuestaId));
      if (reemplaza && !r.propuestas.some((n) => n.casoDocumentId === reemplaza.casoDocumentId)) {
        agregar("sistema", "El asistente no generó una propuesta nueva; la original sigue pendiente.");
      }
    });
  }

  function importar(chat: string, caso?: string) {
    if (pensando) return;
    agregar("usuario", `Importar chat de WhatsApp${caso ? ` (${caso})` : ""}`);
    startTransition(async () => {
      let r: RespuestaImportar;
      try {
        r = await conProgreso((peticionId) => importarChatWhatsApp({ texto: chat, caso, peticionId }));
      } catch (e) {
        const aviso = avisoDeTransporte(e);
        agregar("sistema", aviso);
        avisarTransporte(e, aviso);
        return;
      }
      if (!r.ok) return void agregar("sistema", r.error);
      setImportando(false);
      if (r.alerta) {
        toast.warning(`Se avisó a dirección médica: posible urgencia en ${r.alerta.folio}.`);
        agregar("sistema", `Se detectaron síntomas: se avisó de inmediato a dirección médica (${r.alerta.folio}).`);
      }
      registrarPropuestas(r.propuestas);
      agregar("asistente", textoDeImportacion(r), r.propuestas.map((p) => p.propuestaId));
    });
  }

  async function aprobar(id: string, silencioso = false): Promise<boolean> {
    const s = propuestas[id];
    if (!s) return false;
    actualizar(id, { estado: "aplicando", error: undefined });
    let r: Awaited<ReturnType<typeof aplicarPropuesta>>;
    try {
      r = await aplicarPropuesta(s.propuesta.token);
    } catch (e) {
      // No se sabe si llegó a aplicarse; reintentar es seguro (el servicio no duplica).
      const aviso = avisoDeTransporte(e);
      actualizar(id, { estado: "error", error: `${aviso} Puedes reintentar: no se duplica.`, reintentable: true });
      if (!silencioso) avisarTransporte(e, aviso);
      return false;
    }
    if (!r.ok) {
      actualizar(id, { estado: "error", error: r.error, reintentable: !DEFINITIVOS.includes(r.codigo) });
      if (!silencioso) toast.error(r.error);
      return false;
    }
    actualizar(id, { estado: "aplicada" });
    if (!silencioso) {
      const folio = r.folio ?? s.propuesta.folio ?? "el caso";
      toast.success(r.duplicado ? `Ya estaba aplicada en ${folio}.` : `Aplicado en ${folio}.`);
    }
    contextoPendiente.current.push(`(Nota de la interfaz: el usuario aprobó y ya se aplicó la propuesta ${id}.)`);
    return true;
  }

  const pendientes = Object.values(propuestas).filter(
    (s) => s.estado === "pendiente" && new Date(s.propuesta.expira).getTime() > Date.now()
  );

  async function aprobarTodas() {
    setAprobandoTodas(true);
    let bien = 0;
    // En orden: el alta o la actualización del caso antes que sus tareas.
    for (const s of pendientes) if (await aprobar(s.propuesta.propuestaId, true)) bien++;
    setAprobandoTodas(false);
    const mal = pendientes.length - bien;
    if (mal) toast.error(`${bien} aplicadas, ${mal} no se aplicaron (revisa cada tarjeta).`);
    else toast.success(`${bien} propuestas aplicadas.`);
  }

  function rechazar(id: string) {
    actualizar(id, { estado: "rechazada" });
    contextoPendiente.current.push(`(Nota de la interfaz: el usuario rechazó la propuesta ${id}; no la retomes.)`);
  }

  function nuevaConversacion() {
    if (pensando) return;
    setMensajes([]);
    setPropuestas({});
    setSesionId(null);
    contextoPendiente.current = [];
  }

  function accion(a: Accion) {
    if (a.importar) return setImportando(true);
    if (a.plantilla) {
      setTexto(a.plantilla);
      requestAnimationFrame(() => {
        const c = cajaRef.current;
        if (!c) return;
        c.focus();
        const pos = a.plantilla!.indexOf("LYM-") + 4;
        c.setSelectionRange(pos, pos);
      });
      return;
    }
    if (a.mensaje) enviar(a.mensaje);
  }

  function irAPropuestas() {
    document.querySelector("[data-propuesta-pendiente]")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function alTeclear(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      enviar(texto);
    }
  }

  const acciones = accionesRapidas(hoy, administracion);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex flex-col gap-4 pb-2">
        <PanelHoy inicial={hoyInicial} propuestasPendientes={pendientes.length} onVerPropuestas={irAPropuestas} />

        <section aria-label="Chat con el asistente" className="flex flex-col rounded-2xl border bg-muted/20">
          <div className="flex items-center justify-between gap-2 rounded-t-2xl border-b bg-background px-3 py-2">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-semibold">Chat</h2>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="rounded-full p-1 text-muted-foreground hover:text-foreground" aria-label="Cómo funciona">
                    <Info className="h-4 w-4" aria-hidden />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">{AYUDA}</TooltipContent>
              </Tooltip>
            </div>
            <div className="flex items-center gap-1">
              {pendientes.length > 1 && (
                <Button type="button" size="sm" onClick={aprobarTodas} disabled={aprobandoTodas || pensando}>
                  {aprobandoTodas ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <CheckCheck className="mr-1 h-4 w-4" aria-hidden />}
                  Aprobar todas ({pendientes.length})
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={nuevaConversacion} disabled={pensando || mensajes.length === 0}>
                <RotateCcw className="mr-1 h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Nueva conversación</span>
                <span className="sm:hidden">Nueva</span>
              </Button>
            </div>
          </div>

          <div className="space-y-4 p-3 sm:p-4" aria-live="polite">
            {mensajes.length === 0 && (
              <p className="text-center text-sm text-muted-foreground">Usa un botón de abajo o escribe una nota o pregunta.</p>
            )}
            {mensajes.map((m) => (
              <div key={m.id} className="space-y-3">
                <BurbujaMensaje autor={m.autor} texto={m.texto} />
                {m.propuestas?.map((id) => {
                  const s = propuestas[id];
                  if (!s) return null;
                  return (
                    <div key={id} {...(s.estado === "pendiente" ? { "data-propuesta-pendiente": "" } : {})}>
                      <TarjetaPropuesta
                        propuesta={s.propuesta}
                        estado={s.estado}
                        error={s.error}
                        reintentable={s.reintentable}
                        ocupado={pensando}
                        onAprobar={() => void aprobar(id)}
                        onRechazar={() => rechazar(id)}
                        onEditar={(mensaje) => enviar(mensaje, s.propuesta)}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
            {pensando && (
              <p
                role="status"
                className="flex w-fit max-w-full items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-sm text-blue-800 ring-1 ring-blue-200 animate-in fade-in-0"
              >
                <span className="flex items-center gap-1" aria-hidden>
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500 [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" />
                </span>
                <span className="font-medium">Pensando…</span>
                {etapa && <span className="truncate text-blue-700/80">{etapa}</span>}
              </p>
            )}
            <div ref={finRef} />
          </div>

          {importando && (
            <div className="px-3 pb-3 sm:px-4">
              <ImportarChat ocupado={pensando} onImportar={importar} onCerrar={() => setImportando(false)} />
            </div>
          )}

          <div className="sticky bottom-0 z-10 space-y-2 rounded-b-2xl border-t bg-background p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-3">
            <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible">
              {acciones.map((a) => (
                <button
                  key={a.etiqueta}
                  type="button"
                  onClick={() => accion(a)}
                  disabled={pensando && !a.plantilla}
                  className={cn(
                    "flex shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50",
                    a.color
                  )}
                >
                  <a.icono className="h-4 w-4 shrink-0" aria-hidden />
                  {a.etiqueta}
                </button>
              ))}
            </div>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                enviar(texto);
              }}
            >
              <label htmlFor="mensaje-asistente" className="sr-only">
                Mensaje para el asistente
              </label>
              <Textarea
                id="mensaje-asistente"
                ref={cajaRef}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={alTeclear}
                maxLength={MAX_MENSAJE}
                rows={2}
                placeholder={dictado.escuchando ? "Escuchando… habla y luego revisa el texto" : "Escribe una nota o pregunta…"}
                disabled={pensando}
                className="min-h-[3rem] resize-none text-base sm:text-sm"
              />
              {dictado.disponible && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={dictado.escuchando ? "destructive" : "outline"}
                      size="icon"
                      className="h-12 w-12 shrink-0"
                      onClick={dictado.alternar}
                      disabled={pensando}
                      aria-label={dictado.escuchando ? "Detener dictado" : "Dictar"}
                      aria-pressed={dictado.escuchando}
                    >
                      {dictado.escuchando ? <MicOff className="h-5 w-5" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    Dictado del navegador. En Chrome y Edge el audio lo procesa el fabricante del navegador; no dictes datos clínicos ni nombres completos.
                  </TooltipContent>
                </Tooltip>
              )}
              <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={pensando || !texto.trim()} aria-label="Enviar">
                <SendHorizontal className="h-5 w-5" aria-hidden />
              </Button>
            </form>
            {dictado.error && <p className="text-xs text-red-700">{dictado.error}</p>}
          </div>
        </section>
      </div>
    </TooltipProvider>
  );
}
