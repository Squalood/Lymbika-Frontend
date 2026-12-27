"use client";

/**
 * Asistente quirúrgico del cirujano (Fase 3, 27-dic-2026). Va arriba de «Preparar cirugía» del caso
 * y muestra solo lo del momento del paciente: el siguiente paso, y por documento si está listo, qué
 * falta, quién lo resuelve, qué decide el médico y qué puede pedirle a Lymbika.
 *
 * Reutiliza lo que ya existe: documentos de la consulta del caso (guardar = otra versión, nunca reemplaza), «Que Lymbika
 * lo consiga» (requisitos), «Coordinar con Lymbika» (tareas del equipo), el seguimiento de la
 * consulta y el dictado del navegador. Sin modelo: los borradores se arman con lo ya escrito y lo
 * que solo sabe el médico queda marcado «‹…›»; con huecos no se guarda.
 */

import { useMemo, useState, useTransition } from "react";
import { Check, ChevronDown, CircleDashed, Clock, FileText, Mic, Send, Sparkles, Square } from "lucide-react";
import { useDictado } from "../../components/use-dictado";
import { coordinarConsulta, crearConsultaDelCaso, guardarConsulta, programarSeguimiento } from "../../consulta/acciones";
import type { Consulta } from "../../consulta/tipos";
import type { SituacionCaso } from "../../medico/resuelve-lymbika";
import { conseguir } from "../../paquetes/acciones";
import type { Ficha, VistaCaso } from "../../paquetes/tipos";
import { armarPlan, documentosConVersion, HUECO, MOMENTO, QUIEN, RESUELTO, versionesDe, type Clave, type EstadoDoc, type ItemPlan } from "./plan-quirurgico";

const ESTADO: Record<EstadoDoc, { t: string; c: string }> = {
  guardado: { t: "Guardado", c: "bg-[#E6F8F6] text-[#0b5f5a]" },
  revisado: { t: "Revisado", c: "bg-[#E6F8F6] text-[#0b5f5a]" },
  firmado: { t: "Firmado", c: "bg-[#E6F8F6] text-[#0b5f5a]" },
  emitido: { t: "Emitida", c: "bg-[#E6F8F6] text-[#0b5f5a]" },
  programado: { t: "Programado", c: "bg-[#E6F8F6] text-[#0b5f5a]" },
  formato_listo: { t: "Formato listo", c: "bg-[#E9F0FF] text-[#2459E8]" },
  enviado: { t: "En Lymbika", c: "bg-[#E9F0FF] text-[#2459E8]" },
  borrador: { t: "Borrador", c: "bg-amber-50 text-amber-800" },
  falta_dato: { t: "Falta dato", c: "bg-amber-50 text-amber-800" },
  no_disponible: { t: "Falta formato", c: "bg-slate-100 text-slate-600" },
  no_aplica: { t: "No aplica", c: "bg-slate-100 text-slate-500" },
};
const boton = "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition disabled:opacity-50";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const secundario = `${boton} border border-slate-200 bg-white text-[#102443] hover:bg-slate-50`;

type Props = {
  v: VistaCaso;
  setV: (v: VistaCaso) => void;
  consultaInicial: Consulta | null;
  ficha: Ficha | null;
  situacion: SituacionCaso | null;
  hoy: string;
};

