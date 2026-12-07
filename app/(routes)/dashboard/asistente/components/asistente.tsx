"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Camera, CheckCheck, ChevronDown, ClipboardPaste, Info, Loader2, Mic, MicOff, RotateCcw, SendHorizontal, SlidersHorizontal, X } from "lucide-react";
import IsotipoLymbika from "./isotipo-lymbika";
import TuDia from "./tu-dia";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { aplicarPropuesta, enviarMensaje, importarChatWhatsApp, enviarMensajeAsincrono, resultadoMensaje } from "@/app/data/actions/agente-actions";
import type { AccionCaptura, Bandeja as DatosBandeja, CodigoErrorAgente, Entrante, RespuestaChat, EstadoPropuesta, PanelHoy as Panel, PropuestaParaUI, RespuestaImportar, TarjetaAgente, GraficaAgente } from "@/types/agente";
import BurbujaMensaje, { type Autor } from "./burbuja-mensaje";
import { sufijoUsuario } from "@/lib/datos-locales";
import SubirFoto from "./subir-foto";
import ImportarChat from "./importar-chat";
import AtenderMensaje from "./atender-mensaje";
import TarjetaWhatsapp from "./tarjeta-whatsapp";
import PanelHoy from "./panel-hoy";
import Bandeja, { type CasoChat } from "./bandeja";
import AvisosAgrupados from "./avisos-agrupados";
import { CATEGORIAS, accionesRapidas, type Accion } from "./acciones-rapidas";
import Sugerencias from "./sugerencias";
import TarjetaPropuesta from "./tarjeta-propuesta";
import { useDictado } from "./use-dictado";

/**
 * Asistente de casos.
 *
 * - Arriba, el panel "Hoy" (funciona sin IA). Debajo, el chat.
 * - La conversación del día se guarda en sessionStorage (solo esta pestaña;
 *   se borra al cerrarla y al cambiar de día) para que sobreviva a una recarga.
 *   La conversación nunca va a localStorage (lleva folios y notas de casos).
 *   Ahí solo hay preferencias e identificadores sin contenido: botón "Aa" e
 *   historias vistas (historias.tsx, tamano-texto.tsx).
 * - Nada se escribe sin el botón Aprobar. Un "sí" en el chat no aplica nada.
 * - Mientras el asistente trabaja se muestra qué hace ("Buscando casos…").
 */

const MAX_MENSAJE = 4000;

/**
 * Captura del día → herramienta del chat. Cotización y estudio van como
 * plantilla de nota: el asistente propone el registro y nada se guarda sin
 * Aprobar.
 */
const ACCION_DE_CAPTURA: Record<AccionCaptura, Pick<Accion, "importar" | "atender" | "plantilla" | "mensaje">> = {
  atender_whatsapp: { atender: true },
  importar_chat: { importar: true },
  casos_sin_siguiente: { mensaje: "Prepárame el siguiente paso de los casos que no lo tienen (o sin responsable): propón próxima acción, responsable y fecha de 5 en 5 para que solo apruebe." },
  registrar_cotizacion: { plantilla: "Cotización de (paciente o folio) …: monto $, vigencia hasta " },
  registrar_estudio: { plantilla: "Estudio pedido para (paciente o folio) …: tipo , laboratorio , fecha prometida " },
  bitacora: { plantilla: "Así quedó: " },
};
const SONDEO_MS = 1200;

type Mensaje = { id: number; autor: Autor; texto: string; propuestas?: string[]; tarjetas?: TarjetaAgente[]; graficas?: GraficaAgente[] };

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

/** Chat asíncrono: cada cuánto se pregunta si ya está la respuesta y hasta cuándo se espera. */
const SONDEO_RESULTADO_MS = 2_000;
const ESPERA_MAXIMA_MS = 5 * 60_000;

/**
 * Manda el mensaje sin esperar la respuesta completa (Amplify corta las
 * peticiones largas) y la recoge cada 2 s. Si el servicio aún no tiene el modo
 * asíncrono (rechaza la clave nueva con 400), usa el envío de siempre.
 */
async function enviarYEsperar(entrada: { mensaje: string; sesionId: string | null; entrante?: Entrante }, peticionId: string): Promise<RespuestaChat> {
  const envio = await enviarMensajeAsincrono({ ...entrada, peticionId });
  if (!envio.ok) return envio.codigo === "VALIDATION" ? enviarMensaje({ ...entrada, peticionId }) : envio;
  if (!envio.pendiente) return envio.respuesta;
  const limite = Date.now() + ESPERA_MAXIMA_MS;
  while (Date.now() < limite) {
    await new Promise((r) => setTimeout(r, SONDEO_RESULTADO_MS));
    const r = await resultadoMensaje(peticionId, Boolean(entrada.sesionId));
    if (!("pendiente" in r)) return r;
  }
  return { ok: false, codigo: "UNAVAILABLE", error: "El asistente tardó demasiado en responder. Intenta de nuevo." };
}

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

