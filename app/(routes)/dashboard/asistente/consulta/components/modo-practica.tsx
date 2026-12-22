"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";
import { Car, ChevronDown, Loader2, Video } from "lucide-react";
import { abrirPractica, avisarLlegada, cerrarPractica, miPractica } from "../acciones";
import type { Practica } from "../tipos";

/**
 * Modo práctica (dic-2026, pedido del Dr. Parra): la carátula del consultorio en el celular.
 * Todo de un toque, porque el doctor no va a leer instrucciones: el círculo grande hace lo que
 * toca según el momento (Activemos práctica → Ya llegué → Terminar; Dr. Parra, 21-dic-2026: «que diga activemos práctica más que llegué»). Ir en camino y videollamada son dos
 * botones chicos abajo. Cada paso queda con su hora en Strapi (`practica`); el equipo lo ve en
 * /dashboard/asistente/practicas y la página de la farmacia muestra "Atendiendo ahora" o
 * "Llega a las…". La farmacia no se pregunta: es la del doctor (`lugar`).
 */

const hora = (iso: string | number | Date) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
const fecha = (iso: string | number | Date) => new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short" });
const duracion = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`);
const MINUTOS = [15, 30, 60];

function cronometro(desde: string, ahora: number) {
  const s = Math.max(0, Math.floor((ahora - new Date(desde).getTime()) / 1000));
  const h = Math.floor(s / 3600);
  const m = String(Math.floor(s / 60) % 60).padStart(2, "0");
  return h ? `${h}:${m}` : `${m}:${String(s % 60).padStart(2, "0")}`;
}

type Respuesta = { ok: true; data: Practica } | { ok: false; error: string };

export default function ModoPractica({ inicial, nombre, foto, lugar }: { inicial: { abierta: Practica | null; registro: Practica[] } | null; nombre: string; foto: string | null; lugar: string }) {
  const [abierta, setAbierta] = useState<Practica | null>(inicial?.abierta ?? null);
  const [registro, setRegistro] = useState<Practica[]>(inicial?.registro ?? []);
  const [ahora, setAhora] = useState(() => Date.now());
  const [camino, setCamino] = useState(false);
  const [verRegistro, setVerRegistro] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, empezar] = useTransition();
  const quieto = useReducedMotion();
  const plazo = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), abierta ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [abierta]);

  // Con la pestaña de vuelta al frente (el celular dormido), se relee por si cambió en otro lado.
  useEffect(() => {
    const alVolver = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await miPractica();
      if (r.ok) {
        setAbierta(r.data.abierta);
        setRegistro(r.data.registro);
      }
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, []);

  function correr(fn: () => Promise<Respuesta>, aviso: string) {
    empezar(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error);
      setAbierta(r.data.estado === "cerrada" ? null : r.data);
      setRegistro((l) => [r.data, ...l.filter((x) => x.documentId !== r.data.documentId)]);
      setCamino(false);
      setConfirmar(false);
      toast.success(aviso);
      if ("vibrate" in navigator) navigator.vibrate?.(30);
    });
  }

  const estado = abierta?.estado ?? "apagada";
  const video = abierta?.modalidad === "videollamada";

  // El círculo: una sola acción por momento. Terminar pide un segundo toque (4 s) para no cerrar sin querer.
  function tocar() {
    if (estado === "apagada") return correr(() => abrirPractica("consultorio", null), "Listo: apareces como atendiendo.");
    if (estado === "en_camino") return correr(avisarLlegada, "Llegaste: ya apareces como atendiendo.");
    if (!confirmar) {
      setConfirmar(true);
      if (plazo.current) clearTimeout(plazo.current);
      plazo.current = setTimeout(() => setConfirmar(false), 4000);
      return;
    }
    correr(cerrarPractica, "Práctica cerrada. ¡Buen trabajo!");
  }

  const circulo =
    estado === "activa"
      ? confirmar
        ? { fondo: "radial-gradient(circle at 35% 30%,#ff8a4c,#fd5704 60%,#d94500)", aro: "#fd5704", arriba: "¿TERMINAR?", centro: "Toca otra vez", abajo: "para cerrar" }
        : { fondo: "radial-gradient(circle at 35% 30%,#3fe0c4,#0f9d8a 60%,#0b6f86)", aro: "#3fe0c4", arriba: video ? "EN VIDEOLLAMADA" : "ATENDIENDO", centro: cronometro(abierta!.llegoEn ?? abierta!.abiertaEn, ahora), abajo: "toca para terminar" }
      : estado === "en_camino"
        ? { fondo: "radial-gradient(circle at 35% 30%,#ffb27f,#fd7a2e 60%,#e05a10)", aro: "#fd7a2e", arriba: abierta?.llegadaEstimada ? `TE ESPERAN ${hora(abierta.llegadaEstimada).toUpperCase()}` : "EN CAMINO", centro: "Ya llegué", abajo: "tócalo al llegar" }
        : { fondo: "radial-gradient(circle at 35% 30%,#ff8a4c,#fd5704 60%,#d94500)", aro: "#fd5704", arriba: "BUEN DÍA", centro: "Activemos práctica", abajo: "un toque y listo" };

  const fondo =
    estado === "activa" ? "from-[#021e59] via-[#0a3784] to-[#0b6f86]" : estado === "en_camino" ? "from-[#021e59] via-[#3a2a6a] to-[#b4460f]" : "from-[#021e59] via-[#0a2f7a] to-[#0d3d9e]";
  const publico = estado === "activa" ? (video ? "En videollamada" : "Atendiendo ahora") : estado === "en_camino" && abierta?.llegadaEstimada ? `Llega a las ${hora(abierta.llegadaEstimada)}` : null;
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  const hoy = useMemo(() => registro.filter((p) => new Date(p.abiertaEn).toDateString() === new Date(ahora).toDateString()), [registro, ahora]);
  const minutosHoy = hoy.reduce((t, p) => (p.documentId === abierta?.documentId ? t : t + p.minutos), 0) + (abierta && estado === "activa" ? Math.round((ahora - new Date(abierta.llegoEn ?? abierta.abiertaEn).getTime()) / 60_000) : 0);
  const conRetraso = registro.filter((p) => p.retraso !== null);
  const puntualidad = conRetraso.length ? Math.round((conRetraso.filter((p) => (p.retraso ?? 0) <= 5).length / conRetraso.length) * 100) : null;

  return (
    <section className="space-y-2">
      <div className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-br ${fondo} px-5 pb-5 pt-4 text-white shadow-xl transition-colors duration-700`}>
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full" style={{ background: `radial-gradient(circle, ${estado === "activa" ? "#3fe0c455" : "#fd570466"} 0%, transparent 68%)` }} />

        <div className="relative flex items-center gap-3">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="h-11 w-11 rounded-full object-cover" style={{ boxShadow: `0 0 0 3px ${estado === "apagada" ? "#ffffff55" : circulo.aro}` }} />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 font-extrabold">{iniciales}</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold leading-tight">{nombre}</p>
            <p className="truncate text-xs text-white/70">{video && estado !== "apagada" ? "Por videollamada" : lugar}</p>
          </div>
          <p className="shrink-0 text-2xl font-extrabold tabular-nums">{hora(ahora)}</p>
        </div>

        <div className="relative mt-5 flex flex-col items-center gap-3">
          <motion.button
            type="button"
            disabled={ocupado}
            onClick={tocar}
            aria-label={`${circulo.centro}, ${circulo.abajo}`}
            animate={quieto || ocupado ? undefined : { scale: estado === "activa" && !confirmar ? [1, 1.02, 1] : [1, 1.06, 1] }}
            transition={{ duration: estado === "activa" ? 1.8 : 2.2, repeat: Infinity, ease: "easeInOut" }}
            whileTap={{ scale: 0.94 }}
            className="flex h-48 w-48 flex-col items-center justify-center gap-1 rounded-full text-white disabled:opacity-80"
            style={{ background: circulo.fondo, boxShadow: `0 0 0 10px ${circulo.aro}33, 0 0 0 22px ${circulo.aro}18, 0 18px 40px #00000055` }}
          >
            <span className="px-4 text-center text-[11px] font-extrabold tracking-[0.12em] opacity-90">{circulo.arriba}</span>
            <span className={`px-5 text-center font-extrabold leading-[1.05] tracking-tight tabular-nums ${circulo.centro.length > 9 ? "text-2xl" : "text-[2.6rem]"}`}>{ocupado ? <Loader2 className="h-9 w-9 animate-spin" /> : circulo.centro}</span>
            <span className="text-xs font-bold opacity-85">{circulo.abajo}</span>
          </motion.button>

          {publico && (
            <p className="mt-2 text-xs text-white/80">
              Tus pacientes ven <b className={`ml-1 rounded-full px-2 py-0.5 ${estado === "activa" ? "bg-[#e3f5f2] text-[#0b6f62]" : "bg-[#fff0e8] text-[#b23f00]"}`}>{publico}</b>
            </p>
          )}

          {estado === "apagada" && (
            <div className="mt-3 w-full">
              {camino ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="text-sm font-bold text-white/80">Llego en</span>
                  {MINUTOS.map((m) => (
                    <button key={m} type="button" disabled={ocupado} onClick={() => correr(() => abrirPractica("consultorio", m), "Tus pacientes ya saben a qué hora llegas.")} className="h-12 min-w-[4.25rem] rounded-full bg-white px-3 font-extrabold text-[#021e59]">
                      {m === 60 ? "1 h" : `${m} min`}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={ocupado} onClick={() => setCamino(true)} className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 font-bold">
                    <Car className="h-5 w-5 text-[#ffb27f]" /> Voy en camino
                  </button>
                  <button type="button" disabled={ocupado} onClick={() => correr(() => abrirPractica("videollamada", null), "Listo: atiendes por videollamada.")} className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 font-bold">
                    <Video className="h-5 w-5 text-[#7fd6ff]" /> Videollamada
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <button type="button" onClick={() => setVerRegistro((v) => !v)} aria-expanded={verRegistro} className="flex w-full items-center justify-between rounded-2xl bg-background px-4 py-3 text-sm shadow-sm">
        <span>
          Hoy <b className="tabular-nums text-[#021e59]">{duracion(minutosHoy)}</b>
          {puntualidad !== null && <span className="text-muted-foreground"> · a tiempo {puntualidad} %</span>}
        </span>
        <span className="flex items-center gap-1 font-bold text-primary">
          Mi registro <ChevronDown className={`h-4 w-4 transition ${verRegistro ? "rotate-180" : ""}`} />
        </span>
      </button>

      {verRegistro && (
        <div className="space-y-2 rounded-2xl bg-background p-4 shadow-sm">
          {abierta && (
            <ol className="border-l-2 border-slate-200 pl-4">
              {abierta.eventos.map((e, i) => (
                <li key={i} className="relative py-1 text-sm">
                  <span className="absolute -left-[1.4rem] top-2.5 h-2.5 w-2.5 rounded-full bg-[#0f9d8a]" />
                  <b className="mr-2 tabular-nums text-[#021e59]">{hora(e.en)}</b>
                  {e.texto}
                </li>
              ))}
            </ol>
          )}
          <ul className="divide-y">
            {registro.filter((p) => p.estado === "cerrada").slice(0, 14).map((p) => (
              <li key={p.documentId} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <b className="inline-block text-[#021e59] first-letter:uppercase">{fecha(p.abiertaEn)}</b>
                  <span className="block text-xs text-muted-foreground">
                    {p.modalidad === "videollamada" ? "Videollamada" : "Consultorio"} · {hora(p.llegoEn ?? p.abiertaEn)} a {p.cerradaEn ? hora(p.cerradaEn) : "—"}
                    {p.retraso !== null && p.retraso > 5 ? ` · ${p.retraso} min tarde` : ""}
                    {p.cierreAutomatico ? " · se cerró sola" : ""}
                  </span>
                </span>
                <b className="shrink-0 tabular-nums">{duracion(p.minutos)}</b>
              </li>
            ))}
            {!registro.some((p) => p.estado === "cerrada") && <li className="py-2 text-sm text-muted-foreground">Aquí verás cada día que abras tu práctica.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
