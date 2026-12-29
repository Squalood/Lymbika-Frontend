"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarCheck, Car, Check, ChevronDown, Loader2, Plus, Video } from "lucide-react";
import { abrirPractica, avisarLlegada, cerrarPractica, miPractica } from "../acciones";
import type { DiaDoctor, Practica } from "../tipos";
import type { NuevaConsultaDe } from "./consultorio";
import { rutaNuevaConsulta } from "../../medico/nueva-consulta";

/**
 * Modo práctica (dic-2026, pedido del Dr. Parra): la carátula del consultorio en el celular.
 * Todo de un toque, porque el doctor no va a leer instrucciones: el círculo grande hace lo que
 * toca según el momento (Activemos práctica → Ya llegué → Terminar; Dr. Parra, 21-dic-2026: «que diga activemos práctica más que llegué»). Ir en camino y videollamada son dos
 * botones chicos abajo. Cada paso queda con su hora en Strapi (`practica`); el equipo lo ve en
 * /dashboard/asistente/practicas y, solo si el doctor está en la agenda de una página
 * (`enPagina`), esa página muestra "Atendiendo ahora" o "Llega a las…". Para los especialistas
 * la práctica es el registro de su tiempo (Dr. Parra, 21-dic-2026). La farmacia no se pregunta: es la del doctor (`lugar`).
 *
 * Sin presión (Dr. Parra, 21-dic-2026: «actívalo para algo más interesante, no que genere
 * presión»): el círculo ya no late ni corre un cronómetro, y el doctor no ve puntualidad ni
 * retrasos (eso queda en el panel del equipo). Con la práctica abierta, el círculo es
 * «Nueva consulta» y abajo va «Tu día»: sus citas de hoy con «Empezar», que abre la consulta
 * con el paciente ya puesto, y cuántas consultas lleva. Cerrar es un botón chico.
 */

