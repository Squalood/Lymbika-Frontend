"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Building2, Car, ChevronDown, History, Loader2, Video, X } from "lucide-react";
import { abrirPractica, avisarLlegada, cerrarPractica, miPractica } from "../acciones";
import type { Practica } from "../tipos";

/**
 * Modo práctica (dic-2026, pedido del Dr. Parra): la carátula del consultorio en el celular.
 * El doctor abre su práctica como quien se conecta en Uber (ya estoy, por videollamada o voy en
 * camino con hora), avisa que llegó y la cierra. Cada paso queda con su hora en Strapi
 * (`practica`); el equipo lo ve en /dashboard/asistente/practicas y la página de la farmacia
 * muestra "Atendiendo ahora" o "Llega a las…".
 */

const hora = (iso: string | number | Date) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
const fecha = (iso: string | number | Date) => new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short" });
const duracion = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`);
const mismoDia = (a: string | number | Date, b: string | number | Date) => new Date(a).toDateString() === new Date(b).toDateString();
const MINUTOS = [10, 20, 30, 45, 60];

function cronometro(desde: string, ahora: number) {
  const s = Math.max(0, Math.floor((ahora - new Date(desde).getTime()) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function ModoPractica({ inicial, nombre, especialidad, foto, lugar }: { inicial: { abierta: Practica | null; registro: Practica[] } | null; nombre: string; especialidad: string; foto: string | null; lugar: string }) {
  const [abierta, setAbierta] = useState<Practica | null>(inicial?.abierta ?? null);
  const [registro, setRegistro] = useState<Practica[]>(inicial?.registro ?? []);
  const [ahora, setAhora] = useState(() => Date.now());
  const [opciones, setOpciones] = useState(false);
  const [verRegistro, setVerRegistro] = useState(false);
  const [confirmarCierre, setConfirmarCierre] = useState(false);
  const [ocupado, empezar] = useTransition();
  const quieto = useReducedMotion();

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

  function aplicar(p: Practica) {
    setAbierta(p.estado === "cerrada" ? null : p);
    setRegistro((l) => [p, ...l.filter((x) => x.documentId !== p.documentId)]);
  }

  function correr(fn: () => Promise<{ ok: true; data: Practica } | { ok: false; error: string }>, aviso: string) {
    empezar(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error);
      aplicar(r.data);
      setOpciones(false);
      setConfirmarCierre(false);
      toast.success(aviso);
      if ("vibrate" in navigator) navigator.vibrate?.(30);
    });
  }

  const estado = abierta?.estado ?? "apagada";
  const video = abierta?.modalidad === "videollamada";
  const hoy = useMemo(() => registro.filter((p) => mismoDia(p.abiertaEn, ahora)), [registro, ahora]);
  const minutosHoy = hoy.reduce((t, p) => t + (p.documentId === abierta?.documentId && abierta.llegoEn ? Math.round((ahora - new Date(abierta.llegoEn).getTime()) / 60_000) : p.documentId === abierta?.documentId && video ? Math.round((ahora - new Date(abierta.abiertaEn).getTime()) / 60_000) : p.minutos), 0);
  const conRetraso = registro.filter((p) => p.retraso !== null);
  const puntualidad = conRetraso.length ? Math.round((conRetraso.filter((p) => (p.retraso ?? 0) <= 5).length / conRetraso.length) * 100) : null;

  const fondo =
    estado === "activa"
      ? "from-[#021e59] via-[#0a3784] to-[#0b6f86]"
      : estado === "en_camino"
        ? "from-[#021e59] via-[#3a2a6a] to-[#b4460f]"
        : "from-[#021e59] via-[#0a2f7a] to-[#0d3d9e]";
  const boton =
    estado === "activa"
      ? { fondo: "radial-gradient(circle at 35% 30%,#3fe0c4,#0f9d8a 60%,#0b6f86)", aro: "#3fe0c4", arriba: video ? "EN VIDEOLLAMADA" : "ACTIVO", centro: cronometro(abierta!.llegoEn ?? abierta!.abiertaEn, ahora), abajo: "en práctica" }
      : estado === "en_camino"
        ? { fondo: "radial-gradient(circle at 35% 30%,#ffb27f,#fd7a2e 60%,#e05a10)", aro: "#fd7a2e", arriba: "EN CAMINO", centro: abierta?.llegadaEstimada ? hora(abierta.llegadaEstimada) : "—", abajo: "hora de llegada" }
        : { fondo: "radial-gradient(circle at 35% 30%,#ff8a4c,#fd5704 60%,#d94500)", aro: "#fd5704", arriba: "TOCA PARA", centro: "Activar", abajo: "tu práctica" };
  const publico = estado === "activa" ? (video ? "● En videollamada" : "● Atendiendo ahora") : estado === "en_camino" && abierta?.llegadaEstimada ? `Llega a las ${hora(abierta.llegadaEstimada)}` : null;
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  return (
    <section className="space-y-3">
      <div className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-br ${fondo} px-5 pb-6 pt-5 text-white shadow-xl transition-colors duration-700 sm:px-8`}>
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full" style={{ background: `radial-gradient(circle, ${estado === "activa" ? "#3fe0c455" : "#fd570466"} 0%, transparent 68%)` }} />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 -left-24 h-72 w-72 rounded-full" style={{ background: "radial-gradient(circle, #2f6fe455 0%, transparent 70%)" }} />

        <div className="relative flex items-center gap-3">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="h-14 w-14 rounded-full object-cover" style={{ boxShadow: `0 0 0 3px ${estado === "apagada" ? "#ffffff55" : boton.aro}, 0 0 0 7px #ffffff1f` }} />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-lg font-extrabold">{iniciales}</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">{especialidad}</p>
            <h2 className="truncate text-lg font-extrabold leading-tight sm:text-xl">{nombre}</h2>
          </div>
          <button type="button" onClick={() => setVerRegistro((v) => !v)} aria-expanded={verRegistro} className="flex shrink-0 items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20">
            <History className="h-3.5 w-3.5" /> Mi registro
          </button>
        </div>

        <div className="relative mt-5 flex items-end justify-between gap-3">
          <p className="whitespace-nowrap font-extrabold leading-none tracking-tight tabular-nums">
            <span className="text-[3.6rem] sm:text-7xl">{hora(ahora).replace(/\s*[ap]\.\s*m\.$/i, "")}</span>
            <span className="ml-1 text-lg font-bold text-white/70">{/p/i.test(hora(ahora)) ? "p.m." : "a.m."}</span>
          </p>
          <p className="text-right text-sm leading-snug text-white/75">
            <span className="inline-block first-letter:uppercase">{fecha(ahora)}</span>
            <br />
            {video && estado !== "apagada" ? "Por videollamada" : lugar}
          </p>
        </div>

        <div className="relative mt-7 flex flex-col items-center gap-4">
          <motion.button
            type="button"
            disabled={ocupado}
            onClick={() => (estado === "apagada" ? setOpciones(true) : setVerRegistro(true))}
            aria-label={estado === "apagada" ? "Activar mi práctica" : `${boton.arriba} ${boton.centro}. Ver mi registro`}
            animate={quieto ? undefined : estado === "apagada" ? { scale: [1, 1.05, 1] } : { scale: [1, 1.02, 1] }}
            transition={{ duration: estado === "apagada" ? 2.4 : 1.8, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-44 w-44 flex-col items-center justify-center gap-1 rounded-full text-white disabled:opacity-70"
            style={{ background: boton.fondo, boxShadow: `0 0 0 10px ${boton.aro}33, 0 0 0 22px ${boton.aro}18, 0 18px 40px #00000055` }}
          >
            <span className="text-xs font-extrabold tracking-[0.14em] opacity-90">{boton.arriba}</span>
            <span className={`font-extrabold leading-none tracking-tight tabular-nums ${estado === "apagada" ? "text-[2.1rem]" : "text-[2rem]"}`}>{ocupado ? <Loader2 className="h-8 w-8 animate-spin" /> : boton.centro}</span>
            <span className="text-xs font-bold opacity-85">{boton.abajo}</span>
          </motion.button>

          <p className="max-w-xs text-center text-sm text-white/85">
            {estado === "apagada"
              ? "Ábrela al llegar o cuando vayas en camino. Queda en tu registro y tus pacientes saben a qué hora llegas."
              : estado === "en_camino"
                ? "Tus pacientes ya saben a qué hora llegas."
                : "Estás disponible. Toca el círculo para ver tu registro."}
          </p>

          {publico && (
            <p className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs">
              <span className="font-semibold text-white/75">Tus pacientes ven</span>
              <span className={`rounded-full px-2.5 py-1 font-extrabold ${estado === "activa" ? "bg-[#e3f5f2] text-[#0b6f62]" : "bg-[#fff0e8] text-[#b23f00]"}`}>{publico}</span>
            </p>
          )}

          {abierta && (
            <div className="flex flex-wrap justify-center gap-2">
              {estado === "en_camino" && (
                <button type="button" disabled={ocupado} onClick={() => correr(avisarLlegada, "Llegaste: ya apareces como atendiendo.")} className="h-11 rounded-full bg-white px-5 font-extrabold text-[#021e59]">
                  Ya llegué
                </button>
              )}
              {confirmarCierre ? (
                <>
                  <button type="button" disabled={ocupado} onClick={() => correr(cerrarPractica, "Práctica cerrada. ¡Buen trabajo!")} className="h-11 rounded-full bg-white px-5 font-extrabold text-[#b23f00]">
                    Sí, cerrar
                  </button>
                  <button type="button" onClick={() => setConfirmarCierre(false)} className="h-11 rounded-full border border-white/40 px-5 font-bold">
                    Seguir
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirmarCierre(true)} className="h-11 rounded-full border border-white/40 px-5 font-bold hover:bg-white/10">
                  Terminar práctica
                </button>
              )}
            </div>
          )}
        </div>

        <AnimatePresence>
          {opciones && (
            <motion.div
              initial={quieto ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={quieto ? undefined : { opacity: 0, y: 24 }}
              className="relative mt-6 space-y-3 rounded-3xl bg-white p-4 text-[#021e59] shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <p className="text-lg font-extrabold">¿Cómo empiezas hoy?</p>
                <button type="button" onClick={() => setOpciones(false)} aria-label="Cerrar" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <button type="button" disabled={ocupado} onClick={() => correr(() => abrirPractica("consultorio", null), "Práctica abierta: apareces como atendiendo.")} className="flex w-full items-center gap-3 rounded-2xl bg-[#e3f5f2] p-4 text-left text-[#0b5f54]">
                <Building2 className="h-7 w-7 shrink-0" />
                <span>
                  <b className="block">Ya estoy en el consultorio</b>
                  <span className="text-sm">Tus pacientes ven «Atendiendo ahora»</span>
                </span>
              </button>
              <button type="button" disabled={ocupado} onClick={() => correr(() => abrirPractica("videollamada", null), "Práctica abierta por videollamada.")} className="flex w-full items-center gap-3 rounded-2xl bg-[#e6eefc] p-4 text-left text-[#1b4fb5]">
                <Video className="h-7 w-7 shrink-0" />
                <span>
                  <b className="block">Por videollamada</b>
                  <span className="text-sm">Consultas a distancia, desde donde estés</span>
                </span>
              </button>
              <p className="flex items-center gap-2 pt-1 font-extrabold">
                <Car className="h-5 w-5 text-[#fd5704]" /> Voy en camino, llego en…
              </p>
              <div className="flex flex-wrap gap-2">
                {MINUTOS.map((m) => (
                  <button key={m} type="button" disabled={ocupado} onClick={() => correr(() => abrirPractica("consultorio", m), `En camino: tus pacientes ven a qué hora llegas.`)} className="h-11 min-w-[4.5rem] rounded-full border-2 border-slate-200 px-4 font-bold hover:border-[#fd5704]">
                    {m} min
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { v: duracion(minutosHoy), t: "en práctica hoy" },
          { v: String(registro.filter((p) => ahora - new Date(p.abiertaEn).getTime() < 7 * 86_400_000).length), t: "prácticas en 7 días" },
          { v: puntualidad === null ? "—" : `${puntualidad} %`, t: "llegas a la hora" },
        ].map((x) => (
          <div key={x.t} className="rounded-2xl bg-background p-3 text-center shadow-sm">
            <p className="text-lg font-extrabold text-[#021e59] tabular-nums sm:text-2xl">{x.v}</p>
            <p className="text-[11px] font-semibold text-muted-foreground">{x.t}</p>
          </div>
        ))}
      </div>

      {verRegistro && (
        <div className="space-y-3 rounded-3xl bg-background p-4 shadow-sm">
          <button type="button" onClick={() => setVerRegistro(false)} className="flex w-full items-center justify-between text-left">
            <span className="font-extrabold text-[#021e59]">Mi registro</span>
            <ChevronDown className="h-5 w-5 rotate-180 text-muted-foreground" />
          </button>
          <p className="text-sm text-muted-foreground">Cada vez que abres o cierras tu práctica queda aquí, con su hora. El equipo de Lymbika lo ve en su panel.</p>
          {abierta && (
            <ol className="space-y-0 border-l-2 border-slate-200 pl-4">
              {abierta.eventos.map((e, i) => (
                <li key={i} className="relative py-1.5 text-sm">
                  <span className="absolute -left-[1.4rem] top-3 h-2.5 w-2.5 rounded-full bg-[#0f9d8a]" />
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
            {!registro.some((p) => p.estado === "cerrada") && <li className="py-2 text-sm text-muted-foreground">Todavía no hay prácticas cerradas.</li>}
          </ul>
        </div>
      )}
    </section>
  );
}
