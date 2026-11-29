"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, RotateCcw, SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { aplicarPropuesta, enviarMensaje } from "@/app/data/actions/agente-actions";
import type { CodigoErrorAgente, EstadoPropuesta, PropuestaParaUI } from "@/types/agente";
import BurbujaMensaje, { type Autor } from "./burbuja-mensaje";
import TarjetaPropuesta from "./tarjeta-propuesta";

/**
 * Chat con el asistente de casos.
 *
 * Todo vive en memoria de la pestaña a propósito: la conversación lleva datos
 * de pacientes y no se guarda en localStorage. Al recargar se empieza de nuevo;
 * el asistente en el servidor tampoco conserva sesiones tras reiniciarse.
 *
 * Nada se escribe en un caso sin el botón Aprobar. Un "sí" en el chat no
 * aplica nada: así lo exige el servicio.
 */

const MAX_MENSAJE = 4000;

type Mensaje = { id: number; autor: Autor; texto: string; propuestas?: string[] };

type Seguimiento = {
  propuesta: PropuestaParaUI;
  estado: EstadoPropuesta;
  error?: string;
  reintentable?: boolean;
};

/** Errores al aplicar que no se arreglan reintentando la misma propuesta. */
const DEFINITIVOS: CodigoErrorAgente[] = ["FORBIDDEN", "STALE_DATA", "EXPIRED", "VALIDATION", "NOT_FOUND"];

const BIENVENIDA =
  "Escribe una nota del caso en texto libre (por ejemplo: \"Hablé con la paciente de LYM-…, " +
  "ya tiene estudios; la valoración queda para el jueves\") o pregunta por tus casos y tareas. " +
  "Si propongo cambios, los verás como tarjetas: nada se guarda hasta que tú los apruebes.";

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
  return esAccionVieja(e)
    ? "La página se actualizó en el servidor. Recárgala para seguir (la conversación se perderá)."
    : "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.";
}

function avisarTransporte(e: unknown, aviso: string) {
  toast.error(aviso, esAccionVieja(e) ? { action: { label: "Recargar", onClick: () => window.location.reload() } } : undefined);
}

