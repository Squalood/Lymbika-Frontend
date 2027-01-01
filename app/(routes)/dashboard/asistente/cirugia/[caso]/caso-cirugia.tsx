"use client";

/**
 * Preparar la cirugía de un caso (26-dic-2026, Dr. Parra): el paquete del caso (el mismo de la
 * cotización y la página; el paciente solo ve el total), los requisitos con su estado, responsable
 * y fecha, «Que Lymbika lo consiga», los documentos del hospital («Falta formato» si no hay uno
 * autorizado), las indicaciones médicas con avisos que no cambian nada, y «Listo para operar», que
 * solo confirma el cirujano y se quita solo si algo cambia después.
 *
 * Fase 1 (27-dic-2026): la preparación administrativa (lo que el sistema puede comprobar) va aparte
 * de la autorización clínica (solo el cirujano; el sistema nunca la da). La cotización emitida es
 * una versión congelada; si el precio cambió después, se dice y se respeta. Lo propio del paciente
 * (estudios, material, equipo) se agrega aquí sin tocar el paquete ni la plantilla, en un cuadro
 * cerrado para no saturar al médico.
 */

import { useState, useTransition } from "react";
import { AlertTriangle, Check, CircleDashed, FileText, Plus, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { ajustarCaso, cambiarRequisito, conseguir, emitirCotizacion, guardarCaso, guardarIndicaciones, marcarListo } from "../../paquetes/acciones";
import type { Aviso, EstadoRequisito, Ficha, Indicaciones, Medicamento, RequisitoCaso, TipoAjuste, VistaCaso } from "../../paquetes/tipos";
import type { Hoja } from "../../paquetes/leer-hoja";
import type { Consulta } from "../../consulta/tipos";
import type { SituacionCaso } from "../../medico/resuelve-lymbika";
import AsistenteQuirurgico from "./asistente-quirurgico";
import { momentoDe } from "./plan-quirurgico";

const ETIQUETA: Record<EstadoRequisito, string> = { falta: "Falta", pedido: "Pedido", recibido: "Recibido", revisado: "Revisado", no_aplica: "No aplica" };
const COLOR_ESTADO: Record<EstadoRequisito, string> = {
  falta: "bg-amber-50 text-amber-800",
  pedido: "bg-[#E9F0FF] text-[#2459E8]",
  recibido: "bg-[#E6F8F6] text-[#0b5f5a]",
  revisado: "bg-[#0b5f5a] text-white",
  no_aplica: "bg-slate-100 text-slate-600",
};
const POR_QUE: Record<RequisitoCaso["aplica"], string> = {
  siempre: "Siempre",
  por_edad: "Por edad",
  pedido_por_medico: "Lo pediste tú",
  falta_fecha: "Depende de la edad: falta fecha de nacimiento",
  no: "No aplica por edad · puedes pedirlo",
};
const fechaCorta = (v: string | null) => (v ? new Date(`${v.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }) : null);
const pesos = (n: number | null) => (n == null ? "—" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));

const tarjeta = "rounded-2xl border border-slate-200 bg-white p-4";
const boton = "inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition disabled:opacity-50";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const secundario = `${boton} border border-slate-200 bg-white text-[#102443] hover:bg-slate-50`;
const VACIO: Indicaciones = { dieta: "", soluciones: [], cuidados: [], medicamentos: [] };
const MED_VACIO: Medicamento = { nombre: "", dosis: "", via: "", frecuencia: "", duracion: "" };

const resumenHoja = (h: Hoja): Array<[string, string]> =>
  (
    [
      ["Cirugía", h.cirugia],
      ["Nivel y lado", [h.nivel, h.lado].filter(Boolean).join(", ")],
      ["Hospital", h.hospital.modo === "proponer" ? "Que Lymbika proponga" : h.hospital.nombre],
      ["Fecha que propone", fechaCorta(h.fecha)],
      ["Quirófano", h.horasQuirofano ? `${h.horasQuirofano} h` : null],
      ["Hospital, días", h.diasHospital?.toString() ?? null],
      ["Equipo", h.equipo.join(", ")],
      ["Implantes", h.implantes.join(", ")],
      ["Equipo quirúrgico", h.equipoQuirurgico.join(", ")],
      ["Estudios", h.estudios.join(", ")],
      ["Notas", h.notas],
    ] as Array<[string, string | null]>
  ).filter((x): x is [string, string] => Boolean(x[1]));

type Asistente = { consulta: Consulta | null; ficha: Ficha | null; situacion: SituacionCaso | null; hoy: string };

export default function CasoCirugia({ inicial, asistente }: { inicial: VistaCaso; asistente?: Asistente | null }) {
  // Ya operado: lo de antes de operar queda plegado; el asistente muestra lo de ahora.
  const despues = asistente ? momentoDe(inicial) === "posoperatorio" : false;
  const [v, setV] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const [noAplica, setNoAplica] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [nacimiento, setNacimiento] = useState(v.fechaNacimiento ?? "");
  const [vigencia, setVigencia] = useState("");
  const [motivoCot, setMotivoCot] = useState("");
  const [tipoExtra, setTipoExtra] = useState<TipoAjuste>("estudio");
  const [nombreExtra, setNombreExtra] = useState("");

  const docIndicaciones = v.documentos.find((d) => d.clave === "indicaciones_medicas");
  const [ind, setInd] = useState<Indicaciones>(docIndicaciones?.datos ?? VACIO);
  const [avisos, setAvisos] = useState<Aviso[]>(docIndicaciones?.avisos ?? []);
  const [estadoInd, setEstadoInd] = useState(docIndicaciones?.estado ?? "falta");

  function correr(f: () => Promise<{ ok: true; data: VistaCaso } | { ok: false; error: string }>) {
    setError(null);
    empezar(async () => {
      const r = await f();
      if (!r.ok) return setError(r.error);
      setV(r.data);
    });
  }

  function guardarInd(firmar: boolean) {
    setError(null);
    empezar(async () => {
      const r = await guardarIndicaciones(v.caso.documentId, firmar ? { datos: ind, firmar: true } : { datos: ind });
      if (!r.ok) return setError(r.error);
      setAvisos(r.data.avisos);
      setEstadoInd(r.data.estado as "borrador" | "listo");
    });
  }

  const lineas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);
  const aplican = v.requisitos.filter((r) => r.aplica !== "no");
  const opcionales = v.requisitos.filter((r) => r.aplica === "no");
  const pendientes = v.preparacion?.pendientes ?? v.faltanParaListo;
  const preparada = v.preparacion ? v.preparacion.completa : v.faltanParaListo.length === 0;
  const autorizacion = v.autorizacionClinica ?? v.listo;
  const delPaciente = [...(v.material ?? []), ...(v.equipoQuirurgico ?? [])].filter((x) => x.delPaciente);

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-24">
      <header className="space-y-1 px-1">
        <p className="text-[13px] font-semibold text-slate-500">Preparar cirugía · {v.caso.folio}</p>
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight text-[#102443]">{v.caso.paciente}</h1>
        <p className="text-sm text-slate-600">{[v.paquete?.cirugia, v.hospital?.nombre, v.edad != null ? `${v.edad} años` : null].filter(Boolean).join(" · ")}</p>
      </header>

      {asistente && <AsistenteQuirurgico v={v} setV={setV} consultaInicial={asistente.consulta} ficha={asistente.ficha} situacion={asistente.situacion} hoy={asistente.hoy} />}

      {v.avisoListo && (
        <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800" role="status"><AlertTriangle className="h-4 w-4 shrink-0" /> {v.avisoListo.texto}</p>
      )}

      {v.solicitud && (
        <details className={tarjeta} open={v.puedeCotizar && !v.cotizacion}>
          <summary className="cursor-pointer text-sm font-semibold text-[#102443]">Lo que pidió {v.solicitud.por}</summary>
          <dl className="mt-3 space-y-1.5 text-sm text-[#102443]">
            {resumenHoja(v.solicitud.hoja).map(([k, x]) => (
              <div key={k} className="flex gap-2"><dt className="w-32 shrink-0 text-slate-500">{k}</dt><dd className="min-w-0">{x}</dd></div>
            ))}
          </dl>
          {v.solicitud.faltan.length > 0 && <p className="mt-2 text-xs font-semibold text-amber-700">Falta: {v.solicitud.faltan.join(", ")}</p>}
          {v.solicitud.texto && <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm text-slate-700">«{v.solicitud.texto}»</p>}
        </details>
      )}

      <section className={`${tarjeta} space-y-2`} aria-label="Paquete">
        {v.paquete ? (
          <>
            <p className="text-sm font-semibold text-[#102443]">{v.paquete.nombre ?? v.paquete.cirugia}</p>
            <p className="text-xs text-slate-500">Total que ve el paciente: <b className="text-[#102443]">{pesos(v.paquete.total)}</b>{v.paquete.precioDe ? ` en ${v.paquete.precioDe}` : ""}{v.paquete.medico ? ` · ${v.paquete.medico}` : ""}</p>
            {v.paquete.avisoPrecio && <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">{v.paquete.avisoPrecio}</p>}
          </>
        ) : (
          <p className="text-sm text-slate-600">Este caso aún no tiene paquete. Lo liga coordinación con el precio que eligió el paciente.</p>
        )}
        {v.cotizacion && (
          <p className="text-xs text-slate-600">
            Cotización v{v.cotizacion.version}: <b className="text-[#102443]">{pesos(v.cotizacion.importe)}</b> en {v.cotizacion.hospital}, vale hasta el {fechaCorta(v.cotizacion.vigenteHasta)}
            {v.cotizacion.vencida ? <b className="ml-1 text-amber-700">· vencida</b> : null}
          </p>
        )}
        {v.avisoCotizacion && <p className="rounded-lg bg-[#E9F0FF] px-2 py-1 text-xs text-[#102443]">{v.avisoCotizacion}</p>}
        <div className="flex items-end gap-2 pt-1">
          <label className="min-w-0 flex-1 text-xs text-slate-500">
            Fecha de nacimiento
            <input type="date" value={nacimiento} onChange={(e) => setNacimiento(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443]" />
          </label>
          <button type="button" className={secundario} disabled={ocupado || nacimiento === (v.fechaNacimiento ?? "")} onClick={() => correr(() => guardarCaso(v.caso.documentId, { fechaNacimiento: nacimiento || null }))}>Guardar</button>
        </div>
        {!v.fechaNacimiento && <p className="text-xs font-semibold text-amber-700">Falta fecha de nacimiento</p>}
      </section>

      {v.puedeCotizar && (
        <details className={`${tarjeta} text-sm`}>
          <summary className="cursor-pointer font-semibold text-[#102443]">{v.cotizacion ? "Emitir otra versión de la cotización" : "Emitir cotización"}</summary>
          <p className="mt-2 text-xs text-slate-500">Se congela con el precio autorizado de hoy; si el precio cambia después, esta versión se respeta.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-slate-500">
              Vale hasta
              <input type="date" value={vigencia} onChange={(e) => setVigencia(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443]" />
            </label>
            {v.cotizacion && (
              <label className="text-xs text-slate-500">
                Motivo de la nueva versión
                <input value={motivoCot} onChange={(e) => setMotivoCot(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443]" />
              </label>
            )}
          </div>
          <button
            type="button"
            className={`${primario} mt-2`}
            disabled={ocupado || !vigencia || (Boolean(v.cotizacion) && !motivoCot.trim())}
            onClick={() => correr(async () => {
              const r = await emitirCotizacion(v.caso.documentId, vigencia, motivoCot.trim() || undefined);
              if (r.ok) { setVigencia(""); setMotivoCot(""); }
              return r;
            })}
          >
            Emitir
          </button>
          {(v.cotizaciones ?? []).length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 text-xs text-slate-600">
              {v.cotizaciones!.map((c) => (
                <li key={c.version} className="flex justify-between gap-2 py-1.5">
                  <span>v{c.version} · {c.hospital} · {fechaCorta(c.emitidaEn)} · {c.emitidaPor}{c.motivo ? ` · ${c.motivo}` : ""}</span>
                  <span className={c.estado === "vigente" ? "font-semibold text-[#102443]" : "text-slate-400 line-through"}>{pesos(c.importe)}</span>
                </li>
              ))}
            </ul>
          )}
        </details>
      )}

      <Plegable plegar={despues} titulo="Requisitos antes de operar">
      <section aria-labelledby="requisitos" className="space-y-2">
        <h2 id="requisitos" className="px-1 text-[13px] font-semibold text-slate-500">Antes de operar</h2>
        <ul className="space-y-2">
          {aplican.map((r) => (
            <li key={r.clave} className={`${tarjeta} space-y-2`}>
              <div className="flex items-start gap-3">
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-[#102443]">{r.nombre}</b>
                  <span className="block text-xs text-slate-500">{r.clave.startsWith("extra_") ? "Solo para este paciente" : POR_QUE[r.aplica]}</span>
                  {r.pendienteDireccionMedica && <span className="mt-0.5 block text-xs text-amber-700">Contenido pendiente de dirección médica</span>}
                  {r.contenido && r.contenido.length > 0 && <span className="mt-0.5 block text-xs text-slate-500">{r.contenido.join(" · ")}</span>}
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${COLOR_ESTADO[r.estado]}`}>{ETIQUETA[r.estado]}</span>
              </div>
              {(r.responsable || r.fecha || r.motivo) && (
                <p className="text-xs text-slate-500">
                  {r.estado === "no_aplica" && r.motivo ? `${r.motivo}${r.noAplicaPor ? ` · ${r.noAplicaPor}` : ""}` : [r.responsable ? `Lo lleva ${r.responsable.nombre.split(" ")[0]}` : null, r.fecha ? `para el ${fechaCorta(r.fecha)}` : null].filter(Boolean).join(" ")}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {r.estado === "falta" && (
                  <button type="button" className={primario} disabled={ocupado} onClick={() => correr(() => conseguir(v.caso.documentId, r.clave))}>
                    <Sparkles className="h-4 w-4" /> Que Lymbika lo consiga
                  </button>
                )}
                {(r.estado === "falta" || r.estado === "pedido") && (
                  <button type="button" className={secundario} disabled={ocupado} onClick={() => correr(() => cambiarRequisito(v.caso.documentId, r.clave, { estado: "recibido" }))}>Ya lo tengo</button>
                )}
                {r.estado === "recibido" && v.puedeConfirmar && (
                  <button type="button" className={primario} disabled={ocupado} onClick={() => correr(() => cambiarRequisito(v.caso.documentId, r.clave, { estado: "revisado" }))}>
                    <Check className="h-4 w-4" /> Marcar revisado
                  </button>
                )}
                {r.estado !== "no_aplica" && r.estado !== "revisado" && !r.clave.startsWith("extra_") && (
                  <button type="button" className={`${boton} text-slate-500`} disabled={ocupado} onClick={() => { setNoAplica(r.clave); setMotivo(""); }}>No aplica</button>
                )}
                {r.clave.startsWith("extra_") && r.estado === "falta" && v.puedeAjustar && (
                  <button type="button" className={`${boton} text-slate-500`} disabled={ocupado} onClick={() => correr(() => ajustarCaso(v.caso.documentId, { tipo: "estudio", quitar: r.clave }))}>Quitar</button>
                )}
              </div>
              {noAplica === r.clave && (
                <div className="flex gap-2">
                  <input autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="¿Por qué no aplica?" className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
                  <button type="button" className={secundario} disabled={ocupado || !motivo.trim()} onClick={() => { setNoAplica(null); correr(() => cambiarRequisito(v.caso.documentId, r.clave, { estado: "no_aplica", motivo })); }}>Guardar</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {opcionales.length > 0 && (
          <ul className="space-y-2">
            {opcionales.map((r) => (
              <li key={r.clave} className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-200 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-slate-600">{r.nombre}</b>
                  <span className="block text-xs text-slate-400">{POR_QUE.no}</span>
                </span>
                <button type="button" className={secundario} disabled={ocupado} onClick={() => correr(() => cambiarRequisito(v.caso.documentId, r.clave, { pedir: true }))}><Plus className="h-4 w-4" /> Pedir</button>
              </li>
            ))}
          </ul>
        )}
        {delPaciente.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-1" aria-label="Material y equipo de este paciente">
            {delPaciente.map((x) => (
              <li key={x.clave ?? x.nombre} className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F8F6] px-3 py-1 text-xs font-semibold text-[#0b5f5a]">
                {x.nombre}
                {v.puedeAjustar && x.clave && (
                  <button type="button" aria-label={`Quitar ${x.nombre}`} disabled={ocupado} onClick={() => correr(() => ajustarCaso(v.caso.documentId, { tipo: x.clave!.startsWith("extra_material_") ? "material" : "equipo", quitar: x.clave! }))}>
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {v.puedeAjustar && (
          <details className="rounded-2xl border border-dashed border-slate-200 px-4 py-3 text-sm">
            <summary className="cursor-pointer font-semibold text-[#2459E8]">Agregar para este paciente</summary>
            <p className="mt-1 text-xs text-slate-500">Un estudio, material o equipo solo para este caso. El paquete no cambia.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["estudio", "material", "equipo"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setTipoExtra(t)} className={`rounded-full px-3 py-1 text-xs font-semibold ${tipoExtra === t ? "bg-[#102443] text-white" : "bg-slate-100 text-slate-600"}`}>
                  {{ estudio: "Estudio", material: "Material", equipo: "Equipo" }[t]}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input value={nombreExtra} onChange={(e) => setNombreExtra(e.target.value)} placeholder={{ estudio: "Ej. Densitometría ósea", material: "Ej. Malla", equipo: "Ej. Neurofisiólogo" }[tipoExtra]} className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
              <button
                type="button"
                className={secundario}
                disabled={ocupado || nombreExtra.trim().length < 2}
                onClick={() => correr(async () => {
                  const r = await ajustarCaso(v.caso.documentId, { tipo: tipoExtra, nombre: nombreExtra.trim() });
                  if (r.ok) setNombreExtra("");
                  return r;
                })}
              >
                <Plus className="h-4 w-4" /> Agregar
              </button>
            </div>
          </details>
        )}
      </section>
      </Plegable>

      <section aria-labelledby="documentos" className="space-y-2">
        <h2 id="documentos" className="px-1 text-[13px] font-semibold text-slate-500">Documentos{v.hospital ? ` · ${v.hospital.nombre}` : ""}</h2>
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {v.documentos.map((d) => (
            <li key={d.clave} className="flex items-center gap-3 px-4 py-3">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-[#102443]">{d.nombre}{d.codigo ? ` · ${d.codigo}` : ""}</b>
                <span className="block text-xs text-slate-500">{d.clave === "indicaciones_medicas" ? (estadoInd === "listo" ? "Firmadas" : estadoInd === "borrador" ? "Borrador" : "Sin escribir") : d.origen === "lymbika" ? "Plantilla de Lymbika" : "Se llena con el formato del hospital"}</span>
              </span>
              {d.formato !== "autorizado" && (
                <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                  {d.formato === "plantilla_pendiente" ? "Plantilla pendiente de aprobar" : d.formato === "sin_hospital" ? "Falta hospital" : "Falta formato"}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {docIndicaciones && (
        <section aria-labelledby="indicaciones" className={`${tarjeta} space-y-3`}>
          <h2 id="indicaciones" className="text-sm font-semibold text-[#102443]">Indicaciones médicas</h2>
          <label className="block text-xs text-slate-500">
            Dieta
            <input value={ind.dieta} onChange={(e) => setInd({ ...ind, dieta: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443]" />
          </label>
          <label className="block text-xs text-slate-500">
            Soluciones (una por línea)
            <textarea rows={2} defaultValue={ind.soluciones.join("\n")} onChange={(e) => setInd({ ...ind, soluciones: lineas(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-[#102443]" />
          </label>
          <label className="block text-xs text-slate-500">
            Cuidados (uno por línea)
            <textarea rows={2} defaultValue={ind.cuidados.join("\n")} onChange={(e) => setInd({ ...ind, cuidados: lineas(e.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-sm text-[#102443]" />
          </label>
          <div className="space-y-2">
            <p className="text-xs text-slate-500">Medicamentos</p>
            {ind.medicamentos.map((m, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2">
                {(["nombre", "dosis", "via", "frecuencia", "duracion"] as const).map((k) => (
                  <input
                    key={k}
                    aria-label={k}
                    placeholder={{ nombre: "Medicamento", dosis: "Dosis", via: "Vía", frecuencia: "Frecuencia", duracion: "Duración" }[k]}
                    value={m[k]}
                    onChange={(e) => setInd({ ...ind, medicamentos: ind.medicamentos.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })}
                    className={`h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-[#102443] ${k === "nombre" ? "col-span-2" : ""}`}
                  />
                ))}
                <button type="button" aria-label="Quitar medicamento" onClick={() => setInd({ ...ind, medicamentos: ind.medicamentos.filter((_, j) => j !== i) })} className="flex h-9 items-center justify-center text-slate-400"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button type="button" className={secundario} onClick={() => setInd({ ...ind, medicamentos: [...ind.medicamentos, MED_VACIO] })}><Plus className="h-4 w-4" /> Medicamento</button>
          </div>
          {avisos.length > 0 && (
            <ul className="space-y-1.5 rounded-xl bg-amber-50 p-3" aria-label="Avisos">
              {avisos.map((a) => (
                <li key={a.tipo + a.texto} className="flex gap-2 text-xs text-amber-900"><AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {a.texto}</li>
              ))}
              <li className="text-[11px] text-amber-700">Solo avisos: no se cambió nada de lo que escribiste.</li>
            </ul>
          )}
          {ind.medicamentos.some((m) => m.nombre.trim()) && (
            <p className="text-[11px] text-slate-500">
              Revisión automática por nombre comercial y sustancia: busca dos antiinflamatorios juntos, antibióticos sin duración y lo que no reconoce. Que no salga un aviso no quiere decir que todo esté bien; la decisión es tuya.
              {v.listaMedicamentosRevisada === false && " Lista de marcas pendiente de revisión de dirección médica."}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" className={secundario} disabled={ocupado} onClick={() => guardarInd(false)}>Guardar borrador</button>
            {v.puedeConfirmar && (
              <button type="button" className={`${primario} flex-1`} disabled={ocupado} onClick={() => guardarInd(true)}>{estadoInd === "listo" ? "Firmadas · firmar otra vez" : "Firmar indicaciones"}</button>
            )}
          </div>
        </section>
      )}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

      <Plegable plegar={despues} titulo="Preparación y autorización (ya completas)">
      <section className={`${tarjeta} space-y-2`} aria-labelledby="preparacion">
        <h2 id="preparacion" className="flex items-center gap-2 text-sm font-semibold text-[#102443]">
          {preparada ? <Check className="h-4 w-4 text-[#0b5f5a]" /> : <CircleDashed className="h-4 w-4 text-slate-400" />} Preparación administrativa
        </h2>
        {preparada ? (
          <p className="text-xs text-slate-600">Paquete, hospital, requisitos y fecha de nacimiento completos.</p>
        ) : (
          <ul className="list-inside list-disc text-xs text-slate-600">
            {pendientes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${tarjeta} space-y-2`} aria-labelledby="listo">
        <h2 id="listo" className="flex items-center gap-2 text-sm font-semibold text-[#102443]">
          {autorizacion ? <ShieldCheck className="h-4 w-4 text-[#0b5f5a]" /> : <CircleDashed className="h-4 w-4 text-slate-400" />} Autorización clínica
        </h2>
        <p className="text-xs text-slate-500">Solo la da el cirujano. El sistema avisa qué falta; nunca autoriza la cirugía.</p>
        {autorizacion && <p className="text-sm text-[#0b5f5a]">«Listo para operar»{autorizacion.por ? ` · ${autorizacion.por}` : ""}. Si cambia un requisito, se quita y te avisamos.</p>}
        {v.puedeConfirmar ? (
          autorizacion ? (
            <button type="button" className={secundario} disabled={ocupado} onClick={() => correr(() => marcarListo(v.caso.documentId, false))}>Quitar la autorización</button>
          ) : (
            <button type="button" className={`${primario} w-full`} disabled={ocupado || !preparada} onClick={() => correr(() => marcarListo(v.caso.documentId, true))}>
              <ShieldCheck className="h-4 w-4" /> Autorizar: «Listo para operar»
            </button>
          )
        ) : (
          <p className="text-xs text-slate-500">La da el cirujano del caso{v.cirujano ? ` (${v.cirujano.nombre})` : ""}.</p>
        )}
      </section>
      </Plegable>
    </div>
  );
}

function Plegable({ plegar, titulo, children }: { plegar: boolean; titulo: string; children: React.ReactNode }) {
  if (!plegar) return <>{children}</>;
  return (
    <details className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#102443]">{titulo}</summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}