export default function AsistenteQuirurgico({ v, setV, consultaInicial, ficha, situacion, hoy }: Props) {
  const [consulta, setConsulta] = useState(consultaInicial);
  const [enviados, setEnviados] = useState<Clave[]>([]);
  const [abierto, setAbierto] = useState<Clave | null>(null);
  const [todo, setTodo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();

  // Los encargos enviados en esta pantalla cuentan como «En Lymbika» aunque aún no se recargue el caso.
  const plan = useMemo(() => {
    const p = armarPlan({ v, consulta, ficha, situacion, hoy });
    return { ...p, items: p.items.map((i) => (enviados.includes(i.clave) && !RESUELTO.has(i.estado) ? { ...i, estado: "enviado" as const, delegar: null } : i)) };
  }, [v, consulta, ficha, situacion, hoy, enviados]);

  const delMomento = plan.items.filter((i) => i.momento.includes(plan.momento));
  const visibles = todo ? plan.items : delMomento;
  const cuenta = (f: (i: ItemPlan) => boolean) => delMomento.filter(f).length;
  const listos = cuenta((i) => RESUELTO.has(i.estado));
  const tuyos = cuenta((i) => i.quien === "medico" && (i.estado === "borrador" || i.estado === "falta_dato"));
  const lymbika = cuenta((i) => Boolean(i.delegar) || (i.quien === "lymbika" && i.estado === "enviado"));
  const otros = cuenta((i) => i.estado === "no_disponible");

  async function consultaLista(): Promise<Consulta | string> {
    if (consulta) return consulta;
    const r = await crearConsultaDelCaso(v.caso.documentId, v.caso.paciente);
    if (!r.ok) return r.error;
    setConsulta(r.data);
    return r.data;
  }

  function correr(fn: () => Promise<string | null>) {
    setError(null);
    setHecho(null);
    empezar(async () => {
      const e = await fn();
      if (e) setError(e);
    });
  }

  function aprobar(item: ItemPlan, texto: string) {
    correr(async () => {
      const c = await consultaLista();
      if (typeof c === "string") return c;
      const nuevo = documentosConVersion(c.documentos, { ...item.documento!, texto: texto.trim() }, new Date().toISOString());
      if (!nuevo.ok) return nuevo.error;
      const r = await guardarConsulta(c.documentId, { documentos: nuevo.documentos });
      if (!r.ok) return r.error;
      setConsulta(r.data);
      setAbierto(null);
      setHecho(nuevo.version > 1 ? `${item.titulo}: guardada la versión ${nuevo.version}. Las anteriores se conservan.` : `${item.titulo}: guardado en la consulta.`);
      return null;
    });
  }

  function delegar(item: ItemPlan) {
    const d = item.delegar;
    if (!d) return;
    correr(async () => {
      if (d.via === "conseguir") {
        let ultima: VistaCaso | null = null;
        for (const clave of d.claves) {
          const r = await conseguir(v.caso.documentId, clave);
          if (!r.ok) return r.error;
          ultima = r.data;
        }
        if (ultima) setV(ultima);
      } else {
        const c = await consultaLista();
        if (typeof c === "string") return c;
        const r = await coordinarConsulta(c.documentId, {
          opKey: `qx:${v.caso.documentId}:${item.clave}`,
          necesidades: [{ tipo: d.tipo, detalle: d.detalle }],
          nota: `Desde el asistente quirúrgico del caso ${v.caso.folio ?? ""}`.trim(),
        });
        if (!r.ok) return r.error;
      }
      setEnviados((e) => [...e, item.clave]);
      setHecho(`${item.titulo}: Lymbika ya lo tiene. Te avisamos cuando esté.`);
      return null;
    });
  }

  function programar(fecha: string, mensaje: string) {
    correr(async () => {
      const c = await consultaLista();
      if (typeof c === "string") return c;
      const r = await programarSeguimiento(c.documentId, fecha, mensaje);
      if (!r.ok) return r.error;
      setConsulta(r.data);
      setHecho(`Seguimiento del ${fecha} programado.`);
      return null;
    });
  }

  const siguiente = plan.siguiente;

  // La fecha programada pasó y nadie ha capturado que se operó: se pregunta a Lymbika, no se supone.
  function confirmarCirugia() {
    correr(async () => {
      const c = await consultaLista();
      if (typeof c === "string") return c;
      const r = await coordinarConsulta(c.documentId, {
        opKey: `qx:${v.caso.documentId}:confirmar:${plan.porConfirmar}`,
        necesidades: [{ tipo: "cirugia", detalle: `Confirmar si se realizó la cirugía programada el ${plan.porConfirmar}` }],
        nota: `Desde el asistente quirúrgico del caso ${v.caso.folio ?? ""}`.trim(),
      });
      if (!r.ok) return r.error;
      setHecho("Lymbika confirmará si la cirugía se realizó y lo registrará.");
      return null;
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#2459E8]/20 bg-white" aria-labelledby="asistente-qx">
      <div className="space-y-2 bg-gradient-to-br from-[#102443] via-[#173a7a] to-[#2459E8] p-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <h2 id="asistente-qx" className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-[#c8f031]" /> Asistente quirúrgico
          </h2>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">{MOMENTO[plan.momento]}</span>
        </div>
        <p className="text-[15px] font-semibold leading-snug">{siguiente.texto}</p>
        {plan.porConfirmar && (
          <button type="button" disabled={ocupado} className="inline-flex h-10 items-center rounded-xl bg-[#c8f031] px-4 text-sm font-semibold text-[#102443] disabled:opacity-60" onClick={confirmarCirugia}>
            Pedir a Lymbika que lo confirme
          </button>
        )}
        {siguiente.clave && (
          <button type="button" className="inline-flex h-10 items-center rounded-xl bg-[#c8f031] px-4 text-sm font-semibold text-[#102443]" onClick={() => setAbierto(siguiente.clave)}>
            Hacerlo ahora
          </button>
        )}
        <p className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-white/80">
          <span>{listos} hecho{listos === 1 ? "" : "s"}</span>
          {tuyos > 0 && <span>{tuyos} tuyo{tuyos === 1 ? "" : "s"}</span>}
          {lymbika > 0 && <span>{lymbika} para Lymbika</span>}
          {otros > 0 && <span>{otros} esperando formato</span>}
        </p>
      </div>

      <ul className="divide-y divide-slate-100">
        {visibles.map((i) => (
          <Fila
            key={i.clave}
            i={i}
            abierto={abierto === i.clave}
            alternar={() => setAbierto(abierto === i.clave ? null : i.clave)}
            ocupado={ocupado}
            versiones={i.documento ? versionesDe(consulta, i.documento.titulo) : []}
            aprobar={(t) => aprobar(i, t)}
            delegar={() => delegar(i)}
            programar={programar}
            hoy={hoy}
          />
        ))}
      </ul>
      {plan.items.length !== delMomento.length && (
        <button type="button" className="w-full border-t border-slate-100 py-2.5 text-xs font-semibold text-[#2459E8]" onClick={() => setTodo(!todo)}>
          {todo ? "Solo lo de ahora" : `Ver los ${plan.items.length} documentos`}
        </button>
      )}
      {(hecho || error) && (
        <p className={`m-3 rounded-xl p-3 text-sm ${error ? "bg-red-50 text-red-700" : "bg-[#F0FBFA] text-[#0b5f5a]"}`} role={error ? "alert" : "status"}>
          {error ?? hecho}
        </p>
      )}
    </section>
  );
}

function Fila(props: {
  i: ItemPlan;
  abierto: boolean;
  alternar: () => void;
  ocupado: boolean;
  versiones: Array<{ texto: string; creadoEn: string }>;
  aprobar: (texto: string) => void;
  delegar: () => void;
  programar: (fecha: string, mensaje: string) => void;
  hoy: string;
}) {
  const { i, abierto, alternar, ocupado, versiones } = props;
  const ultima = versiones.at(-1)?.texto ?? null;
  const e = ESTADO[i.estado];
  const Icono = RESUELTO.has(i.estado) ? Check : i.estado === "enviado" ? Clock : CircleDashed;
  return (
    <li>
      <button type="button" className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50" aria-expanded={abierto} onClick={alternar}>
        <Icono className={`mt-0.5 h-4 w-4 shrink-0 ${RESUELTO.has(i.estado) ? "text-[#00B7AD]" : i.estado === "enviado" ? "text-[#2459E8]" : "text-slate-400"}`} />
        <span className="min-w-0 flex-1">
          <b className="block text-sm text-[#102443]">{i.titulo}</b>
          <span className="block text-xs text-slate-500">{i.detalle}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${e.c}`}>{e.t}</span>
          <span className="text-[11px] text-slate-400">{QUIEN[i.quien]}</span>
        </span>
        <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div className="space-y-3 px-4 pb-4">
          {i.decision && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">Tu decisión: {i.decision}</p>}
          {i.clave === "seguimiento" ? (
            <Seguimientos plan={i.borrador} ocupado={ocupado} programar={props.programar} hoy={props.hoy} />
          ) : i.clave === "indicaciones_hospital" ? (
            <a href="#indicaciones" className={secundario}>Ir a las indicaciones</a>
          ) : i.documento && (i.borrador || ultima) ? (
            <Editor key={`${versiones.length}`} inicial={ultima ?? i.borrador ?? ""} versiones={versiones.length} ocupado={ocupado} aprobar={props.aprobar} />
          ) : null}
          {versiones.length > 1 && (
            <p className="text-xs text-slate-500">
              Versiones guardadas: {versiones.map((x, n) => `v${n + 1} ${new Date(x.creadoEn).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}`).join(" · ")}. Todas siguen en Documentos de la consulta.
            </p>
          )}
          {i.delegar && (
            <button type="button" className={`${secundario} w-full`} disabled={ocupado} onClick={props.delegar}>
              <Send className="h-4 w-4" /> {i.delegar.via === "conseguir" ? "Que Lymbika lo consiga" : "Pedírselo a Lymbika"}
            </button>
          )}
          {i.estado === "no_disponible" && <p className="text-xs text-slate-500">No se genera un documento definitivo sin el formato o la plantilla autorizada.</p>}
        </div>
      )}
    </li>
  );
}

/**
 * Escribir, dictar, corregir y guardar. Con huecos «‹…›» no se guarda, y hay que marcar «Lo revisé».
 * Corregir algo ya guardado crea otra versión; la anterior se conserva.
 */
function Editor({ inicial, versiones, ocupado, aprobar }: { inicial: string; versiones: number; ocupado: boolean; aprobar: (t: string) => void }) {
  const [texto, setTexto] = useState(inicial);
  const [editando, setEditando] = useState(versiones === 0);
  const [revisado, setRevisado] = useState(false);
  const voz = useDictado((t) => {
    setTexto((x) => `${x.trimEnd()} ${t}`.trim());
    setRevisado(false);
  });
  const hueco = texto.match(HUECO)?.[0] ?? null;
  if (!editando)
    return (
      <div className="space-y-2">
        <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm text-[#102443]">{texto}</p>
        <button type="button" className={secundario} onClick={() => setEditando(true)}>Corregir (nueva versión)</button>
      </div>
    );
  return (
    <div className="space-y-2">
      <textarea
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setRevisado(false);
        }}
        rows={Math.min(14, Math.max(6, texto.split("\n").length + 1))}
        className="w-full rounded-xl border border-slate-200 p-3 text-[15px] leading-relaxed text-[#102443]"
      />
      <p aria-live="polite" className="min-h-4 text-xs text-slate-500">
        {voz.error || voz.provisional || (voz.escuchando ? "Escuchando… lo que digas se agrega al final." : hueco ? `Completa lo marcado ${hueco} o bórralo si no aplica.` : "")}
      </p>
      <label className="flex items-center gap-2 text-sm text-[#102443]">
        <input type="checkbox" className="h-4 w-4 accent-[#2459E8]" checked={revisado} disabled={Boolean(hueco) || voz.escuchando} onChange={(e) => setRevisado(e.target.checked)} />
        Lo revisé
      </label>
      <div className="flex gap-2">
        {voz.disponible && (
          <button
            type="button"
            className={`${secundario} ${voz.escuchando ? "border-red-300 text-red-700" : ""}`}
            onClick={() => {
              if (voz.escuchando || window.confirm("El proveedor del navegador puede procesar el audio fuera de Lymbika. Usa el dictado solo si estás autorizado. ¿Iniciar?")) voz.alternar();
            }}
          >
            {voz.escuchando ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />} {voz.escuchando ? "Detener" : "Dictar"}
          </button>
        )}
        <button type="button" className={`${primario} flex-1`} disabled={ocupado || voz.escuchando || !texto.trim() || Boolean(hueco) || !revisado} onClick={() => aprobar(texto)}>
          <FileText className="h-4 w-4" /> {versiones ? `Guardar versión ${versiones + 1}` : "Guardar en la consulta"}
        </button>
      </div>
    </div>
  );
}

/** Las revisiones del paquete del cirujano; él elige la fecha de cada una. */
function Seguimientos({ plan, ocupado, programar, hoy }: { plan: string | null; ocupado: boolean; programar: (fecha: string, mensaje: string) => void; hoy: string }) {
  const filas = (plan ?? "").split("\n").filter(Boolean);
  const [fechas, setFechas] = useState<Record<number, string>>({});
  const [otra, setOtra] = useState({ fecha: "", mensaje: "" });
  return (
    <div className="space-y-2">
      {filas.map((m, n) => (
        <div key={m} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 text-sm text-[#102443]">{m}</span>
          <input type="date" min={hoy} value={fechas[n] ?? ""} onChange={(e) => setFechas({ ...fechas, [n]: e.target.value })} className="h-10 w-36 rounded-xl border border-slate-200 px-2 text-sm" aria-label={`Fecha: ${m}`} />
          <button type="button" className={secundario} disabled={ocupado || !fechas[n]} onClick={() => programar(fechas[n]!, m)}>Programar</button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <input value={otra.mensaje} onChange={(e) => setOtra({ ...otra, mensaje: e.target.value })} placeholder="Otra revisión" className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
        <input type="date" min={hoy} value={otra.fecha} onChange={(e) => setOtra({ ...otra, fecha: e.target.value })} className="h-10 w-36 rounded-xl border border-slate-200 px-2 text-sm" aria-label="Fecha de otra revisión" />
        <button type="button" className={secundario} disabled={ocupado || !otra.fecha || otra.mensaje.trim().length < 3} onClick={() => programar(otra.fecha, otra.mensaje.trim())}>Programar</button>
      </div>
      <p className="text-xs text-slate-500">Coordinación recibe la tarea y te deja el WhatsApp listo; nada se envía solo al paciente.</p>
    </div>
  );
}