export default function Asistente() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [propuestas, setPropuestas] = useState<Record<string, Seguimiento>>({});
  const [sesionId, setSesionId] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [pensando, startTransition] = useTransition();
  /** Avisos para el modelo que se anteponen al siguiente mensaje (rechazos, aprobaciones). */
  const contextoPendiente = useRef<string[]>([]);
  const siguienteId = useRef(1);
  const finRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes, pensando]);

  function agregar(autor: Autor, textoMensaje: string, ids?: string[]) {
    setMensajes((m) => [...m, { id: siguienteId.current++, autor, texto: textoMensaje, propuestas: ids }]);
  }

  function actualizar(id: string, cambio: Partial<Seguimiento>) {
    setPropuestas((p) => (p[id] ? { ...p, [id]: { ...p[id], ...cambio } } : p));
  }

  /**
   * Manda un mensaje al asistente. `reemplaza` = id de la propuesta que se está
   * editando: si llega una propuesta nueva del mismo caso, la vieja queda como
   * reemplazada y ya no se puede aprobar.
   */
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
        r = await enviarMensaje({ mensaje: conContexto, sesionId });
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
        // La sesión se perdió (reinicio del servicio): se empieza otra limpia.
        if (r.codigo === "NOT_FOUND" && sesionId) {
          setSesionId(null);
          agregar("sistema", `${r.error} Vuelve a enviar tu mensaje.`);
        } else {
          agregar("sistema", r.error);
        }
        if (r.codigo === "UNAUTHENTICATED") toast.error(r.error);
        return;
      }

      contextoPendiente.current = [];
      if (r.sesionId) setSesionId(r.sesionId);

      const nuevas = r.propuestas;
      setPropuestas((p) => {
        const siguiente = { ...p };
        for (const prop of nuevas) siguiente[prop.propuestaId] = { propuesta: prop, estado: "pendiente" };
        if (
          reemplaza &&
          siguiente[reemplaza.propuestaId] &&
          nuevas.some((n) => n.casoDocumentId === reemplaza.casoDocumentId)
        ) {
          siguiente[reemplaza.propuestaId] = { ...siguiente[reemplaza.propuestaId], estado: "reemplazada" };
        }
        return siguiente;
      });
      agregar("asistente", r.respuesta || (nuevas.length ? "Preparé esta propuesta:" : "Listo."), nuevas.map((n) => n.propuestaId));

      if (reemplaza && !nuevas.some((n) => n.casoDocumentId === reemplaza.casoDocumentId)) {
        agregar("sistema", "El asistente no generó una propuesta nueva; la original sigue pendiente.");
      }
    });
  }

  async function aprobar(id: string) {
    const seguimiento = propuestas[id];
    if (!seguimiento) return;
    actualizar(id, { estado: "aplicando", error: undefined });

    let r: Awaited<ReturnType<typeof aplicarPropuesta>>;
    try {
      r = await aplicarPropuesta(seguimiento.propuesta.token);
    } catch (e) {
      // No se sabe si llegó a aplicarse; reintentar es seguro (el servicio no duplica).
      const aviso = avisoDeTransporte(e);
      actualizar(id, { estado: "error", error: `${aviso} Puedes reintentar: no se duplica.`, reintentable: true });
      avisarTransporte(e, aviso);
      return;
    }
    if (!r.ok) {
      actualizar(id, { estado: "error", error: r.error, reintentable: !DEFINITIVOS.includes(r.codigo) });
      toast.error(r.error);
      return;
    }
    actualizar(id, { estado: "aplicada" });
    const folio = r.folio ?? seguimiento.propuesta.folio ?? "el caso";
    toast.success(r.duplicado ? `Esta propuesta ya estaba aplicada en ${folio}.` : `Cambios aplicados en ${folio}.`);
    contextoPendiente.current.push(`(Nota de la interfaz: el usuario aprobó y ya se aplicó la propuesta ${id}.)`);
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

  function alTeclear(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      enviar(texto);
    }
  }

  return (
    <div className="flex h-[calc(100vh-10rem)] min-h-[28rem] flex-col rounded-xl border bg-muted/20">
      <div className="flex items-center justify-between border-b bg-background px-4 py-2 rounded-t-xl">
        <p className="text-sm text-muted-foreground">
          Las propuestas solo se guardan al aprobarlas. La conversación no se guarda al recargar.
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={nuevaConversacion}
          disabled={pensando || mensajes.length === 0}
        >
          <RotateCcw className="mr-1 h-4 w-4" aria-hidden />
          Nueva conversación
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {mensajes.length === 0 && <BurbujaMensaje autor="asistente" texto={BIENVENIDA} />}

        {mensajes.map((m) => (
          <div key={m.id} className="space-y-3">
            <BurbujaMensaje autor={m.autor} texto={m.texto} />
            {m.propuestas?.map((id) => {
              const s = propuestas[id];
              if (!s) return null;
              return (
                <TarjetaPropuesta
                  key={id}
                  propuesta={s.propuesta}
                  estado={s.estado}
                  error={s.error}
                  reintentable={s.reintentable}
                  ocupado={pensando}
                  onAprobar={() => aprobar(id)}
                  onRechazar={() => rechazar(id)}
                  onEditar={(mensaje) => enviar(mensaje, s.propuesta)}
                />
              );
            })}
          </div>
        ))}

        {pensando && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Pensando… puede tardar hasta un minuto.
          </p>
        )}
        <div ref={finRef} />
      </div>

      <form
        className="flex items-end gap-2 border-t bg-background p-3 rounded-b-xl"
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
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={alTeclear}
          maxLength={MAX_MENSAJE}
          rows={2}
          placeholder="Escribe una nota o pregunta… (Enter envía, Shift+Enter salto de línea)"
          disabled={pensando}
          className="min-h-[3rem] resize-none"
        />
        <Button type="submit" disabled={pensando || !texto.trim()} aria-label="Enviar">
          <SendHorizontal className="h-4 w-4" aria-hidden />
        </Button>
      </form>
    </div>
  );
}
