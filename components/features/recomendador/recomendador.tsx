"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Loader2, MessageCircleHeart, RotateCcw, SendHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  enviarAlRecomendador,
  FalloRecomendador,
  MENSAJE_DE_ERROR,
  type MensajeChat,
} from "@/lib/recomendador";
import { TextoChat } from "./texto-chat";
import { TarjetaProductoChat } from "./tarjeta-producto-chat";

/**
 * Burbuja de chat del recomendador de productos (asistente de farmacia).
 *
 * - Se muestra solo con NEXT_PUBLIC_RECOMENDADOR=true. La variable se lee aquí, en el
 *   navegador, y no en el layout: Next fija las NEXT_PUBLIC_* en el código del cliente al
 *   compilar, pero en el servidor de Amplify no llegan, y leída en el layout daba siempre
 *   falso (dic-2026: la burbuja no salía en producción con la variable puesta).
 * - La conversación vive en sessionStorage (esta pestaña) y no se guarda en ningún servidor:
 *   el backend recibe el historial en cada mensaje y no lo almacena (son datos de salud).
 * - Va encima del botón de WhatsApp y se oculta donde estorba o no aplica (carrito, pago,
 *   dashboard, casos de pacientes).
 */

// Acepta "true" con mayúsculas o espacios, como se escribe a veces en la consola de Amplify.
// Se lee como `process.env.X` simple, sin `?.`: es la forma que Next sustituye por el valor
// al compilar.
const VALOR_ACTIVO: string = process.env.NEXT_PUBLIC_RECOMENDADOR ?? "";
const ACTIVO = VALOR_ACTIVO.trim().toLowerCase() === "true";

const CLAVE = "lymbika:recomendador";
const MAX_TEXTO = 1000;

const RUTAS_OCULTAS = ["/cart", "/success", "/successError", "/dashboard", "/case/", "/schedules", "/login", "/signup"];

const SUGERENCIAS = ["Tengo gripa", "Me duele la cabeza", "Tengo acidez", "¿La loratadina da sueño?"];

const BIENVENIDA =
  "¡Hola! Soy el asistente de la farmacia. Cuéntame qué molestia tienes o qué producto buscas y te ayudo a encontrar opciones de venta libre.";

function leerGuardado(): MensajeChat[] {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    const datos = crudo ? JSON.parse(crudo) : [];
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}

export default function Recomendador() {
  const pathname = usePathname();
  const [montado, setMontado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMontado(true);
    setMensajes(leerGuardado());
  }, []);

  useEffect(() => {
    if (!montado) return;
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify(mensajes));
    } catch {
      // Modo privado o almacenamiento lleno: el chat sigue funcionando sin guardarse.
    }
  }, [mensajes, montado]);

  useEffect(() => {
    finRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensajes, pensando, abierto]);

  if (!ACTIVO || !montado || RUTAS_OCULTAS.some((r) => pathname?.startsWith(r))) return null;

  async function enviar(contenido: string) {
    const limpio = contenido.trim().slice(0, MAX_TEXTO);
    if (!limpio || pensando) return;
    const historial: MensajeChat[] = [...mensajes, { rol: "usuario", texto: limpio }];
    setMensajes(historial);
    setTexto("");
    setError(null);
    setPensando(true);
    try {
      const r = await enviarAlRecomendador(historial);
      setMensajes([...historial, { rol: "asistente", texto: r.respuesta, productos: r.productos }]);
    } catch (err) {
      // El mensaje del cliente se queda en pantalla y en el texto para reintentar.
      setMensajes(mensajes);
      setTexto(limpio);
      setError(MENSAJE_DE_ERROR[err instanceof FalloRecomendador ? err.codigo : "NO_DISPONIBLE"]);
    } finally {
      setPensando(false);
    }
  }

  function nuevaConversacion() {
    setMensajes([]);
    setError(null);
    setTexto("");
  }

  const burbuja = (
    <button
      type="button"
      onClick={() => setAbierto(true)}
      aria-label="Abrir asistente de farmacia"
      // Encima del botón de WhatsApp (bottom 24 px, ~48 px de alto).
      style={{ position: "fixed", bottom: "84px", right: "12px", zIndex: 9999 }}
      className="flex items-center gap-2 rounded-full bg-primary p-3 text-sm font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 md:px-4"
    >
      <MessageCircleHeart className="h-5 w-5 shrink-0" />
      <span className="hidden md:inline">Asistente de farmacia</span>
    </button>
  );

  const panel = (
    <div
      role="dialog"
      aria-label="Asistente de farmacia"
      style={{ zIndex: 10000 }}
      className="fixed inset-0 flex flex-col bg-background md:inset-auto md:bottom-6 md:right-3 md:h-[min(620px,calc(100vh-48px))] md:w-[400px] md:rounded-xl md:border md:shadow-2xl"
    >
      <header className="flex items-start justify-between gap-2 border-b px-4 py-3">
        <div>
          <p className="font-semibold">Asistente de farmacia</p>
          <p className="text-xs text-muted-foreground">
            Orientación general, no sustituye una consulta médica. En una urgencia llama al 911.
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          {mensajes.length > 0 && (
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={nuevaConversacion} aria-label="Nueva conversación" title="Nueva conversación">
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setAbierto(false)} aria-label="Cerrar">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm">
        <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-muted px-3 py-2">{BIENVENIDA}</div>
        {mensajes.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGERENCIAS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => enviar(s)}
                className="rounded-full border px-3 py-1 text-xs transition-colors hover:bg-muted"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {mensajes.map((m, i) =>
          m.rol === "usuario" ? (
            <div key={i} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-primary px-3 py-2 text-primary-foreground">
              {m.texto}
            </div>
          ) : (
            <div key={i} className="space-y-2">
              <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-muted px-3 py-2">
                <TextoChat texto={m.texto} />
              </div>
              {m.productos?.map((p) => <TarjetaProductoChat key={p.id} producto={p} />)}
            </div>
          )
        )}

        {pensando && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Revisando el catálogo…
          </div>
        )}
        {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
        <div ref={finRef} />
      </div>

      <form
        className="flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          enviar(texto);
        }}
      >
        <Textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value.slice(0, MAX_TEXTO))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enviar(texto);
            }
          }}
          placeholder="Escribe tu molestia o el producto que buscas…"
          rows={1}
          className="max-h-32 min-h-10 resize-none text-sm"
          disabled={pensando}
        />
        <Button type="submit" size="icon" disabled={pensando || !texto.trim()} aria-label="Enviar">
          <SendHorizontal className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );

  return createPortal(abierto ? panel : burbuja, document.body);
}
