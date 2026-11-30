"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Historias del panel "Hoy": círculos con anillo azul mientras tienen algo sin
 * ver (brief, pregunta de seguimiento, traspasos, guía). Al tocarlos se abre un
 * visor tipo historia: avanza solo, se pausa al mantener presionado, se navega
 * tocando a los lados o con las flechas, y no avanza solo si el sistema pide
 * reducir el movimiento.
 *
 * Qué historias ya se vieron se recuerda en localStorage (solo las claves, sin
 * contenido de casos): es una comodidad de quien mira, no un dato del equipo.
 */

export type Diapositiva = {
  titulo?: string;
  cuerpo: ReactNode;
  /** `navega`: el botón lleva a otra parte de la página (no se devuelve el foco al círculo). */
  boton?: { etiqueta: string; onClick: () => void; navega?: boolean };
};

export type Historia = {
  /** Cambia cuando el contenido es nuevo (p. ej. incluye el id del brief). */
  clave: string;
  etiqueta: string;
  icono: LucideIcon;
  cuenta?: number;
  diapositivas: Diapositiva[];
};

const DURACION_MS = 7000;
const PASO_MS = 50;
const VISTAS = "asistente:historias-vistas";

function leerVistas(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(VISTAS) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function guardarVista(clave: string) {
  try {
    const v = [...new Set([...leerVistas(), clave])].slice(-50);
    localStorage.setItem(VISTAS, JSON.stringify(v));
  } catch {
    /* sin almacenamiento: solo dura esta visita */
  }
}

export default function Historias({ historias }: { historias: Historia[] }) {
  const [vistas, setVistas] = useState<Set<string>>(new Set());
  const [abierta, setAbierta] = useState<number | null>(null);
  const [pagina, setPagina] = useState(0);
  const [avance, setAvance] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [quieto, setQuieto] = useState(false);
  /** Un botón de la diapositiva lleva a otra parte: no devolver el foco al círculo. */
  const navegando = useRef(false);

  useEffect(() => {
    setVistas(new Set(leerVistas()));
    setQuieto(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const historia = abierta === null ? null : historias[abierta];
  const total = historia?.diapositivas.length ?? 0;

  function abrir(i: number) {
    const h = historias[i];
    guardarVista(h.clave);
    setVistas((v) => new Set(v).add(h.clave));
    navegando.current = false;
    setPagina(0);
    setAvance(0);
    setPausa(false);
    setAbierta(i);
  }

  const cerrar = useCallback(() => setAbierta(null), []);

  const siguiente = useCallback(() => {
    setAvance(0);
    if (pagina + 1 >= total) setAbierta(null);
    else setPagina(pagina + 1);
  }, [pagina, total]);

  const anterior = useCallback(() => {
    setAvance(0);
    setPagina(Math.max(0, pagina - 1));
  }, [pagina]);

  useEffect(() => {
    if (abierta === null || pausa || quieto) return;
    const t = setInterval(() => setAvance((a) => Math.min(1, a + PASO_MS / DURACION_MS)), PASO_MS);
    return () => clearInterval(t);
  }, [abierta, pausa, quieto, pagina]);

  useEffect(() => {
    if (avance >= 1) siguiente();
  }, [avance, siguiente]);

  if (!historias.length) return null;
  const diapositiva = historia?.diapositivas[pagina];
  const Icono = historia?.icono;

  return (
    <>
      <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" aria-label="Historias">
        {historias.map((h, i) => {
          const nueva = !vistas.has(h.clave);
          const IconoH = h.icono;
          return (
            <li key={h.clave} className="shrink-0">
              <button
                type="button"
                onClick={() => abrir(i)}
                aria-label={`${h.etiqueta}${nueva ? " (sin ver)" : ""}`}
                className="group flex w-[5.25rem] flex-col items-center gap-1.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className={cn(
                    "relative rounded-full p-[3px] transition-transform group-hover:scale-105 group-active:scale-95",
                    nueva ? "bg-gradient-to-tr from-sky-400 via-blue-600 to-indigo-700" : "bg-slate-200"
                  )}
                >
                  <span className="block rounded-full bg-background p-[2px]">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-sky-100 text-primary">
                      <IconoH className="h-6 w-6" aria-hidden />
                    </span>
                  </span>
                  {Boolean(h.cuenta) && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground ring-2 ring-background">
                      {h.cuenta}
                    </span>
                  )}
                </span>
                <span className={cn("line-clamp-2 w-full text-center text-xs leading-tight", nueva ? "font-bold text-slate-900" : "font-medium text-slate-600")}>
                  {h.etiqueta}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <Dialog open={abierta !== null} onOpenChange={(o) => !o && cerrar()}>
        <DialogContent
          className="flex h-[100dvh] max-w-none flex-col gap-0 overflow-hidden border-0 bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950 p-0 text-white sm:h-[min(80vh,42rem)] sm:max-w-md sm:rounded-3xl"
          onCloseAutoFocus={(e) => {
            if (navegando.current) e.preventDefault();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") siguiente();
            if (e.key === "ArrowLeft") anterior();
          }}
        >
          {historia && diapositiva && Icono && (
            <>
              <DialogTitle className="sr-only">{historia.etiqueta}</DialogTitle>
              <DialogDescription className="sr-only">
                {`Parte ${pagina + 1} de ${total}. Usa las flechas o toca a los lados para avanzar.`}
              </DialogDescription>

              <div className="flex gap-1 px-4 pr-12 pt-4" aria-hidden>
                {historia.diapositivas.map((_, i) => (
                  <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                    <span
                      className="block h-full rounded-full bg-white"
                      style={{ width: `${i < pagina ? 100 : i === pagina ? (quieto ? 100 : avance * 100) : 0}%` }}
                    />
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2 px-4 pt-3 text-sm font-semibold">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15" aria-hidden>
                  <Icono className="h-4 w-4" />
                </span>
                {historia.etiqueta}
                <span className="font-normal text-white/75">
                  {pagina + 1}/{total}
                </span>
              </div>

              <div className="relative flex-1">
                {/* Zonas de toque debajo del contenido; el contenido deja pasar el toque salvo en enlaces y botones. */}
                <button
                  type="button"
                  aria-label="Anterior"
                  tabIndex={-1}
                  className="absolute inset-y-0 left-0 w-1/3 cursor-w-resize"
                  onClick={anterior}
                  onPointerDown={() => setPausa(true)}
                  onPointerUp={() => setPausa(false)}
                  onPointerLeave={() => setPausa(false)}
                />
                <button
                  type="button"
                  aria-label="Siguiente"
                  tabIndex={-1}
                  className="absolute inset-y-0 right-0 w-2/3 cursor-e-resize"
                  onClick={siguiente}
                  onPointerDown={() => setPausa(true)}
                  onPointerUp={() => setPausa(false)}
                  onPointerLeave={() => setPausa(false)}
                />

                <div
                  key={`${abierta}-${pagina}`}
                  aria-live="polite"
                  className="pointer-events-none relative flex h-full flex-col justify-center gap-4 px-6 pb-20 duration-300 animate-in fade-in slide-in-from-right-2 [&_a]:pointer-events-auto [&_a]:text-white [&_a]:underline [&_button]:pointer-events-auto"
                >
                  {diapositiva.titulo && <h3 className="text-2xl font-extrabold leading-tight tracking-tight">{diapositiva.titulo}</h3>}
                  <div className="text-lg leading-relaxed text-white/90">{diapositiva.cuerpo}</div>
                  {diapositiva.boton && (
                    <Button
                      type="button"
                      size="lg"
                      className="h-12 self-start rounded-full bg-white px-6 text-base font-bold text-blue-800 hover:bg-blue-50"
                      onClick={() => {
                        navegando.current = Boolean(diapositiva.boton?.navega);
                        diapositiva.boton?.onClick();
                        siguiente();
                      }}
                    >
                      {diapositiva.boton.etiqueta}
                    </Button>
                  )}
                </div>

                <div className="absolute inset-x-0 bottom-4 flex justify-between px-4">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={anterior}
                    disabled={pagina === 0}
                    aria-label="Anterior"
                    className="h-10 w-10 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={siguiente}
                    aria-label={pagina + 1 >= total ? "Terminar" : "Siguiente"}
                    className="h-10 w-10 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden />
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