const hora = (iso: string | number | Date) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
const fecha = (iso: string | number | Date) => new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short" });
const duracion = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min` : `${min} min`);
const MINUTOS = [15, 30, 60];


type Respuesta = { ok: true; data: Practica } | { ok: false; error: string };

// La agenda ya no está encima del consultorio: «Empezar» abre la consulta con el paciente puesto.
const pedirConsulta = (de: NuevaConsultaDe = {}) => window.location.assign(rutaNuevaConsulta({ paciente: de }));

export default function ModoPractica({
  inicial,
  nombre,
  foto,
  lugar,
  enPagina = false,
}: {
  inicial: { abierta: Practica | null; registro: Practica[]; dia?: DiaDoctor } | null;
  nombre: string;
  foto: string | null;
  lugar: string;
  /** Sale en la agenda de una página pública: el paciente lo ve «Atendiendo ahora». Si no (especialistas), la práctica solo registra su tiempo. */
  enPagina?: boolean;
}) {
  const [abierta, setAbierta] = useState<Practica | null>(inicial?.abierta ?? null);
  const [dia, setDia] = useState<DiaDoctor>(inicial?.dia ?? { citas: [], consultas: 0 });
  const [registro, setRegistro] = useState<Practica[]>(inicial?.registro ?? []);
  const [ahora, setAhora] = useState(() => Date.now());
  const [camino, setCamino] = useState(false);
  const [verRegistro, setVerRegistro] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, empezar] = useTransition();
  const quieto = useReducedMotion();
  const plazo = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Con la pestaña de vuelta al frente (el celular dormido), se relee por si cambió en otro lado.
  useEffect(() => {
    const alVolver = async () => {
      if (document.visibilityState !== "visible") return;
      const r = await miPractica();
      if (r.ok) {
        setAbierta(r.data.abierta);
        setRegistro(r.data.registro);
        if (r.data.dia) setDia(r.data.dia);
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
  // La siguiente cita de hoy (la que no pasó hace más de 30 min).
  const proxima = dia.citas.find((c) => new Date(c.inicio).getTime() > ahora - 30 * 60_000) ?? null;

  // El círculo: una sola acción por momento. Abierta, abre una consulta nueva.
  function tocar() {
    const aviso = enPagina ? "tus pacientes te ven atendiendo." : "tu práctica queda registrada.";
    if (estado === "apagada") return correr(() => abrirPractica("consultorio", null), `Listo: ${aviso}`);
    if (estado === "en_camino") return correr(avisarLlegada, `Llegaste: ${aviso}`);
    pedirConsulta();
  }

  // Cerrar es un botón chico; pide un segundo toque (4 s) para no cerrar sin querer.
  function cerrar() {
    if (!confirmar) {
      setConfirmar(true);
      if (plazo.current) clearTimeout(plazo.current);
      plazo.current = setTimeout(() => setConfirmar(false), 4000);
      return;
    }
    correr(cerrarPractica, dia.consultas ? `Consultorio cerrado. Hoy atendiste ${dia.consultas} ${dia.consultas === 1 ? "consulta" : "consultas"}.` : "Consultorio cerrado.");
  }

  const circulo =
    estado === "activa"
      ? { fondo: "radial-gradient(circle at 35% 30%,#3fe0c4,#0f9d8a 60%,#0b6f86)", aro: "#3fe0c4", arriba: video ? "EN VIDEOLLAMADA" : "PRÁCTICA ACTIVA", centro: "Nueva consulta", abajo: proxima ? `sigue ${proxima.paciente?.split(" ")[0] ?? "tu cita"} · ${hora(proxima.inicio)}` : "un toque y empiezas" }
      : estado === "en_camino"
        ? { fondo: "radial-gradient(circle at 35% 30%,#ffb27f,#fd7a2e 60%,#e05a10)", aro: "#fd7a2e", arriba: "EN CAMINO", centro: "Ya llegué", abajo: "tócalo al llegar" }
        : { fondo: "radial-gradient(circle at 35% 30%,#ff8a4c,#fd5704 60%,#d94500)", aro: "#fd5704", arriba: "BUEN DÍA", centro: "Activemos práctica", abajo: "un toque y listo" };

  const fondo =
    estado === "activa" ? "from-[#102443] via-[#0a3784] to-[#0b6f86]" : estado === "en_camino" ? "from-[#102443] via-[#3a2a6a] to-[#b4460f]" : "from-[#102443] via-[#0a2f7a] to-[#0d3d9e]";
  const publico = !enPagina ? null : estado === "activa" ? (video ? "En videollamada" : "Atendiendo ahora") : estado === "en_camino" && abierta?.llegadaEstimada ? `Llega a las ${hora(abierta.llegadaEstimada)}` : null;
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  const hoy = useMemo(() => registro.filter((p) => new Date(p.abiertaEn).toDateString() === new Date(ahora).toDateString()), [registro, ahora]);
  const minutosHoy = hoy.reduce((t, p) => (p.documentId === abierta?.documentId ? t : t + p.minutos), 0) + (abierta && estado === "activa" ? Math.round((ahora - new Date(abierta.llegoEn ?? abierta.abiertaEn).getTime()) / 60_000) : 0);

  return (
    <section id="modo-practica" className="scroll-mt-4 space-y-2">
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
            whileTap={quieto ? undefined : { scale: 0.94 }}
            className="flex h-40 w-40 flex-col items-center justify-center gap-1 rounded-full text-white disabled:opacity-80"
            style={{ background: circulo.fondo, boxShadow: `0 0 0 10px ${circulo.aro}33, 0 0 0 22px ${circulo.aro}18, 0 18px 40px #00000055` }}
          >
            <span className="px-4 text-center text-[11px] font-extrabold tracking-[0.12em] opacity-90">{circulo.arriba}</span>
            <span className={`px-5 text-center font-extrabold leading-[1.05] tracking-tight tabular-nums ${circulo.centro.length > 9 ? "text-2xl" : "text-[2.6rem]"}`}>{ocupado ? <Loader2 className="h-9 w-9 animate-spin" /> : estado === "activa" ? <><Plus className="mx-auto mb-1 h-7 w-7" />{circulo.centro}</> : circulo.centro}</span>
            <span className="text-xs font-bold opacity-85">{circulo.abajo}</span>
          </motion.button>

          {publico && (
            <p className="mt-2 text-xs text-white/80">
              Tus pacientes ven <b className={`ml-1 rounded-full px-2 py-0.5 ${estado === "activa" ? "bg-[#e3f5f2] text-[#0b6f62]" : "bg-[#fff0e8] text-[#b23f00]"}`}>{publico}</b>
            </p>
          )}

          {estado === "activa" && (
            <button type="button" disabled={ocupado} onClick={cerrar} className={`mt-1 rounded-full px-4 py-2 text-xs font-bold ${confirmar ? "bg-white text-[#102443]" : "text-white/70 underline-offset-4 hover:underline"}`}>
              {confirmar ? "Toca otra vez para cerrar" : `Cerrar consultorio · abierto desde ${hora(abierta!.llegoEn ?? abierta!.abiertaEn)}`}
            </button>
          )}

          {estado === "apagada" && (
            <div className="mt-3 w-full">
              {camino ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="text-sm font-bold text-white/80">Llego en</span>
                  {MINUTOS.map((m) => (
                    <button key={m} type="button" disabled={ocupado} onClick={() => correr(() => abrirPractica("consultorio", m), "Tus pacientes ya saben a qué hora llegas.")} className="h-12 min-w-[4.25rem] rounded-full bg-white px-3 font-extrabold text-[#102443]">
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

      {(dia.citas.length > 0 || estado !== "apagada") && (
        <div className="rounded-2xl bg-background p-4 shadow-sm">
          <div className="flex items-baseline justify-between gap-2">
            <p className="flex items-center gap-1.5 font-bold text-[#102443]">
              <CalendarCheck className="h-4 w-4 text-[#0f9d8a]" /> Tu día
            </p>
            <p className="text-xs text-muted-foreground">{dia.consultas ? `Llevas ${dia.consultas} ${dia.consultas === 1 ? "consulta" : "consultas"}` : "Aún sin consultas"}</p>
          </div>
          {dia.citas.length ? (
            <ul className="mt-2 divide-y">
              {dia.citas.map((c) => {
                const paso = new Date(c.inicio).getTime() < ahora - 30 * 60_000;
                return (
                  <li key={`${c.folio ?? c.caso}-${c.inicio}`} className={`flex items-center justify-between gap-3 py-2 ${paso ? "opacity-60" : ""}`}>
                    <span className="min-w-0">
                      <b className="mr-2 tabular-nums text-[#102443]">{hora(c.inicio)}</b>
                      <span className="font-medium">{c.paciente ?? c.folio ?? "Paciente"}</span>
                      {c.confirmada && <Check className="ml-1 inline h-4 w-4 text-[#0f9d8a]" aria-label="Confirmó" />}
                    </span>
                    <button type="button" onClick={() => pedirConsulta({ nombre: c.paciente, telefono: c.telefono, caso: c.caso })} className="h-9 shrink-0 rounded-full bg-[#102443] px-4 text-xs font-bold text-white">
                      Empezar
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              {enPagina
                ? "Sin citas apartadas hoy. En la página te ven «Atendiendo ahora» y pueden apartar contigo."
                : "Sin citas apartadas hoy. Tu tiempo de práctica queda registrado."}
            </p>
          )}
        </div>
      )}

      <button type="button" onClick={() => setVerRegistro((v) => !v)} aria-expanded={verRegistro} className="flex w-full items-center justify-between rounded-2xl bg-background px-4 py-3 text-sm shadow-sm">
        <span>
          Hoy <b className="tabular-nums text-[#102443]">{duracion(minutosHoy)}</b>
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
                  <b className="mr-2 tabular-nums text-[#102443]">{hora(e.en)}</b>
                  {e.texto}
                </li>
              ))}
            </ol>
          )}
          <ul className="divide-y">
            {registro.filter((p) => p.estado === "cerrada").slice(0, 14).map((p) => (
              <li key={p.documentId} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <b className="inline-block text-[#102443] first-letter:uppercase">{fecha(p.abiertaEn)}</b>
                  <span className="block text-xs text-muted-foreground">
                    {p.modalidad === "videollamada" ? "Videollamada" : "Consultorio"} · {hora(p.llegoEn ?? p.abiertaEn)} a {p.cerradaEn ? hora(p.cerradaEn) : "—"}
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
