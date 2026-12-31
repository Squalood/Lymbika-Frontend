"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCheck, Paperclip, ChevronDown, ClipboardPaste, History, Info, Loader2, Maximize2, Mic, MicOff, Minimize2, RotateCcw, SendHorizontal, SlidersHorizontal, X } from "lucide-react";
import TuDia from "./tu-dia";
import MiTrabajoVista from "./mi-trabajo";
import PestanasPrincipales, { COOKIE_VISTA } from "./pestanas-principales";
import FuentesRespuesta from "./fuentes-respuesta";
import ConversacionesIA, { type ConversacionArchivada } from "./conversaciones-ia";
import { pacienteDeFolio } from "./sin-folio";
import OrbeIA from "./orbe-ia";
import AgenteTrabajando from "./agente-trabajando";
import BienvenidaChat from "./bienvenida-chat";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { aplicarPropuesta, enviarMensaje, importarChatWhatsApp, enviarMensajeAsincrono, resultadoMensaje } from "@/app/data/actions/agente-actions";
import type { MiTrabajo, PendienteTrabajo } from "@/types/agente";
import type { AccionCaptura, Bandeja as DatosBandeja, CodigoErrorAgente, Entrante, RespuestaChat, EstadoPropuesta, PanelHoy as Panel, PropuestaParaUI, RespuestaImportar, TarjetaAgente, GraficaAgente } from "@/types/agente";
import BurbujaMensaje, { type Autor } from "./burbuja-mensaje";
import { sufijoUsuario } from "@/lib/datos-locales";
import SubirFoto from "./subir-foto";
import TarjetaPanorama, { type PanoramaRapido } from "./panorama-rapido";
import ResumenLateral from "./resumen-lateral";
import ImportarChat from "./importar-chat";
import AtenderMensaje from "./atender-mensaje";
import TarjetaWhatsapp from "./tarjeta-whatsapp";
import PanelHoy from "./panel-hoy";
import Bandeja, { primerNombre, type CasoChat } from "./bandeja";
import AvisosAgrupados from "./avisos-agrupados";
import { CATEGORIAS, accionesRapidas, opcionesInicio, type Accion } from "./acciones-rapidas";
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
  registrar_cotizacion: { plantilla: "Cotización de (paciente) …: monto $, vigencia hasta " },
  registrar_estudio: { plantilla: "Estudio pedido para (paciente) …: tipo , laboratorio , fecha prometida " },
  bitacora: { plantilla: "Así quedó: " },
};
const SONDEO_MS = 1200;

type Mensaje = { id: number; autor: Autor; texto: string; propuestas?: string[]; tarjetas?: TarjetaAgente[]; graficas?: GraficaAgente[]; fuentes?: string[]; panorama?: PanoramaRapido };

type Seguimiento = {
  propuesta: PropuestaParaUI;
  estado: EstadoPropuesta;
  error?: string;
  reintentable?: boolean;
};

type Guardado = { v: 1; mensajes: Mensaje[]; propuestas: Record<string, Seguimiento>; sesionId: string | null };
/** Conversaciones anteriores de hoy (Lymbika IA), en `asistente:archivo:<día>:u<id>`. */
type Archivada = ConversacionArchivada & { guardado: Guardado };
const MAX_ARCHIVO = 12;
const tituloDe = (m: Mensaje[]) => (m.find((x) => x.autor === "usuario")?.texto ?? "Conversación").replace(/\s+/g, " ").slice(0, 60);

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
    r.caso ? `Chat de **${pacienteDeFolio(r.caso.folio ?? "") ?? "este caso"}** (${a.mensajes} mensajes).` : `Chat de ${a.mensajes} mensajes; no encontré el caso.`,
  ];
  const puntos = [
    a.estudios.length ? `Estudios: ${a.estudios.map((e) => e.tipo + (e.fecha ? ` (${e.fecha})` : "")).join(", ")}` : null,
    a.cotizacion ? "Pide cotización" : null,
    a.citas.length ? `Cita: ${a.citas.join(", ")}` : null,
    a.cirugia ? `Fecha de cirugía: ${a.cirugia}` : null,
    a.pago ? "Pago o comprobante → tarea confidencial para administración" : null,
  ].filter(Boolean);
  if (puntos.length) lineas.push(...puntos.map((p) => `- ${p}`));
  if (r.candidatos.length) lineas.push(`Casos posibles: ${r.candidatos.map((c) => `${c.nombrePila} (tel. …${c.telefonoTermina ?? "?"})`).join("; ")}`);
  lineas.push(r.siguiente);
  return lineas.join("\n");
}

