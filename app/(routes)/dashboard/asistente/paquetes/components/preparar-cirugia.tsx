"use client";

/**
 * «Cuéntame la cirugía» (30-dic-2026, Dr. Parra): dictar, revisar y enviar. El dictado llena la hoja
 * al instante (reglas fijas) y el servicio de dictado del backend la completa; si falla, lo dicho se
 * queda y se puede enviar igual. Lo que no dijo sale como «Falta»: nada se supone.
 *
 * El paquete ayuda a completar, no es requisito. Un hospital sin precio autorizado también se elige:
 * «Lymbika lo cotiza». «Enviar a Lymbika» siempre responde: si falta algo del paciente, lo señala y
 * lo lleva ahí. Aquí no se ponen precios, no se emite cotización ni se autoriza la cirugía.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronDown, LoaderCircle, Mic, Plus, Send, Sparkles, Square, UserRound } from "lucide-react";
import { useDictado } from "../../components/use-dictado";
import { enviarCirugia, guardarComoPaquete } from "../acciones";
import { dictarCirugia } from "../../consulta/acciones";
import { CLAVE_PREPARAR, leerPreparacion } from "../preparar";
import { COMUNES, HOJA_VACIA, MAX_OPCIONES, PROPONER, hospitalDe, juntar, leerHoja, leerPaciente, pacienteNombrado, type Hoja, type HojaLeida, type HospitalLista } from "../leer-hoja";
import type { Ficha, Opcion, RespuestaSolicitud, UltimaSolicitud } from "../tipos";
import type { SituacionCaso } from "../../medico/resuelve-lymbika";
import { CLAVE_CLINICO } from "../../medico/avisos-tipos";
import { PREFIJO_CIRUGIA } from "@/lib/datos-locales";

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const diaLargo = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const tarjeta = "rounded-2xl border border-slate-200 bg-white p-4";
const boton = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition disabled:opacity-60";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const secundario = `${boton} border border-slate-200 bg-white text-[#102443] hover:bg-slate-50`;
const campo = "h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-[#102443] outline-none focus:border-[#2459E8]";
const chip = (on: boolean) => `min-h-11 rounded-full border px-4 text-sm ${on ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-200 bg-white text-[#102443]"}`;
const nombreFicha = (f: Ficha) => f.publicado?.paquete ?? f.nombre ?? f.cirugia?.nombre ?? "Paquete";
const BORRADOR = `${PREFIJO_CIRUGIA}borrador`;
/** Mismo contenido, misma clave: repetir un envío que se quedó a medias no crea otra solicitud. */
const huella = (t: string) => [...t].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);

type Nuevo = { nombre: string; telefono: string; consentimiento: boolean };
type Enviada = Extract<RespuestaSolicitud, { duda?: undefined }>;
type Senal = "texto" | "paciente" | "nombre" | "telefono" | "consentimiento";