type Props = { hoyInicial: Panel | null; bandejaInicial: DatosBandeja | null; hoy: string; administracion: boolean; usuarioId: number | null };

export default function Asistente({ hoyInicial, bandejaInicial, hoy, administracion, usuarioId }: Props) {
  // C11: por id del usuario autenticado, nunca por nombre ni "yo". Sin id, nada se guarda.
  const sufijo = sufijoUsuario(usuarioId);
  const clave = sufijo ? `asistente:${hoy}:${sufijo}` : null;
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [propuestas, setPropuestas] = useState<Record<string, Seguimiento>>({});
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [importando, setImportando] = useState(false);
  const [atendiendo, setAtendiendo] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [etapa, setEtapa] = useState<string | null>(null);
  const [pensando, startTransition] = useTransition();
  const [aprobandoTodas, setAprobandoTodas] = useState(false);
  const [restaurado, setRestaurado] = useState(false);
  // Caso que se está viendo: el asistente lo recibe como contexto para no volver a explicarlo.
  const [casoChat, setCasoChat] = useState<CasoChat | null>(null);
  // En el teléfono el chat es un botón flotante que se abre a pantalla completa.
  const [chatAbierto, setChatAbierto] = useState(false);
  useEffect(() => {
    if (!chatAbierto || window.matchMedia("(min-width: 1024px)").matches) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [chatAbierto]);
  const contextoPendiente = useRef<string[]>([]);
  const siguienteId = useRef(1);
  const finRef = useRef<HTMLDivElement>(null);
  const cajaRef = useRef<HTMLTextAreaElement>(null);

  const dictado = useDictado((t) => setTexto((v) => (v.trim() ? `${v.trimEnd()} ${t}` : t)));

  // ── Conversación del día en sessionStorage ────────────────────────────────
  useEffect(() => {
    try {
      // Limpia conversaciones de otros días y de cualquier otra persona (o sin id).
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k?.startsWith("asistente:") && k !== clave) sessionStorage.removeItem(k);
      }
      const crudo = clave ? sessionStorage.getItem(clave) : null;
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
    if (!restaurado || !clave) return;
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

  // Teléfono: al abrir el chat se ve lo último, no el principio de la conversación.
  useEffect(() => {
    if (chatAbierto) requestAnimationFrame(() => finRef.current?.scrollIntoView({ block: "end" }));
  }, [chatAbierto]);

  const agregar = useCallback((autor: Autor, textoMensaje: string, ids?: string[], tarjetas?: TarjetaAgente[], graficas?: GraficaAgente[]) => {
    setMensajes((m) => [
      ...m,
      { id: siguienteId.current++, autor, texto: textoMensaje, propuestas: ids, ...(tarjetas?.length ? { tarjetas } : {}), ...(graficas?.length ? { graficas } : {}) },
    ]);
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

  function enviar(contenido: string, reemplaza?: PropuestaParaUI, caso?: CasoChat | null) {
    const limpio = contenido.trim();
    if (!limpio || pensando) return;
    setChatAbierto(true);
    const enCaso = caso === undefined ? casoChat : caso;
    const avisos = [
      ...contextoPendiente.current,
      ...(enCaso ? [`[Contexto de pantalla: estoy viendo el caso ${enCaso.folio} (${enCaso.nombre}). Si no nombro a otro paciente, hablo de este caso.]`] : []),
    ];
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
        r = await conProgreso((peticionId) => enviarYEsperar({ mensaje: conContexto, sesionId }, peticionId));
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
      agregar("asistente", r.respuesta || (r.propuestas.length ? "Preparé esta propuesta:" : "Listo."), r.propuestas.map((n) => n.propuestaId), r.tarjetas, r.graficas);
      if (reemplaza && !r.propuestas.some((n) => n.casoDocumentId === reemplaza.casoDocumentId)) {
        agregar("sistema", "El asistente no generó una propuesta nueva; la original sigue pendiente.");
      }
    });
  }

  /** Mensaje entrante de WhatsApp: el asistente lo clasifica y prepara la respuesta; nadie le escribe al contacto desde aquí. */
  function atender(entrante: Entrante) {
    if (pensando) return;
    agregar("usuario", `📲 Mensaje de WhatsApp${entrante.nombre ? ` de ${entrante.nombre}` : ""}:\n«${entrante.mensaje}»`);
    startTransition(async () => {
      let r: Awaited<ReturnType<typeof enviarMensaje>>;
      try {
        r = await conProgreso((peticionId) =>
          enviarYEsperar({ mensaje: "Atiende este mensaje entrante de WhatsApp.", sesionId, entrante }, peticionId)
        );
      } catch (e) {
        const aviso = avisoDeTransporte(e);
        agregar("sistema", aviso);
        avisarTransporte(e, aviso);
        return;
      }
      if (!r.ok) {
        if (r.codigo === "NOT_FOUND" && sesionId) setSesionId(null);
        agregar("sistema", r.error);
        return;
      }
      setAtendiendo(false);
      if (r.sesionId) setSesionId(r.sesionId);
      registrarPropuestas(r.propuestas);
      if (r.tarjetas.some((t) => t.tipo === "escalado" && t.automatico)) toast.warning("Este mensaje lo atiende una persona: ya se le avisó.");
      agregar("asistente", r.respuesta || "Listo.", r.propuestas.map((n) => n.propuestaId), r.tarjetas, r.graficas);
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
    setCasoChat(null);
    setMensajes([]);
    setPropuestas({});
    setSesionId(null);
    contextoPendiente.current = [];
  }

  function accion(a: Pick<Accion, "importar" | "atender" | "plantilla" | "mensaje" | "foto">) {
    if (a.foto) {
      setImportando(false);
      setAtendiendo(false);
      setSubiendoFoto(true);
      return mostrarHerramienta();
    }
    if (a.importar) {
      setAtendiendo(false);
      setImportando(true);
      return mostrarHerramienta();
    }
    if (a.atender) {
      setImportando(false);
      setAtendiendo(true);
      return mostrarHerramienta();
    }
    if (a.plantilla) {
      setChatAbierto(true);
      setTexto(a.plantilla);
      requestAnimationFrame(() => {
        const c = cajaRef.current;
        if (!c) return;
        c.focus();
        // El cursor queda en el primer hueco "…" (seleccionado para escribir encima); si no hay, al final.
        const i = a.plantilla!.indexOf("…");
        if (i >= 0) c.setSelectionRange(i, i + 1);
        else c.setSelectionRange(a.plantilla!.length, a.plantilla!.length);
      });
      return;
    }
    if (a.mensaje) enviar(a.mensaje);
  }

  /** Atender/importar se abren bajo el chat: se lleva la vista hasta ahí (desde el panel queda lejos). */
  function mostrarHerramienta() {
    setChatAbierto(true);
    setTimeout(() => document.getElementById("herramienta-asistente")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  }

  /** Botones de captura del panel Hoy: la misma herramienta del chat que ya existe. */
  function accionDeCaptura(a: AccionCaptura) {
    accion(ACCION_DE_CAPTURA[a]);
  }

  /** "Mi jornada": el pedido va al chat y la vista baja hasta la respuesta. */
  function pedirDesdeJornada(texto: string) {
    enviar(texto);
    setTimeout(() => document.querySelector('[aria-label="Chat con el asistente"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  /** "¿Qué falta?" desde un caso de la bandeja: el chat queda sobre ese caso. */
  function preguntarSobreCaso(caso: CasoChat, pregunta: string) {
    setCasoChat(caso);
    enviar(pregunta, undefined, caso);
    setTimeout(() => document.querySelector('[aria-label="Chat con el asistente"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  function irAPropuestas() {
    document.querySelector("[data-propuesta-pendiente]")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** Botón Pegar: trae lo copiado (p. ej. un mensaje de WhatsApp) a la caja de texto. */
  async function pegarDeWhatsapp() {
    try {
      const copiado = (await navigator.clipboard.readText()).trim();
      if (!copiado) return void toast.info("No hay nada copiado.");
      setTexto((v) => (v.trim() ? `${v.trimEnd()}\n${copiado}` : copiado).slice(0, MAX_MENSAJE));
      requestAnimationFrame(() => cajaRef.current?.focus());
    } catch {
      toast.error("El navegador no dejó leer lo copiado. Mantén presionada la caja de texto y elige Pegar.");
    }
  }

  function alTeclear(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      enviar(texto);
    }
  }

  const acciones = accionesRapidas(hoy, administracion);
  // Los botones de "Opciones:" solo valen en la última respuesta del asistente.
  const ultimoAsistente = [...mensajes].reverse().find((m) => m.autor === "asistente")?.id;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="grid items-start gap-5 pb-28 lg:grid-cols-[minmax(0,1fr)_400px] lg:pb-2 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="min-w-0 space-y-4">
          <Bandeja panel={hoyInicial} inicial={bandejaInicial} onPreguntar={preguntarSobreCaso} onPedir={pedirDesdeJornada} />
          {/* Tu día: avance y atajos, ligero. El detalle (horario, reportes, indicadores) a un toque. */}
          <TuDia panel={hoyInicial} onHerramienta={accion} onAccion={accionDeCaptura} />
          <details className="group rounded-3xl bg-white/70 ring-1 ring-slate-200/70 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 sm:px-6">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 text-slate-500" aria-hidden>
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-medium text-slate-700">Tu horario y reportes del día</span>
              <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-slate-100 p-3 sm:p-4">
              <PanelHoy compacto inicial={hoyInicial} propuestasPendientes={pendientes.length} onVerPropuestas={irAPropuestas} onAccion={accionDeCaptura} onPedir={pedirDesdeJornada} onHerramienta={accion} />
            </div>
          </details>
        </div>

        <section
          aria-label="Chat con el asistente"
          className={cn(
            "scroll-mt-4 flex-col overflow-hidden bg-slate-50 lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-12rem)] lg:min-h-[32rem] lg:rounded-3xl lg:shadow-sm lg:ring-1 lg:ring-slate-200/80",
            chatAbierto ? "flex max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:h-dvh" : "hidden"
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-4">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy text-white" aria-hidden>
                <IsotipoLymbika className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900">Asistente</h2>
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
              <Button type="button" variant="ghost" size="icon" onClick={() => setChatAbierto(false)} className="h-11 w-11 rounded-full lg:hidden" aria-label="Cerrar el chat">
                <X className="h-5 w-5" aria-hidden />
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={nuevaConversacion} disabled={pensando || mensajes.length === 0} className="h-11 rounded-full px-3">
                <RotateCcw className="mr-1 h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Nueva conversación</span>
                <span className="sm:hidden">Nueva</span>
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-5 bg-slate-50 px-3 py-4 sm:px-5 sm:py-5 max-lg:overflow-y-auto lg:min-h-0 lg:overflow-y-auto" aria-live="polite">
            {mensajes.length === 0 && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy text-white" aria-hidden>
                    <IsotipoLymbika className="h-5 w-5" />
                  </span>
                  <p className="rounded-3xl rounded-tl-lg bg-white px-4 py-3 text-[16px] leading-relaxed text-slate-800 shadow-sm ring-1 ring-slate-200/80 sm:text-[15px]">
                    Pregúntame por un paciente o pídeme algo como a un compañero. Nada se guarda hasta que tú apruebas.
                  </p>
                </div>
                {/* Los atajos completos, plegados: arriba ya están "Tus herramientas" y no se repiten a la vista. */}
                <details className="group rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                  <summary className="cursor-pointer list-none text-[15px] font-semibold text-primary marker:hidden">
                    Más atajos <span className="inline-block transition-transform group-open:rotate-180">▾</span>
                  </summary>
                  <div className="mt-3">
                    <Sugerencias acciones={acciones} deshabilitado={pensando} onAccion={accion} />
                  </div>
                </details>
              </div>
            )}
            {mensajes.map((m) => (
              <div key={m.id} className="space-y-3">
                <BurbujaMensaje autor={m.autor} texto={m.texto} graficas={m.graficas} onOpcion={m.id === ultimoAsistente && !pensando ? enviar : undefined} />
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
                {(() => {
                  // Avisos a varias personas: un resultado compacto por destinatario.
                  const avisos = m.tarjetas?.filter((t) => t.tipo === "aviso_tarea") ?? [];
                  const agrupar = avisos.length > 1;
                  return (
                    <>
                      {agrupar && <AvisosAgrupados avisos={avisos} />}
                      {m.tarjetas?.filter((t) => !agrupar || t.tipo !== "aviso_tarea").map((t) => <TarjetaWhatsapp key={t.id} tarjeta={t} />)}
                    </>
                  );
                })()}
              </div>
            ))}
            {pensando && (
              <p
                role="status"
                className="ml-[2.625rem] flex w-fit max-w-[calc(100%-2.625rem)] items-center gap-2 rounded-full bg-white px-4 py-2 text-[15px] text-slate-700 shadow-sm ring-1 ring-slate-200 animate-in fade-in-0"
              >
                <span className="flex items-center gap-1" aria-hidden>
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-navy" />
                </span>
                <span className="font-medium">Pensando…</span>
                {/* El servicio manda "Pensando…" como primera etapa: no repetirlo. */}
                {etapa && !/^pensando/i.test(etapa) && <span className="truncate text-slate-500">· {etapa}</span>}
              </p>
            )}
            <div ref={finRef} />
          </div>

          {importando && (
            <div id="herramienta-asistente" className="scroll-mt-24 px-3 pb-3 sm:px-4">
              <ImportarChat ocupado={pensando} onImportar={importar} onCerrar={() => setImportando(false)} />
            </div>
          )}
          {subiendoFoto && (
            <div id="herramienta-asistente" className="scroll-mt-24 px-3 pb-3 sm:px-4">
              <SubirFoto onCerrar={() => setSubiendoFoto(false)} onListo={(m) => agregar("sistema", m)} />
            </div>
          )}
          {atendiendo && (
            <div id="herramienta-asistente" className="scroll-mt-24 px-3 pb-3 sm:px-4">
              <AtenderMensaje ocupado={pensando} onAtender={atender} onCerrar={() => setAtendiendo(false)} />
            </div>
          )}

          <div className="sticky bottom-0 z-10 space-y-2.5 border-t border-slate-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4">
            {casoChat && (
              <p className="flex w-fit max-w-full items-center gap-2 rounded-full bg-blue-50 py-1 pl-3 pr-1 text-sm text-blue-900 ring-1 ring-blue-200">
                <span className="truncate">
                  Sobre <b>{casoChat.nombre}</b> <span className="font-mono text-xs text-blue-700/70">{casoChat.folio}</span>
                </span>
                <button type="button" onClick={() => setCasoChat(null)} className="rounded-full p-1 hover:bg-blue-100" aria-label="Dejar de hablar de este caso">
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </p>
            )}
            {/* Con el chat vacío las preguntas están en "¿Qué necesitas?"; después, como atajos en una fila deslizable. */}
            {mensajes.length > 0 && (
              <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" aria-label="Atajos">
                {acciones.map((a) => (
                  <button
                    key={a.etiqueta}
                    type="button"
                    onClick={() => accion(a)}
                    disabled={pensando && !a.plantilla}
                    className="flex h-10 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-full bg-slate-100 px-4 text-[15px] font-semibold text-slate-800 transition-colors hover:bg-navy/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] disabled:opacity-50"
                  >
                    <a.icono className={cn("h-4 w-4 shrink-0", a.categoria === "whatsapp" ? CATEGORIAS[a.categoria].icono : "text-navy")} aria-hidden />
                    {a.etiqueta}
                  </button>
                ))}
              </div>
            )}
            <form
              className="rounded-[1.75rem] bg-white shadow-sm ring-1 ring-slate-300 transition focus-within:ring-2 focus-within:ring-navy/50"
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
                className="max-h-40 min-h-[3.25rem] resize-none border-0 bg-transparent px-4 pb-1 pt-3 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              <div className="flex items-center gap-1 px-2 pb-2">
              {dictado.disponible && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={dictado.escuchando ? "destructive" : "ghost"}
                      size="icon"
                      className="h-11 w-11 shrink-0 rounded-full text-slate-600"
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
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-full text-slate-600"
                onClick={() => accion({ foto: true })}
                disabled={pensando}
                aria-label="Foto al paciente"
              >
                <Camera className="h-5 w-5" aria-hidden />
              </Button>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11 shrink-0 rounded-full text-slate-600"
                    onClick={() => void pegarDeWhatsapp()}
                    disabled={pensando}
                    aria-label="Pegar lo que copiaste (por ejemplo, de WhatsApp)"
                  >
                    <ClipboardPaste className="h-5 w-5" aria-hidden />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">Pega lo que copiaste de WhatsApp y el asistente lo trabaja.</TooltipContent>
              </Tooltip>
              <Button type="submit" size="icon" className="ml-auto h-11 w-11 shrink-0 rounded-full bg-navy text-white hover:bg-navy/90 disabled:bg-slate-300 disabled:opacity-100" disabled={pensando || !texto.trim()} aria-label="Enviar">
                <SendHorizontal className="h-5 w-5" aria-hidden />
              </Button>
              </div>
            </form>
            {dictado.error && <p className="text-xs text-red-700">{dictado.error}</p>}
          </div>
        </section>
      </div>
      {/* Teléfono: barra fija abajo (con su propio espacio, no tapa texto) que abre el chat. */}
      {!chatAbierto && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setChatAbierto(true)}
            className="flex h-14 w-full items-center gap-3 rounded-full bg-white pl-2.5 pr-4 text-left text-base text-slate-500 shadow-sm ring-1 ring-slate-300 active:scale-[0.99]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy text-white">
              <IsotipoLymbika className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate">{pensando ? "El asistente está respondiendo…" : "Pregúntale al asistente…"}</span>
            {pensando && <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />}
          </button>
        </div>
      )}
    </TooltipProvider>
  );
}
