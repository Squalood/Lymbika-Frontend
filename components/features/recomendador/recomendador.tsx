"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Loader2, MessageCircleHeart, RotateCcw, SendHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import {
  ASISTENTE_ACTIVO,
  enviarAlRecomendador,
  EVENTO_ABRIR,
  FalloRecomendador,
  MENSAJE_DE_ERROR,
  pidioKit,
  type MensajeChat,
} from "@/lib/recomendador";
import { TextoChat } from "./texto-chat";
import { AgregarKit } from "./agregar-kit";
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
 * - Abierto: en escritorio, panel flotante en la esquina; en el celular, Drawer de shadcn
 *   (vaul) que sube desde abajo, se cierra deslizando y se acomoda al teclado.
 */

const CLAVE = "lymbika:recomendador";
const MAX_TEXTO = 1000;

const RUTAS_OCULTAS = ["/cart", "/success", "/successError", "/dashboard", "/case/", "/schedules", "/login", "/signup"];

const SUGERENCIAS = ["Ármame un kit para la gripa", "Ármame un botiquín", "Me duele la cabeza", "Tengo acidez", "¿La loratadina da sueño?"];

const AVISO = "Orientación general, no sustituye una consulta médica. En una urgencia llama al 911.";

const BIENVENIDA =
  "¡Hola! Soy el asistente de la farmacia. Cuéntame qué molestia tienes o qué producto buscas y te ayudo a encontrar opciones de venta libre. También te armo un kit completo.";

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
  const esEscritorio = useIsDesktop();
  const [montado, setMontado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);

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

  // Baja al último mensaje moviendo solo la lista: scrollIntoView también movía la página o el
  // Drawer en el celular. El frame de espera deja que el Drawer termine de montarse al abrir.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const lista = listaRef.current;
      lista?.scrollTo({ top: lista.scrollHeight, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [mensajes, pensando, abierto]);

  // En la home, en celular, la burbuja tapaba el título de la portada: sale al empezar a bajar.
  const [bajo, setBajo] = useState(false);
  useEffect(() => {
    const revisar = () => setBajo(window.scrollY > 300);
    revisar();
    window.addEventListener("scroll", revisar, { passive: true });
    return () => window.removeEventListener("scroll", revisar);
  }, []);
  const esperaEnCelular = pathname === "/" && !bajo;

  // El botón de WhatsApp se esconde mientras el chat está abierto (escucha esta clase del body,
  // la misma que usa el flujo de agendar): en el celular quedaba encima del Drawer.
  useEffect(() => {
    if (!abierto) return;
    document.body.classList.add("booking-open");
    return () => document.body.classList.remove("booking-open");
  }, [abierto]);

  // Otras partes del sitio (los kits de la tienda) abren el chat con un mensaje ya escrito.
  const enviarRef = useRef<(contenido: string) => void>(() => {});
  useEffect(() => {
    enviarRef.current = enviar;
  });
  useEffect(() => {
    const abrir = (e: Event) => {
      setAbierto(true);
      enviarRef.current((e as CustomEvent<string>).detail);
    };
    window.addEventListener(EVENTO_ABRIR, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR, abrir);
  }, []);

  if (!ASISTENTE_ACTIVO || !montado || RUTAS_OCULTAS.some((r) => pathname?.startsWith(r))) return null;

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
      // `booking-open`: con el agendador u otra ventana abierta quedaba encima del formulario.
      style={{ position: "fixed", bottom: "84px", right: "12px", zIndex: 9999 }}
      className={`${esperaEnCelular ? "hidden md:flex" : "flex"} [body.booking-open_&]:hidden items-center gap-2 rounded-full bg-primary p-3 text-sm font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 md:px-4`}
    >
      <MessageCircleHeart className="h-5 w-5 shrink-0" />
      <span className="hidden md:inline">Asistente de farmacia</span>
    </button>
  );

  const botones = (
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
  );

  // Mensajes y caja de texto: iguales en el panel de escritorio y en el Drawer del celular.
  const conversacion = (
    <>
      <div ref={listaRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 text-sm">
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
              {m.productos && pidioKit(mensajes.slice(0, i)) && <AgregarKit productos={m.productos} />}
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
      </div>

      <form
        // En el iPhone, el espacio de la barra de inicio (safe area) para que la caja no quede pegada al borde.
        className="flex items-end gap-2 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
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
          placeholder="Escribe aquí…"
          rows={1}
          // 16 px en el celular: con menos, Safari de iPhone hace zoom a la página al escribir.
          className="max-h-32 min-h-10 resize-none text-base md:text-sm"
          disabled={pensando}
        />
        <Button type="submit" size="icon" disabled={pensando || !texto.trim()} aria-label="Enviar">
          <SendHorizontal className="h-4 w-4" />
        </Button>
      </form>
    </>
  );

  if (!esEscritorio) {
    // Celular: Drawer (vaul) que sube desde abajo. Se cierra deslizando hacia abajo, bloquea el
    // scroll de la página de atrás y se reacomoda cuando aparece el teclado.
    return (
      <>
        {!abierto && createPortal(burbuja, document.body)}
        <Drawer open={abierto} onOpenChange={setAbierto} shouldScaleBackground={false}>
          <DrawerContent className="h-[88dvh] max-h-[88dvh]">
            <div className="flex items-start justify-between gap-2 border-b px-4 pb-3 pt-2">
              <div className="text-left">
                <DrawerTitle className="text-base">Asistente de farmacia</DrawerTitle>
                <DrawerDescription className="text-xs">{AVISO}</DrawerDescription>
              </div>
              {botones}
            </div>
            {conversacion}
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  // Escritorio: panel flotante en la esquina, sin tapar la página.
  return createPortal(
    abierto ? (
      <div
        role="dialog"
        aria-label="Asistente de farmacia"
        style={{ zIndex: 10000 }}
        className="fixed bottom-6 right-3 flex h-[min(620px,calc(100vh-48px))] w-[400px] flex-col rounded-xl border bg-background shadow-2xl"
      >
        <header className="flex items-start justify-between gap-2 border-b px-4 py-3">
          <div>
            <p className="font-semibold">Asistente de farmacia</p>
            <p className="text-xs text-muted-foreground">{AVISO}</p>
          </div>
          {botones}
        </header>
        {conversacion}
      </div>
    ) : (
      burbuja
    ),
    document.body
  );
}