export default function PrepararCirugia({ fichas, casos, casoInicial, hospitales, opciones, ultima, hoy }: { fichas: Ficha[]; casos: SituacionCaso[]; casoInicial: string | null; hospitales: HospitalLista[]; opciones: Opcion[]; ultima: UltimaSolicitud | null; hoy: string }) {
  const [texto, setTexto] = useState("");
  const [modelo, setModelo] = useState<HojaLeida | null>(null);
  /** Lo que él corrigió a mano manda sobre lo leído. */
  const [manual, setManual] = useState<Partial<Hoja>>({});
  const [leyendo, setLeyendo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // Paciente
  const [elegido, setElegido] = useState<string | null>(casoInicial);
  const [nuevo, setNuevo] = useState<Partial<Nuevo>>({});
  const [cambiando, setCambiando] = useState(false);
  const [duda, setDuda] = useState<{ caso: string; folio: string | null; paciente: string } | null>(null);

  const [senal, setSenal] = useState<Senal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviada, setEnviada] = useState<Enviada | null>(null);
  const [ocupado, empezar] = useTransition();
  const sesion = useRef("");
  const arriba = useRef<HTMLDivElement | null>(null);

  // ── Dictado ──
  const turno = useRef(0);
  const leido = useRef("");
  const acomodar = useCallback(
    async (t: string) => {
      const limpio = t.trim();
      if (limpio.length < 3 || limpio === leido.current) return;
      leido.current = limpio;
      const mio = ++turno.current;
      setLeyendo(true);
      setAviso(null);
      const p = leerPaciente(limpio).nombre;
      const conocidos = casos.filter((c) => pacienteNombrado(limpio, [c])).map((c) => c.paciente);
      const r = await dictarCirugia(limpio, [p, ...conocidos].filter(Boolean)).catch(() => ({ ok: false as const, error: "" }));
      if (mio !== turno.current) return;
      setLeyendo(false);
      if (r.ok) setModelo(r.data.hoja);
      else {
        leido.current = "";
        setAviso("No pude acomodar todo. Tu texto quedó completo: revisa la hoja o envíala así.");
      }
    },
    [casos],
  );
  const actual = useRef("");
  actual.current = texto;
  const voz = useDictado((t) => setTexto((x) => [x, t].filter(Boolean).join(" ")));
  const escuchaba = useRef(false);
  useEffect(() => {
    if (escuchaba.current && !voz.escuchando) void acomodar(actual.current);
    escuchaba.current = voz.escuchando;
  }, [voz.escuchando, acomodar]);

  // Lo que dictó en Inicio, o lo que dejó a medias en esta pestaña.
  useEffect(() => {
    sesion.current = Math.random().toString(36).slice(2, 10);
    try {
      const deInicio = sessionStorage.getItem(CLAVE_PREPARAR);
      sessionStorage.removeItem(CLAVE_PREPARAR);
      if (deInicio) {
        setTexto(deInicio);
        void acomodar(deInicio);
        return;
      }
      const b = JSON.parse(sessionStorage.getItem(BORRADOR) ?? "null");
      if (b?.texto || b?.manual) {
        sesion.current = b.sesion || sesion.current;
        setTexto(b.texto ?? "");
        // Un borrador de antes del comparativo trae un solo hospital.
        const viejo = b.manual?.hospital;
        setManual({ ...(b.manual ?? {}), ...(viejo && !Array.isArray(viejo.opciones) ? { hospital: viejo.modo === "proponer" ? PROPONER : hospitalDe(viejo.nombre ? [{ documentId: viejo.documentId ?? null, nombre: viejo.nombre }] : []) } : {}) });
        setNuevo(b.nuevo ?? {});
        setModelo(b.modelo ?? null);
        if (!casoInicial) setElegido(b.elegido ?? null);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir
  }, []);
  useEffect(() => {
    if (enviada || (!texto && !Object.keys(manual).length)) return;
    try {
      sessionStorage.setItem(BORRADOR, JSON.stringify({ sesion: sesion.current, texto, manual, nuevo, modelo, elegido }));
    } catch {}
  }, [texto, manual, nuevo, modelo, elegido, enviada]);

  // ── Hoja ──
  const visto = voz.escuchando && voz.provisional ? `${texto} ${voz.provisional}` : texto;
  const rapida = useMemo(() => leerHoja(visto, hoy, hospitales), [visto, hoy, hospitales]);
  const hoja: Hoja = useMemo(() => ({ ...juntar(rapida, texto.trim() ? modelo : null, hospitales), ...manual }), [rapida, modelo, manual, texto, hospitales]);
  const poner = <K extends keyof Hoja>(k: K, v: Hoja[K]) => setManual((m) => ({ ...m, [k]: v }));

  // ── Paquete: ayuda, no requisito ──
  const [fichaId, setFichaId] = useState<string | null>(null);
  const lectura = useMemo(() => leerPreparacion([texto, hoja.cirugia].filter(Boolean).join(" "), fichas), [texto, hoja.cirugia, fichas]);
  const ficha = fichas.find((f) => f.documentId === fichaId) ?? null;
  const sugeridas = ficha ? [ficha] : lectura.ficha ? [lectura.ficha] : lectura.empates.length ? lectura.empates : fichas;
  function completarCon(f: Ficha) {
    if (fichaId === f.documentId) return setFichaId(null);
    setFichaId(f.documentId);
    // Solo lo que él no dijo; nada de lo suyo se pisa.
    setManual((m) => ({
      ...m,
      ...(hoja.cirugia ? {} : { cirugia: f.cirugia?.nombre ?? null }),
      ...(hoja.equipo.length ? {} : { equipo: f.equipoInsumos }),
      ...(hoja.equipoQuirurgico.length ? {} : { equipoQuirurgico: f.equipoQuirurgico.filter((e) => e.participa !== false).map((e) => e.rol) }),
      ...(hoja.estudios.length ? {} : { estudios: f.requisitos.filter((r) => "siempre" in r.regla).map((r) => r.nombre) }),
    }));
  }
  const renglon = (nombre: string | null) => ficha?.renglones?.find((r) => r.nombre === nombre && r.serviceRate && r.total != null) ?? null;
  const precio = hoja.hospital.opciones.map((o) => renglon(o.nombre)).find(Boolean) ?? null;
  /** Lo de su última cirugía, solo en lo que aún está vacío. */
  const repetir = (u: UltimaSolicitud) =>
    setManual((m) => ({
      ...m,
      ...(["equipo", "implantes", "equipoQuirurgico", "estudios"] as const).reduce((o, k) => (hoja[k].length || !u[k].length ? o : { ...o, [k]: u[k] }), {} as Partial<Hoja>),
      ...(hoja.hospital.modo === "falta" && u.hospital.modo !== "falta" ? { hospital: u.hospital } : {}),
    }));
  const resumenUltima = ultima ? [...ultima.equipo, ...ultima.implantes, ...ultima.equipoQuirurgico, ...ultima.estudios] : [];
  const repetible = Boolean(ultima && (["equipo", "implantes", "equipoQuirurgico", "estudios"] as const).some((k) => ultima[k].length && !hoja[k].length));
  const entendido = [hoja.cirugia, hoja.nivel, hoja.lado, hoja.fecha ? diaLargo(hoja.fecha) : null, hoja.horasQuirofano ? `${hoja.horasQuirofano} h de quirófano` : null, hoja.diasHospital ? `${hoja.diasHospital} días de hospital` : null, ...hoja.equipo, ...hoja.implantes, ...hoja.equipoQuirurgico, ...hoja.estudios].filter(Boolean) as string[];

  // ── Paciente ──
  const dicho = useMemo(() => leerPaciente(texto), [texto]);
  const nombrado = useMemo(() => pacienteNombrado(texto, casos), [texto, casos]);
  const caso = elegido === "nuevo" ? null : (elegido ?? nombrado?.caso ?? null);
  const esNuevo = !caso && (elegido === "nuevo" || Boolean(dicho.nombre) || casos.length === 0);
  const datosNuevo: Nuevo = { nombre: nuevo.nombre ?? dicho.nombre, telefono: nuevo.telefono ?? dicho.telefono, consentimiento: nuevo.consentimiento ?? false };
  const delCaso = casos.find((c) => c.caso === caso) ?? null;
  const digitos = datosNuevo.telefono.replace(/\D/g, "");
  const nuevoCompleto = datosNuevo.nombre.trim().length > 2 && digitos.length >= 10 && datosNuevo.consentimiento;
  const nombrePaciente = caso ? (delCaso?.paciente ?? "Paciente de esta consulta") : esNuevo && datosNuevo.nombre.trim() ? datosNuevo.nombre.trim() : null;
  const editarPaciente = cambiando || (!caso && !nuevoCompleto);

  const elegir = (id: string) => {
    if (!id) return;
    setElegido(id);
    setCambiando(false);
    setDuda(null);
    setSenal(null);
    setError(null);
  };
  /** Dos pacientes con el mismo nombre se distinguen por su folio. */
  const rotulo = (c: SituacionCaso) => (c.folio && casos.filter((x) => x.paciente === c.paciente).length > 1 ? `${c.paciente} · ${c.folio}` : c.paciente);

  const senalar = (s: Senal, mensaje: string) => {
    setSenal(s);
    setError(mensaje);
    if (s !== "texto") setCambiando(true);
    requestAnimationFrame(() => {
      const el = document.getElementById(s === "paciente" ? "paciente" : `campo-${s}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
    });
  };

  function enviar(op: { caso?: string; otroPaciente?: boolean } = {}) {
    setError(null);
    setSenal(null);
    setDuda(null);
    if (voz.escuchando) voz.alternar();
    const dictado = visto.trim();
    if (!dictado && JSON.stringify(hoja) === JSON.stringify(HOJA_VACIA)) return senalar("texto", "Cuéntame la cirugía: escríbela o díctala.");
    const conCaso = op.caso ?? caso;
    if (!conCaso) {
      if (!esNuevo) return senalar("paciente", "¿Para qué paciente es?");
      if (datosNuevo.nombre.trim().length < 3) return senalar("nombre", "Falta el nombre del paciente.");
      if (digitos.length < 10) return senalar("telefono", "Falta su WhatsApp (10 dígitos).");
      if (!datosNuevo.consentimiento) return senalar("consentimiento", "Confirma que el paciente acepta que Lymbika lo contacte.");
    }
    const contenido = {
      texto: dictado,
      // Sin elegir hospital, Lymbika propone varios (así lo dice la pantalla).
      hoja: hoja.hospital.modo === "falta" ? { ...hoja, hospital: PROPONER } : hoja,
      paquete: precio?.serviceRate ?? null,
      paciente: conCaso ? { caso: conCaso } : { nombre: datosNuevo.nombre.trim(), telefono: digitos, consentimiento: true, ...(op.otroPaciente ? { otroPaciente: true } : {}) },
    };
    empezar(async () => {
      const r = await enviarCirugia({ opKey: `cx-${sesion.current}-${huella(JSON.stringify(contenido))}`, ...contenido }).catch(() => null);
      if (!r) return setError("No salió: revisa tu conexión. Todo sigue aquí; vuelve a tocar «Enviar a Lymbika».");
      if (!r.ok) return setError(`${r.error} Todo sigue aquí.`);
      if (r.data.duda) {
        setDuda(r.data.duda);
        setCambiando(true);
        requestAnimationFrame(() => document.getElementById("paciente")?.scrollIntoView({ block: "center", behavior: "smooth" }));
        return;
      }
      try {
        sessionStorage.removeItem(BORRADOR);
        // Lado, nivel y alergias se acomodan para que él los confirme en la pantalla del caso.
        if (dictado) sessionStorage.setItem(CLAVE_CLINICO + r.data.caso, dictado);
      } catch {}
      setEnviada(r.data as Enviada);
      arriba.current?.scrollIntoView({ block: "start" });
    });
  }

  if (enviada)
    return (
      <div ref={arriba} className="mx-auto max-w-xl scroll-mt-20 space-y-4 pb-28">
        <section className={`${tarjeta} space-y-3`} role="status">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[#E6F8F6] text-[#0b5f5a]"><Check className="h-6 w-6" /></span>
          <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight text-[#102443]">Enviado a Lymbika</h1>
          <p className="text-[17px] leading-snug text-[#102443]">
            {enviada.responsable ? <>La tiene <b>{enviada.responsable}</b></> : <>Dirección asigna quién la lleva</>}
            {enviada.vence && <>, para el <b>{diaLargo(enviada.vence)}</b></>}.
          </p>
          <p className="text-sm text-slate-600">
            {enviada.paciente}{enviada.folio ? ` · ${enviada.folio}` : ""}{enviada.actualizado ? " · se actualizó su caso, no se duplicó" : ""}
          </p>
          <ol className="space-y-2 rounded-xl bg-[#F3F6FD] p-3 text-[15px] text-[#102443]">
            <li><b>1.</b> {enviada.avisado?.responsable ? `Ya le llegó un correo a ${enviada.responsable}.` : "Ya está en la lista de pendientes del equipo."}</li>
            <li><b>2.</b> Lymbika arma {hoja.hospital.opciones.length === 1 ? "la cotización" : "las opciones de hospital"} y completa lo que no pusiste.</li>
            <li><b>3.</b> {enviada.avisado?.medico ? "Te avisamos por correo cuando esté lista" : "La verás en el caso cuando esté lista"}, para mandársela a tu paciente.</li>
          </ol>
          <div className="grid gap-2 pt-1 sm:grid-cols-2">
            <Link href={`/dashboard/asistente/cirugia/${enviada.caso}`} className={primario}>Ver el caso</Link>
            <button type="button" className={secundario} onClick={() => window.location.assign("/dashboard/asistente/paquetes/preparar")}>Otra cirugía</button>
          </div>
        </section>
        <GuardarPaquete hoja={hoja} opciones={opciones} fichaCirugia={ficha?.cirugia?.slug ?? null} paciente={enviada.paciente} />
      </div>
    );

  return (
    <div ref={arriba} className="mx-auto max-w-xl space-y-4 pb-44 sm:pb-10">
      <h1 className="px-1 text-[1.6rem] font-semibold leading-tight tracking-tight text-[#102443]">Preparar cirugía</h1>

      {/* Paciente: arriba y siempre a la vista. */}
      <div className="sticky top-14 z-30 -mx-3 border-y border-slate-200/70 bg-white/95 px-4 backdrop-blur sm:top-16 sm:mx-0 sm:rounded-2xl sm:border">
        <button type="button" onClick={() => { setCambiando((v) => !v); document.getElementById("paciente")?.scrollIntoView({ block: "center", behavior: "smooth" }); }} className="flex min-h-14 w-full items-center gap-3 text-left" aria-expanded={editarPaciente} aria-controls="paciente">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${nombrePaciente ? "bg-[#E9F0FF] text-[#2459E8]" : "bg-amber-50 text-amber-700"}`}><UserRound className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-[#102443]">{nombrePaciente ?? "¿Para qué paciente?"}</span>
            <span className={`block truncate text-xs ${caso || nuevoCompleto ? "text-slate-500" : "font-semibold text-amber-700"}`}>
              {caso ? (delCaso?.folio ?? "Paciente tuyo") : nuevoCompleto ? "Paciente nuevo" : esNuevo ? `Falta ${[datosNuevo.nombre.trim().length < 3 && "nombre", digitos.length < 10 && "WhatsApp", !datosNuevo.consentimiento && "consentimiento"].filter(Boolean).join(", ")}` : "Elige uno tuyo o captura uno nuevo"}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-[#2459E8]">{editarPaciente ? "" : "Cambiar"}</span>
        </button>
      </div>

      {editarPaciente && (
        <section id="paciente" tabIndex={-1} aria-label="Paciente" className={`${tarjeta} space-y-3 outline-none ${senal && senal !== "texto" ? "ring-2 ring-red-400" : ""}`}>
          {duda && (
            <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="alert">
              <p>Ese WhatsApp ya es de <b>{duda.paciente}</b>{duda.folio ? ` (${duda.folio})` : ""}. ¿Es la misma persona?</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={chip(false)} disabled={ocupado} onClick={() => { setElegido(duda.caso); enviar({ caso: duda.caso }); }}>Sí, es la misma</button>
                <button type="button" className={chip(false)} disabled={ocupado} onClick={() => enviar({ otroPaciente: true })}>No, es otra persona</button>
              </div>
            </div>
          )}
          {/* Compacto: el micrófono debe verse sin bajar la pantalla. */}
          {casos.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                {[...casos].sort((x, y) => Number(y.caso === caso) - Number(x.caso === caso)).slice(0, 2).map((c) => (
                  <button key={c.caso} type="button" aria-pressed={caso === c.caso} className={`${chip(caso === c.caso)} max-w-full truncate`} onClick={() => elegir(c.caso)}>{rotulo(c)}</button>
                ))}
              </div>
              <div className="flex gap-2">
                {casos.length > 2 && (
                  <select aria-label="Otro paciente tuyo" className="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 text-base text-[#102443]" value="" onChange={(e) => elegir(e.target.value)}>
                    <option value="">Otro paciente…</option>
                    {casos.map((c) => <option key={c.caso} value={c.caso}>{c.paciente}{c.folio ? ` · ${c.folio}` : ""}</option>)}
                  </select>
                )}
                <button type="button" aria-pressed={esNuevo} className={`${chip(esNuevo)} shrink-0`} onClick={() => { setElegido("nuevo"); setCambiando(true); }}>Paciente nuevo</button>
              </div>
            </div>
          )}
          {esNuevo && (
            // Mientras escribe, el bloque no se cierra aunque ya esté completo.
            <div className="space-y-2" onFocus={(e) => e.target.id !== "campo-consentimiento" && setCambiando(true)}>
              <input id="campo-nombre" value={datosNuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Nombre del paciente" aria-label="Nombre del paciente" aria-invalid={senal === "nombre"} autoComplete="off" className={`${campo} ${senal === "nombre" ? "border-red-500" : ""}`} />
              <input id="campo-telefono" value={datosNuevo.telefono} onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })} inputMode="tel" placeholder="WhatsApp" aria-label="WhatsApp del paciente" aria-invalid={senal === "telefono"} autoComplete="off" className={`${campo} ${senal === "telefono" ? "border-red-500" : ""}`} />
              <label className={`flex min-h-12 items-center gap-3 rounded-xl px-2 text-sm text-slate-700 ${senal === "consentimiento" ? "bg-red-50" : ""}`}>
                <input id="campo-consentimiento" type="checkbox" checked={datosNuevo.consentimiento} onChange={(e) => { setNuevo({ ...nuevo, consentimiento: e.target.checked }); setSenal(null); setError(null); if (e.target.checked) setCambiando(false); }} className="h-5 w-5 shrink-0" />
                El paciente acepta que Lymbika lo contacte para coordinar su cirugía.
              </label>
            </div>
          )}
        </section>
      )}

      {/* Un solo campo, con el micrófono grande. */}
      <section className={`${tarjeta} space-y-3 ${senal === "texto" ? "ring-2 ring-red-400" : ""}`}>
        <label htmlFor="campo-texto" className="block text-[17px] font-semibold text-[#102443]">Cuéntame la cirugía</label>
        {voz.disponible && (
          <button type="button" onClick={voz.alternar} aria-pressed={voz.escuchando} className={`flex min-h-20 w-full items-center justify-center gap-3 rounded-2xl text-[17px] font-semibold text-white transition ${voz.escuchando ? "bg-red-600" : "bg-[#2459E8] hover:bg-[#1d4ac4]"}`}>
            {voz.escuchando ? <Square className="h-6 w-6" /> : <Mic className="h-8 w-8" />}
            {voz.escuchando ? "Te escucho · toca al terminar" : "Dictar"}
          </button>
        )}
        <textarea
          id="campo-texto"
          rows={4}
          value={visto}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => void acomodar(actual.current)}
          placeholder="Qué cirugía, nivel y lado, hospital, fecha, horas, días, equipo, implantes…"
          className="w-full rounded-xl border border-slate-200 p-3 text-base leading-relaxed text-[#102443] outline-none focus:border-[#2459E8]"
        />
        <p className="min-h-5 text-xs text-slate-500" role="status">
          {voz.error ? <span className="font-semibold text-amber-700">{voz.error}</span> : leyendo ? <span className="inline-flex items-center gap-1.5"><LoaderCircle className="h-3.5 w-3.5 animate-spin" /> Acomodando lo demás… puedes seguir.</span> : aviso ? <span className="font-semibold text-amber-700">{aviso}</span> : null}
        </p>
      </section>

      <section className={`${tarjeta} !py-1`}>
        <Hospitales hoja={hoja} hospitales={hospitales} ficha={ficha} onElegir={(h) => poner("hospital", h)} />
      </section>

      {ultima && repetible && (
        <button type="button" onClick={() => repetir(ultima)} className={`${tarjeta} flex min-h-14 w-full items-center gap-3 text-left`}>
          <Sparkles className="h-5 w-5 shrink-0 text-[#00B7AD]" />
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-[#102443]">Usar lo mismo que en mi última cirugía</span>
            <span className="block truncate text-[13px] text-slate-600">{resumenUltima.join(", ")}</span>
          </span>
        </button>
      )}

      {/* Cerrado: no hay que llenarlo. Lo dictado ya cayó aquí y lo que falte lo completa Lymbika. */}
      <details className={`${tarjeta} !py-1`}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-[#102443]">Detalles de la cirugía</span>
            <span className="line-clamp-2 block text-[13px] text-slate-600">{entendido.length ? entendido.join(" · ") : "Opcional: lo que no pongas, lo completa Lymbika"}</span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
        </summary>
      <div className="divide-y divide-slate-100 border-t border-slate-100" role="group" aria-label="Hoja de la cirugía">
        <Dato nombre="Cirugía" valor={hoja.cirugia} onCambiar={(v) => poner("cirugia", v)} />
        <Dato nombre="Nivel" valor={hoja.nivel} onCambiar={(v) => poner("nivel", v)} />
        <div className="py-3">
          <Titulo t="Lado" />
          <div className="mt-2 flex flex-wrap gap-2">
            {["Izquierdo", "Derecho", "Bilateral", "No aplica"].map((l) => <button key={l} type="button" aria-pressed={hoja.lado === l} className={chip(hoja.lado === l)} onClick={() => poner("lado", hoja.lado === l ? null : l)}>{l}</button>)}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-3">
          <Dato nombre="Fecha" tipo="date" valor={hoja.fecha} onCambiar={(v) => poner("fecha", v)} />
          <Dato nombre="Horas de quirófano" tipo="number" valor={hoja.horasQuirofano?.toString() ?? null} onCambiar={(v) => poner("horasQuirofano", v ? Number(v) : null)} />
          <Dato nombre="Días de hospital" tipo="number" valor={hoja.diasHospital?.toString() ?? null} onCambiar={(v) => poner("diasHospital", v ? Number(v) : null)} />
        </div>
        <Lista nombre="Equipo" comunes={COMUNES.equipo} items={hoja.equipo} onCambiar={(v) => poner("equipo", v)} />
        <Lista nombre="Implantes" comunes={COMUNES.implantes} items={hoja.implantes} onCambiar={(v) => poner("implantes", v)} />
        <Lista nombre="Equipo quirúrgico" comunes={COMUNES.equipoQuirurgico} items={hoja.equipoQuirurgico} onCambiar={(v) => poner("equipoQuirurgico", v)} />
        <Lista nombre="Estudios" comunes={COMUNES.estudios} items={hoja.estudios} onCambiar={(v) => poner("estudios", v)} />
        <label className="block py-3">
          <span className="text-xs font-semibold text-slate-500">Notas</span>
          <textarea rows={2} value={hoja.notas ?? ""} onChange={(e) => poner("notas", e.target.value || null)} placeholder="Opcional" className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-base text-[#102443] outline-none focus:border-[#2459E8]" />
        </label>
      </div>
      </details>

      {fichas.length > 0 && (
        <section className={`${tarjeta} space-y-2`} aria-label="Tu paquete">
          <p className="flex items-center gap-2 text-sm font-semibold text-[#102443]"><Sparkles className="h-4 w-4 text-[#00B7AD]" /> Completar con tu paquete <span className="font-normal text-slate-500">· opcional</span></p>
          <div className="flex flex-wrap gap-2">
            {sugeridas.slice(0, 6).map((f) => <button key={f.documentId} type="button" aria-pressed={fichaId === f.documentId} className={chip(fichaId === f.documentId)} onClick={() => completarCon(f)}>{nombreFicha(f)}</button>)}
          </div>
          <p className="text-xs text-slate-500">Solo llena lo que falta; revísalo antes de enviar.</p>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200/70 bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto max-w-xl space-y-2">
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="alert">{error}</p>}
          <button type="button" className={`${primario} w-full`} disabled={ocupado} onClick={() => enviar()}>
            {ocupado ? <><LoaderCircle className="h-5 w-5 animate-spin" /> Enviando…</> : <><Send className="h-5 w-5" /> Enviar a Lymbika</>}
          </button>
        </div>
      </div>
    </div>
  );
}

const Titulo = ({ t }: { t: string }) => <span className="block text-[13px] font-semibold text-slate-600">{t}</span>;

function Dato({ nombre, valor, tipo = "text", onCambiar }: { nombre: string; valor: string | null; tipo?: "text" | "date" | "number"; onCambiar: (v: string | null) => void }) {
  return (
    <label className="block py-3">
      <Titulo t={nombre} />
      <input type={tipo} {...(tipo === "number" ? { inputMode: "decimal" as const, min: 0, step: "any" } : {})} value={valor ?? ""} onChange={(e) => onCambiar(e.target.value || null)} className={`${campo} mt-1`} />
    </label>
  );
}

/** De un toque: lo común ya está puesto como botón; escribir es solo para lo raro. */
function Lista({ nombre, items, comunes, onCambiar }: { nombre: string; items: string[]; comunes: string[]; onCambiar: (v: string[]) => void }) {
  const [t, setT] = useState("");
  const [otro, setOtro] = useState(false);
  const quitar = (x: string) => onCambiar(items.filter((y) => y !== x));
  const poner = (x: string) => onCambiar(x === "Sin implantes" ? [x] : [...items.filter((y) => y !== "Sin implantes"), x]);
  const agregar = () => {
    const v = t.trim();
    if (v && !items.includes(v)) poner(v);
    setT("");
    setOtro(false);
  };
  return (
    <div className="py-3" role="group" aria-label={nombre}>
      <Titulo t={nombre} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {[...items.filter((x) => !comunes.includes(x)), ...comunes].map((x) => {
          const on = items.includes(x);
          return <button key={x} type="button" aria-pressed={on} className={chip(on)} onClick={() => (on ? quitar(x) : poner(x))}>{x}</button>;
        })}
        {otro ? (
          <input autoFocus value={t} onChange={(e) => setT(e.target.value)} onBlur={agregar} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregar(); } }} placeholder="Escribe y listo" aria-label={`Otro en ${nombre.toLowerCase()}`} className="h-11 min-w-36 flex-1 rounded-full border border-slate-300 px-4 text-base text-[#102443] outline-none focus:border-[#2459E8]" />
        ) : (
          <button type="button" onClick={() => setOtro(true)} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-[#2459E8]"><Plus className="h-4 w-4" /> Otro</button>
        )}
      </div>
    </div>
  );
}

/**
 * Varios a la vez (1-ene-2027): el paciente recibe opciones para comparar. Con precio autorizado se
 * dice; sin él, «Lymbika lo cotiza». Sin elegir ninguno, Lymbika propone.
 */
function Hospitales({ hoja, hospitales, ficha, onElegir }: { hoja: Hoja; hospitales: HospitalLista[]; ficha: Ficha | null; onElegir: (h: Hoja["hospital"]) => void }) {
  const [todos, setTodos] = useState(false);
  const elegidos = hoja.hospital.opciones;
  const filas = ficha?.renglones ?? [];
  const deFicha = filas.map((r) => ({ nombre: r.nombre, documentId: ficha!.hospitales.find((x) => x.nombre === r.nombre)?.hospital ?? hospitales.find((x) => x.nombre === r.nombre)?.documentId ?? null }));
  const lista: Array<{ nombre: string; documentId: string | null }> = [...deFicha, ...hospitales.filter((x) => !deFicha.some((y) => y.nombre === x.nombre))];
  const dichos = elegidos.filter((o) => !lista.some((x) => x.nombre === o.nombre));
  const completa = [...dichos, ...lista];
  // Cerrada: los primeros y los que ya eligió, sin que brinquen de lugar al tocarlos.
  const visibles = todos ? completa : completa.filter((x, i) => i < 4 + dichos.length || elegidos.some((o) => o.nombre === x.nombre));
  const lleno = elegidos.length >= MAX_OPCIONES;
  return (
    <div className="py-3" role="group" aria-label="Hospitales">
      <p className="text-[17px] font-semibold text-[#102443]">¿Qué hospitales le ofrecemos?</p>
      <p className="text-[13px] text-slate-600" role="status">
        {elegidos.length === 0 ? "Elige varios para que compare. Si no eliges, Lymbika le propone opciones." : elegidos.length === 1 ? "1 opción. Agrega otro para que tu paciente compare." : `${elegidos.length} opciones para comparar${lleno ? " (es el máximo)" : ""}`}
      </p>
      <div className="mt-2 space-y-1.5">
        {visibles.map((x) => {
          const on = elegidos.some((o) => o.nombre === x.nombre);
          const r = filas.find((y) => y.nombre === x.nombre && y.serviceRate && y.total != null);
          return (
            <button key={x.nombre} type="button" role="checkbox" aria-checked={on} disabled={!on && lleno} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-[15px] disabled:opacity-50 ${on ? "border-[#2459E8] bg-[#F3F7FF]" : "border-slate-200"}`} onClick={() => onElegir(hospitalDe(on ? elegidos.filter((o) => o.nombre !== x.nombre) : [...elegidos, { documentId: x.documentId, nombre: x.nombre }]))}>
              <span className="flex min-w-0 items-center gap-2.5 text-[#102443]">
                <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-300"}`}>{on && <Check className="h-3.5 w-3.5" />}</span>
                {x.nombre}
              </span>
              <span className="shrink-0 text-[13px] text-slate-600">{r ? <b className="text-[#102443]">{pesos(r.total!)}</b> : "Lymbika lo cotiza"}</span>
            </button>
          );
        })}
        {visibles.length < completa.length && <button type="button" onClick={() => setTodos(true)} className="inline-flex min-h-11 items-center gap-1 px-1 text-sm font-semibold text-[#2459E8]"><ChevronDown className="h-4 w-4" /> Ver los {completa.length} hospitales</button>}
      </div>
    </div>
  );
}

/** Al final y opcional: un borrador de paquete con lo de la cirugía, sin datos del paciente. */
function GuardarPaquete({ hoja, opciones, fichaCirugia, paciente }: { hoja: Hoja; opciones: Opcion[]; fichaCirugia: string | null; paciente: string }) {
  const [abierto, setAbierto] = useState(false);
  const [cirugia, setCirugia] = useState(fichaCirugia ?? (opciones.length === 1 ? opciones[0].cirugia.slug : ""));
  const [nombre, setNombre] = useState([hoja.cirugia, hoja.nivel].filter(Boolean).join(" "));
  const [guardado, setGuardado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  if (!opciones.length) return null;
  if (guardado)
    return (
      <p className={`${tarjeta} text-sm text-[#102443]`} role="status">
        Guardado como borrador, sin datos del paciente. <Link href={`/dashboard/asistente/paquetes/${guardado}`} className="font-semibold text-[#2459E8] underline">Revisarlo y mandarlo a aprobar</Link>
      </p>
    );
  if (!abierto) return <button type="button" className={`${secundario} w-full`} onClick={() => setAbierto(true)}>Guardar como mi paquete</button>;
  return (
    <section className={`${tarjeta} space-y-3`} aria-label="Guardar como mi paquete">
      <p className="text-sm font-semibold text-[#102443]">Guardar como mi paquete <span className="font-normal text-slate-500">· sin datos del paciente</span></p>
      <label className="block text-xs font-semibold text-slate-500">Nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} className={`${campo} mt-1 font-normal`} /></label>
      <label className="block text-xs font-semibold text-slate-500">
        Cirugía de Lymbika
        <select value={cirugia} onChange={(e) => setCirugia(e.target.value)} className={`${campo} mt-1 font-normal`}>
          <option value="">Elige…</option>
          {opciones.map((o) => <option key={o.cirugia.slug} value={o.cirugia.slug}>{o.cirugia.nombre}</option>)}
        </select>
      </label>
      <p className="text-xs text-slate-500">Se guardan hospital, equipo, implantes, equipo quirúrgico, estudios, horas y días. Si tu cirugía no está en la lista, Lymbika aún no tiene su plantilla.</p>
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <button
        type="button"
        className={`${primario} w-full`}
        disabled={ocupado}
        onClick={() => {
          setError(null);
          if (!nombre.trim() || !cirugia) return setError(!nombre.trim() ? "Ponle un nombre." : "Elige la cirugía.");
          empezar(async () => {
            const r = await guardarComoPaquete(cirugia, nombre, hoja, paciente).catch(() => null);
            if (!r?.ok) return setError(r?.error ?? "No se guardó: revisa tu conexión.");
            setGuardado(r.data.documentId);
          });
        }}
      >
        {ocupado ? "Guardando…" : "Guardar"}
      </button>
    </section>
  );
}