type Props = {
  hoyInicial: Panel | null;
  bandejaInicial: DatosBandeja | null;
  hoy: string;
  administracion: boolean;
  usuarioId: number | null;
  miTrabajo: MiTrabajo | null;
  casoInicial: string | null;
  coordinarInicial: boolean;
  /** `?ia=1`: entra directo a Lymbika IA. */
  iaInicial?: boolean;
  /** La última pestaña elegida era Mi trabajo (cookie de pantalla). */
  trabajoInicial?: boolean;
  /** `?empezar=1` («Empezar» del correo de las 8:00) o `?empezar=semana` («Planear mi semana» del domingo): el asistente arranca solo. */
  empezarInicial?: "dia" | "semana" | null;
};

export default function Asistente({ hoyInicial, bandejaInicial, hoy, administracion, usuarioId, miTrabajo, casoInicial, coordinarInicial, iaInicial = false, trabajoInicial = false, empezarInicial = null }: Props) {
  // Lymbika IA es la cara principal (como una app de chat); Mi trabajo, a una pestaña.
  // Un enlace a un caso (?caso=) entra directo a Mi trabajo. La bandeja del equipo queda a un toque para quien coordina.
  const [vista, setVista] = useState<"ia" | "trabajo" | "bandeja">(!miTrabajo ? "bandeja" : (casoInicial || trabajoInicial) && !iaInicial ? "trabajo" : "ia");
  const enTrabajo = vista === "trabajo";
  const enIA = vista === "ia";
  const [pendientesTrabajo, actualizarPendientes] = useState(miTrabajo?.pendientes ?? []);
  const [porHacer, setPorHacer] = useState<number | null>(null);
  // C11: por id del usuario autenticado, nunca por nombre ni "yo". Sin id, nada se guarda.
  const sufijo = sufijoUsuario(usuarioId);
  const clave = sufijo ? `asistente:${hoy}:${sufijo}` : null;
  // Termina en el id del usuario, como pide limpiarDatosLocales (C11): se borra al cerrar sesión.
  const claveArchivo = sufijo ? `asistente:archivo:${hoy}:${sufijo}` : null;
  // Recargar no te saca de la pestaña en la que estabas: solo una preferencia de pantalla, sin datos (cookie de sesión).
  function cambiarVista(v: "ia" | "trabajo" | "bandeja") {
    setVista(v);
    document.cookie = `${COOKIE_VISTA}=${v === "trabajo" ? "trabajo" : "ia"}; path=/dashboard/asistente; SameSite=Lax`;
  }
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [propuestas, setPropuestas] = useState<Record<string, Seguimiento>>({});
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [importando, setImportando] = useState(false);
  const [atendiendo, setAtendiendo] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [pasos, setPasos] = useState<string[]>([]);
  const [pensando, startTransition] = useTransition();
  const [aprobandoTodas, setAprobandoTodas] = useState(false);
  const [restaurado, setRestaurado] = useState(false);
  // Caso que se está viendo: el asistente lo recibe como contexto para no volver a explicarlo.
  const [casoChat, setCasoChat] = useState<CasoChat | null>(null);
  // En el teléfono el chat es un botón flotante que se abre a pantalla completa.
  const [chatAbierto, setChatAbierto] = useState(false);
  // Lymbika IA a pantalla completa (también en escritorio), con sus conversaciones de hoy.
  const [completo, setCompleto] = useState(false);
  const [archivo, setArchivo] = useState<Archivada[]>([]);
  const [verHistorial, setVerHistorial] = useState(false);
  // Pasos que se vieron mientras trabajaba: se quedan como "fuentes" de la respuesta.
  const ultimasFuentes = useRef<string[]>([]);
  useEffect(() => {
    if (!completo) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const alTecla = (e: KeyboardEvent) => e.key === "Escape" && setCompleto(false);
    window.addEventListener("keydown", alTecla);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("keydown", alTecla);
    };
  }, [completo]);
  useEffect(() => {
    // Solo la bandeja abre el chat encima en el teléfono; en Lymbika IA el chat ya es la pantalla.
    if (!chatAbierto || vista !== "bandeja" || window.matchMedia("(min-width: 1024px)").matches) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [chatAbierto, vista]);
  const contextoPendiente = useRef<string[]>([]);
  // Acción del pendiente desde el que se pidió ayuda (contexto para el asistente).
  const pendienteChat = useRef<string | null>(null);
  const siguienteId = useRef(1);
  const recientes = useRef(new Set<number>());
  const finRef = useRef<HTMLDivElement>(null);
  const cajaRef = useRef<HTMLTextAreaElement>(null);

  const dictado = useDictado((t) => setTexto((v) => (v.trim() ? `${v.trimEnd()} ${t}` : t)));

  // ── Conversación del día en sessionStorage ────────────────────────────────
  useEffect(() => {
    try {
      // Limpia conversaciones de otros días y de cualquier otra persona (o sin id).
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k?.startsWith("asistente:") && k !== clave && k !== claveArchivo) sessionStorage.removeItem(k);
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
      const arch = claveArchivo ? sessionStorage.getItem(claveArchivo) : null;
      if (arch) setArchivo((JSON.parse(arch) as Archivada[]).slice(0, MAX_ARCHIVO));
    } catch {
      /* sessionStorage no disponible: se trabaja solo en memoria */
    }
    setRestaurado(true);
  }, [clave, claveArchivo]);

  // «Empezar» (correo de las 8:00): una sola vez, ya restaurada la conversación, el asistente
  // arranca el día. Se quita el parámetro para que recargar no lo repita.
  const empezado = useRef(false);
  useEffect(() => {
    if (!empezarInicial || !restaurado || empezado.current) return;
    empezado.current = true;
    const url = new URL(window.location.href);
    url.searchParams.delete("empezar");
    window.history.replaceState(null, "", url.pathname + url.search);
    const lider = ["direccion", "direccion_medica", "control"].includes(hoyInicial?.persona?.nivel ?? "");
    if (empezarInicial === "semana") enviar("¿Qué hago esta semana? Dame las 3 prioridades con quién y para cuándo, y déjame listo lo que haya que mandar.");
    else enviar(lider ? "Buenos días, ¿qué hago hoy?" : "Buenos días. ¿Qué me toca hoy? Dime lo primero y cómo hacerlo.");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corre una vez, cuando ya se restauró la conversación
  }, [empezarInicial, restaurado]);

  useEffect(() => {
    if (!restaurado || !clave) return;
    try {
      const g: Guardado = { v: 1, mensajes, propuestas, sesionId };
      sessionStorage.setItem(clave, JSON.stringify(g));
    } catch {
      /* lleno o no disponible */
    }
  }, [mensajes, propuestas, sesionId, clave, restaurado]);

  /** Las conversaciones de hoy se escriben en el momento en que cambian (no en un efecto que pueda correr antes de restaurarlas). */
  function guardarArchivo(nuevo: Archivada[]) {
    setArchivo(nuevo);
    try {
      if (claveArchivo) sessionStorage.setItem(claveArchivo, JSON.stringify(nuevo));
    } catch {
      /* lleno o no disponible */
    }
  }

  useEffect(() => {
    if (mensajes.length) finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes.length, pensando]);

  // Teléfono: al abrir el chat se ve lo último, no el principio de la conversación.
  useEffect(() => {
    if (chatAbierto) requestAnimationFrame(() => finRef.current?.scrollIntoView({ block: "end" }));
  }, [chatAbierto]);

  const agregar = useCallback((autor: Autor, textoMensaje: string, ids?: string[], tarjetas?: TarjetaAgente[], graficas?: GraficaAgente[]) => {
    recientes.current.add(siguienteId.current);
    const fuentes = autor === "asistente" && ultimasFuentes.current.length ? ultimasFuentes.current : null;
    if (autor === "asistente") ultimasFuentes.current = [];
    setMensajes((m) => [
      ...m,
      {
        id: siguienteId.current++,
        autor,
        texto: textoMensaje,
        propuestas: ids,
        ...(tarjetas?.length ? { tarjetas } : {}),
        ...(graficas?.length ? { graficas } : {}),
        ...(fuentes ? { fuentes } : {}),
      },
    ]);
  }, []);

  function actualizar(id: string, cambio: Partial<Seguimiento>) {
    setPropuestas((p) => (p[id] ? { ...p, [id]: { ...p[id], ...cambio } } : p));
  }

  /** Sondea qué está haciendo el asistente mientras dura `trabajo`. */
  async function conProgreso<T>(trabajo: (peticionId: string) => Promise<T>): Promise<T> {
    const peticionId = crypto.randomUUID();
    setPasos([]);
    ultimasFuentes.current = [];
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
        // El servicio manda "Pensando…" como primera etapa: no se repite como paso.
        if (vivo && e && !/^pensando/i.test(e)) {
          if (!ultimasFuentes.current.includes(e)) ultimasFuentes.current = [...ultimasFuentes.current, e].slice(-8);
          setPasos((p) => (p[p.length - 1] === e ? p : [...p, e].slice(-5)));
        }
      }
    };
    void sondear();
    try {
      return await trabajo(peticionId);
    } finally {
      vivo = false;
      setPasos([]);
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

  /** `nueva`: conversación recién empezada (otro paciente); `sesionId` de este render aún es la anterior. */
  function enviar(contenido: string, reemplaza?: PropuestaParaUI, caso?: CasoChat | null, nueva = false) {
    const limpio = contenido.trim();
    if (!limpio || pensando) return;
    setChatAbierto(true);
    const enCaso = caso === undefined ? casoChat : caso;
    const avisos = [
      ...contextoPendiente.current,
      ...(reemplaza ? [`(Nota de la interfaz: corrige la propuesta ${reemplaza.propuestaId} del caso ${reemplaza.folio ?? reemplaza.casoDocumentId}. No escribas estos identificadores en tu respuesta. Si la corrección enseña algo general, propón un aprendizaje (regla 43).)`] : []),
      ...(enCaso
        ? [
            `[Contexto de pantalla: estoy viendo el caso ${enCaso.folio} (${enCaso.nombre})${pendienteChat.current ? `, pendiente «${pendienteChat.current}»` : ""}. Si no nombro a otro paciente, hablo de este caso. No escribas el identificador en tu respuesta.]`,
          ]
        : []),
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
        r = await conProgreso((peticionId) => enviarYEsperar({ mensaje: conContexto, sesionId: nueva ? null : sesionId }, peticionId));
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
        toast.warning(`Se avisó a dirección médica: posible urgencia en ${pacienteDeFolio(r.alerta.folio) ?? "este caso"}.`);
        agregar("sistema", `Se detectaron síntomas: se avisó de inmediato a dirección médica (${pacienteDeFolio(r.alerta.folio) ?? "este caso"}).`);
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
      const enCasoDe = pacienteDeFolio(r.folio ?? s.propuesta.folio ?? "") ?? "el caso";
      toast.success(r.duplicado ? `Ya estaba aplicada en ${enCasoDe}.` : `Aplicado en ${enCasoDe}.`);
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
    contextoPendiente.current.push(`(Nota de la interfaz: el usuario rechazó la propuesta ${id}; no la retomes. Si dice por qué y enseña algo general, propón un aprendizaje (regla 43).)`);
  }

  /** Guarda la conversación actual en las de hoy (si tiene algo) y devuelve el archivo nuevo. */
  function archivarActual(base: Archivada[]): Archivada[] {
    if (!mensajes.length) return base;
    const hora = new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Ciudad_Juarez" }).format(new Date());
    return [{ id: crypto.randomUUID(), titulo: tituloDe(mensajes), hora, guardado: { v: 1 as const, mensajes, propuestas, sesionId } }, ...base].slice(0, MAX_ARCHIVO);
  }

  function abrirConversacion(id: string) {
    if (pensando) return;
    const elegida = archivo.find((c) => c.id === id);
    if (!elegida) return;
    guardarArchivo(archivarActual(archivo.filter((c) => c.id !== id)));
    setCasoChat(null);
    setMensajes(elegida.guardado.mensajes);
    setPropuestas(elegida.guardado.propuestas);
    setSesionId(elegida.guardado.sesionId);
    siguienteId.current = Math.max(siguienteId.current, ...elegida.guardado.mensajes.map((m) => m.id + 1));
    contextoPendiente.current = [];
    pendienteChat.current = null;
    setVerHistorial(false);
  }

  function nuevaConversacion() {
    if (pensando) return;
    guardarArchivo(archivarActual(archivo));
    setVerHistorial(false);
    setCasoChat(null);
    setMensajes([]);
    setPropuestas({});
    setSesionId(null);
    contextoPendiente.current = [];
    pendienteChat.current = null;
  }

  /** Pasar de un paciente a otro empieza otra conversación (la anterior queda en el historial). */
  function separarSiEsOtro(caso: { documentId: string } | null) {
    if (!casoChat || casoChat.documentId === caso?.documentId) return false;
    nuevaConversacion();
    return true;
  }

  /** «¿Cómo vamos?»: las cifras salen al instante (sin IA) mientras el asistente prepara su consejo. */
  async function mostrarPanorama() {
    try {
      const r = await fetch("/api/agente/panorama", { cache: "no-store" });
      if (r.status !== 200) return;
      const j = await r.json().catch(() => null);
      const p = j?.data as PanoramaRapido | null;
      if (!p?.ventas || !p?.pacientes) return;
      recientes.current.add(siguienteId.current);
      setMensajes((m) => [...m, { id: siguienteId.current++, autor: "sistema", texto: "", panorama: p }]);
    } catch {
      // Sin la tarjeta, el asistente igual responde con las cifras.
    }
  }

  function accion(a: Pick<Accion, "importar" | "atender" | "plantilla" | "mensaje" | "foto" | "panorama">) {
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
    if (a.panorama && !pensando) {
      // La tarjeta ya muestra las cifras: el asistente solo aconseja (más corto = más rápido).
      contextoPendiente.current.push("(Nota de la interfaz: el usuario ya ve en pantalla la tarjeta con las cifras del panorama: ventas por farmacia, pacientes y equipo. No repitas números; en 3 líneas di lo que más importa hoy y qué harías, con nombre y acción.)");
      void mostrarPanorama();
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
    if (pensando) return void toast.info("Espera a que termine la respuesta anterior.");
    const nueva = separarSiEsOtro(caso);
    pendienteChat.current = null;
    setCasoChat(caso);
    enviar(pregunta, undefined, caso, nueva);
    setTimeout(() => document.querySelector('[aria-label="Chat con el asistente"]')?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  /** «Pedir ayuda» desde un pendiente: el chat se abre sobre ese caso y esa acción. */
  function pedirAyuda(caso: { documentId: string; paciente: string } | null, pendiente: PendienteTrabajo | null) {
    if (pensando) return void toast.info("Espera a que termine la respuesta anterior.");
    // Un texto a medias sobre otro paciente no se queda en la caja.
    const otro = separarSiEsOtro(caso);
    if (otro) setTexto("");
    pendienteChat.current = pendiente?.accion ?? null;
    if (caso) setCasoChat({ documentId: caso.documentId, folio: caso.documentId, nombre: caso.paciente });
    if (pendiente && (otro || !texto.trim())) setTexto(`Ayúdame con esto: ${pendiente.accion || pendiente.titulo}. ¿Qué falta y qué hago primero?`);
    cambiarVista("ia");
    // Al cambiar de cara, se ve lo último de la conversación y la caja lista para escribir.
    requestAnimationFrame(() => {
      finRef.current?.scrollIntoView({ block: "end" });
      cajaRef.current?.focus();
    });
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

  const visibles = miTrabajo?.perfil === "medico" ? pendientesTrabajo : pendientesTrabajo.filter(p => p.estado !== "en_espera");
  const siguiente = enIA && !mensajes.length && !casoChat && !texto.trim()
    ? visibles.find(p => p.caso && p.estado !== "en_espera") ?? visibles.find(p => p.estado !== "en_espera")
    : undefined;
  const otros = siguiente ? visibles.filter(p => p.id !== siguiente.id) : visibles;
  const ayudarCon = (p: PendienteTrabajo) =>
    pedirAyuda(p.caso ? { documentId: p.caso.documentId, paciente: p.paciente ?? "" } : null, p);
  const acciones = accionesRapidas(hoy, administracion);
  const nombre = hoyInicial?.persona ? primerNombre(hoyInicial.persona.nombre) : null;
  // Los botones de "Opciones:" solo valen en la última respuesta del asistente.
  const ultimoAsistente = [...mensajes].reverse().find((m) => m.autor === "asistente")?.id;

  return (
    <TooltipProvider delayDuration={200}>
      {miTrabajo && vista !== "bandeja" && (
        <PestanasPrincipales vista={vista} porHacer={porHacer ?? visibles.length} pensando={pensando} onCambiar={cambiarVista} />
      )}
      {miTrabajo && (
        // Siempre montado (oculto en Lymbika IA): al volver, sigue en el mismo caso.
        <div className={cn(!enTrabajo && "hidden")}>
          <MiTrabajoVista
            inicial={miTrabajo}
            casoInicial={casoInicial}
            coordinarInicial={coordinarInicial}
            onPedirAyuda={pedirAyuda}
            onPorHacer={setPorHacer}
            onAtenderMensaje={() => {
              cambiarVista("ia");
              setImportando(false);
              setAtendiendo(true);
              mostrarHerramienta();
            }}
            onPendientes={actualizarPendientes}
            onVerBandeja={
              miTrabajo?.perfil === "medico"
                ? null
                : () => {
                    setChatAbierto(false);
                    cambiarVista("bandeja");
                  }
            }
          />
        </div>
      )}
      <div className={cn("grid items-start gap-5 lg:pb-2", vista !== "bandeja" ? "contents" : "pb-28 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]")}>
        <div className={cn("min-w-0 space-y-4", vista !== "bandeja" && "hidden")}>
          {miTrabajo && (
            <button type="button" onClick={() => cambiarVista("ia")} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-navy ring-1 ring-navy/20 hover:bg-white">
              ← Volver a Lymbika IA
            </button>
          )}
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
            "scroll-mt-4 flex-col overflow-hidden bg-slate-50",
            completo
              ? "!fixed !inset-0 !z-50 !flex !h-dvh !w-auto flex-row !rounded-none !shadow-none !ring-0 motion-safe:animate-in motion-safe:fade-in-0"
              : enIA
              ? // Cara principal: la conversación ocupa la pantalla y la caja de escribir queda fija abajo, como una app de chat.
                "!flex min-h-[calc(100dvh-11rem)] !overflow-visible bg-transparent lg:flex-row lg:items-start lg:gap-5"
              : "lg:sticky lg:top-4 lg:flex lg:h-[calc(100dvh-12rem)] lg:min-h-[32rem] lg:rounded-3xl lg:shadow-sm lg:ring-1 lg:ring-slate-200/80",
            enTrabajo && "!hidden",
            enIA ? null : chatAbierto ? "flex max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:h-dvh max-lg:motion-safe:animate-in max-lg:motion-safe:slide-in-from-bottom-10 max-lg:motion-safe:fade-in-0 max-lg:motion-safe:duration-300" : "hidden"
          )}
        >
          {(completo || enIA) && (
            <>
              <ConversacionesIA
                className={cn(
                  completo
                    ? "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-20 max-lg:shadow-2xl"
                    : // Computadora: siempre a la izquierda, fija al desplazarse. Teléfono: se abre con el reloj.
                      "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-[60] max-lg:shadow-2xl max-lg:motion-safe:animate-in max-lg:motion-safe:slide-in-from-left-10 lg:sticky lg:top-[4.5rem] lg:h-[calc(100dvh-6.5rem)] lg:w-60 lg:overflow-hidden lg:rounded-3xl lg:shadow-sm",
                  !verHistorial && "max-lg:hidden"
                )}
                actualTitulo={mensajes.length ? tituloDe(mensajes) : null}
                archivo={archivo}
                deshabilitado={pensando}
                onNueva={nuevaConversacion}
                onAbrir={abrirConversacion}
                onSalir={() => {
                  setCompleto(false);
                  setChatAbierto(false);
                  setVerHistorial(false);
                  if (miTrabajo) cambiarVista("trabajo");
                }}
              />
              {verHistorial && <div className={cn("fixed inset-0 bg-slate-900/30 lg:hidden", completo ? "z-[15]" : "z-[55]")} onClick={() => setVerHistorial(false)} aria-hidden />}
            </>
          )}
          <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", completo && "bg-white", enIA && !completo && "mx-auto w-full max-w-3xl")}>
          <div className={cn("flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4", enIA && !completo ? "pt-1" : "border-b border-slate-200 bg-white pt-[max(0.625rem,env(safe-area-inset-top))]")}>
            <div className="flex items-center gap-2">
              {(completo || enIA) && (
                <Button type="button" variant="ghost" size="icon" onClick={() => setVerHistorial(true)} className="h-11 w-11 rounded-full lg:hidden" aria-label="Conversaciones de hoy">
                  <History className="h-5 w-5" aria-hidden />
                </Button>
              )}
              <OrbeIA activo={pensando} tamano="sm" />
              <div className="leading-tight">
                <h2 className="whitespace-nowrap text-base font-bold text-slate-900">Lymbika IA</h2>
                <p className="flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-500" aria-live="polite">
                  <span className={cn("h-1.5 w-1.5 rounded-full", pensando ? "bg-blue-500 motion-safe:animate-pulse" : "bg-slate-300")} aria-hidden />
                  {pensando ? "Trabajando…" : "Listo para ayudarte"}
                </p>
              </div>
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
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setCompleto((c) => !c)}
                className="hidden h-11 w-11 rounded-full lg:inline-flex"
                aria-label={completo ? "Salir de pantalla completa" : "Pantalla completa"}
              >
                {completo ? <Minimize2 className="h-5 w-5" aria-hidden /> : <Maximize2 className="h-5 w-5" aria-hidden />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setCompleto(false);
                  setChatAbierto(false);
                }}
                className={cn("h-11 w-11 rounded-full", !completo && "lg:hidden", enIA && !completo && "hidden")}
                aria-label="Cerrar el chat"
              >
                <X className="h-5 w-5" aria-hidden />
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={nuevaConversacion} disabled={pensando || mensajes.length === 0} className={cn("h-11 rounded-full px-3", completo && "lg:hidden")}>
                <RotateCcw className="mr-1 h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Nueva conversación</span>
                <span className="sm:hidden">Nueva</span>
              </Button>
            </div>
          </div>

          <div
            className={cn(
              "min-h-0 flex-1 space-y-5 px-3 py-4 sm:px-5 sm:py-5 max-lg:overflow-y-auto lg:min-h-0 lg:overflow-y-auto",
              completo ? "bg-[#F4F8FF] lg:px-[max(1.5rem,calc((100%-48rem)/2))] lg:py-8" : enIA ? "!overflow-visible" : "bg-[#F4F8FF]"
            )}
            aria-live="polite"
          >
            {mensajes.length === 0 && (
              <div className="space-y-4">
                <BienvenidaChat
                  prioridad={siguiente && (
                    <article className="mt-3 rounded-3xl border border-blue-100 bg-white p-5 shadow-sm">
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">Tu siguiente pendiente</p>
                      <h3 className="mt-2 text-xl font-bold leading-tight text-navy">{siguiente.accion || siguiente.titulo}</h3>
                      <p className="mt-1 text-sm text-slate-600">{[siguiente.paciente, siguiente.motivoHoy].filter(Boolean).join(" · ")}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button type="button" className="rounded-full" disabled={pensando} onClick={() => ayudarCon(siguiente)}>Preparar con Lymbika IA</Button>
                        <Button type="button" variant="ghost" disabled={pensando} onClick={() => cambiarVista("trabajo")}>Ver mi trabajo</Button>
                      </div>
                    </article>
                  )}
                  nombre={nombre}
                  opciones={opcionesInicio(hoy, ["direccion", "direccion_medica", "control"].includes(hoyInicial?.persona?.nivel ?? ""))}
                  deshabilitado={pensando}
                  onAccion={accion}
                  onDocumento={() => accion({ foto: true })}
                  amplio={completo || enIA}
                />
                {/* El resto de los atajos, plegados. */}
                <details className="group mx-auto w-full max-w-3xl rounded-2xl bg-white px-4 py-3 ring-1 ring-[#E3EAF7]">
                  <summary className="cursor-pointer list-none text-[15px] font-bold text-[#1F4FD1] marker:hidden">
                    También puedo… <span className="inline-block transition-transform group-open:rotate-180">▾</span>
                  </summary>
                  <div className="mt-3">
                    <Sugerencias acciones={acciones} deshabilitado={pensando} onAccion={accion} />
                  </div>
                </details>
              </div>
            )}
            {mensajes.map((m) => (
              <div key={m.id} className="space-y-3">
                {m.panorama ? <TarjetaPanorama p={m.panorama} /> : <BurbujaMensaje autor={m.autor} texto={m.texto} graficas={m.graficas} animar={recientes.current.has(m.id)} onOpcion={m.id === ultimoAsistente && !pensando ? enviar : undefined} />}
                {m.autor === "asistente" && <FuentesRespuesta pasos={m.fuentes} />}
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
            {pensando && <AgenteTrabajando pasos={pasos} />}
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

          <div
            className={cn(
              "sticky bottom-0 z-10 space-y-2.5 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4",
              completo
                ? "lg:px-[max(1.5rem,calc((100%-48rem)/2))] lg:pb-6"
                : // Fondo sólido bajo los atajos: con el degradado transparente, en el celular los botones quedaban encima de las tarjetas (22-dic-2026).
                  enIA
                  ? "bg-slate-50 pt-3 before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-gradient-to-t before:from-slate-50 before:to-transparent"
                  : "border-t border-slate-200"
            )}
          >
            {casoChat && (
              <p className="flex w-fit max-w-full items-center gap-2 rounded-full bg-blue-50 py-1 pl-3 pr-1 text-sm text-blue-900 ring-1 ring-blue-200">
                <span className="truncate">
                  Sobre <b>{casoChat.nombre}</b>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCasoChat(null);
                    pendienteChat.current = null;
                  }}
                  className="rounded-full p-1 hover:bg-blue-100"
                  aria-label="Dejar de hablar de este caso"
                >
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
              className={cn(
                "relative overflow-hidden rounded-[1.75rem] bg-white shadow-sm ring-1 transition focus-within:shadow-md focus-within:ring-2 focus-within:ring-navy/50",
                pensando ? "ring-transparent" : "ring-slate-300"
              )}
              onSubmit={(e) => {
                e.preventDefault();
                enviar(texto);
              }}
            >
              {pensando && (
                <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[1.75rem] p-[2px] [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]">
                  <span className="absolute inset-[-150%] bg-[conic-gradient(from_0deg,transparent_0_70%,#3b82f6_80%,#7dd3fc_88%,transparent_95%)] motion-safe:animate-spin motion-safe:[animation-duration:2.2s]" />
                </span>
              )}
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
                placeholder={dictado.escuchando ? "Escuchando… habla y luego revisa el texto" : pensando ? "Lymbika IA está trabajando…" : "Pregúntale a Lymbika IA…"}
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
                className="h-11 w-11 shrink-0 rounded-full text-[#2F6BFF] hover:bg-[#EEF3FF]"
                onClick={() => accion({ foto: true })}
                disabled={pensando}
                aria-label="Adjuntar foto o PDF"
              >
                <Paperclip className="h-5 w-5" aria-hidden />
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
              <Button type="submit" size="icon" className="ml-auto h-11 w-11 shrink-0 rounded-full bg-[#2F6BFF] text-white hover:bg-[#245AE0] disabled:bg-slate-300 disabled:opacity-100" disabled={pensando || !texto.trim()} aria-label="Enviar">
                <SendHorizontal className="h-5 w-5" aria-hidden />
              </Button>
              </div>
            </form>
            {dictado.error && <p className="text-xs text-red-700">{dictado.error}</p>}
            {(completo || enIA) && <p className="hidden text-center text-xs text-slate-400 lg:block">Lymbika IA puede equivocarse: revisa antes de aprobar. No diagnostica ni indica tratamientos.</p>}
          </div>
          </div>
          {enIA && !completo && miTrabajo && (
            <ResumenLateral
              className="hidden xl:sticky xl:top-[4.5rem] xl:flex"
              pendientes={otros}
              destacado={!!siguiente}
              porHacer={porHacer ?? visibles.length}
              deshabilitado={pensando}
              onAyuda={ayudarCon}
              onVerTrabajo={() => cambiarVista("trabajo")}
              onPanorama={() => accion({ panorama: true, mensaje: "¿Cómo vamos?" })}
            />
          )}
        </section>
      </div>
      {/* Teléfono: barra fija abajo (con su propio espacio, no tapa texto) que abre el chat. */}
      {!chatAbierto && vista === "bandeja" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setChatAbierto(true)}
            className="flex h-14 w-full items-center gap-3 rounded-full bg-white pl-2.5 pr-4 text-left text-base text-slate-500 shadow-sm ring-1 ring-slate-300 active:scale-[0.99]"
          >
            <OrbeIA activo={pensando} />
            <span className="min-w-0 flex-1 truncate">{pensando ? "El asistente está respondiendo…" : "Pregúntale al asistente…"}</span>
            {pensando && <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />}
          </button>
        </div>
      )}
    </TooltipProvider>
  );
}
