"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ClipboardList, Mic, Square, Printer } from "lucide-react";
import { useDictado } from "../../components/use-dictado";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Consulta, Documento } from "../tipos";
import { textoDocumento } from "../plantillas";
import { estadoDe, guias, MOMENTOS, resumen, tituloDe, type EstadoDocumento, type Formato } from "../guias-cirugia";
import { ESTUDIOS_PREOPERATORIOS } from "../especialidades";

type Props = {
  consulta: Consulta;
  hoy: string;
  guardar: (docs: Documento[]) => void;
  imprimir: (d: Pick<Documento, "titulo" | "texto">) => void;
  coordinar: () => void;
  seguimiento: () => void;
  /** Llega de «Tengo una cirugía» en Inicio: se abre sola. */
  abiertoInicial?: boolean;
};

const ESTILO_ESTADO: Record<EstadoDocumento, string> = {
  Falta: "bg-slate-100 text-slate-600",
  Borrador: "bg-amber-100 text-amber-900",
  Listo: "bg-emerald-100 text-emerald-900",
};

// Solo lo común a toda cirugía: lo de cada región (resonancia, radiografías…) lo escribe el médico.
const ESTUDIOS = ESTUDIOS_PREOPERATORIOS;

// Se monta con la clave de la consulta. Los borradores nunca pasan a otro paciente.
export default function Cirugia({ consulta, hoy, guardar, imprimir, coordinar, seguimiento, abiertoInicial = false }: Props) {
  const [abierto, abrir] = useState(abiertoInicial);
  const caja = useRef<HTMLElement | null>(null);
  // Llega de «Tengo una cirugía»: que el médico la vea sin buscarla.
  useEffect(() => {
    if (abiertoInicial) caja.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [abiertoInicial]);
  const [formato, elegir] = useState<Formato>("Estudios");
  const [borradores, editar] = useState<Partial<Record<Formato, string>>>({});
  const [vista, revisar] = useState(false);
  const [identidad, identificar] = useState("");
  const [revisado, confirmarTexto] = useState("");
  const documentos = consulta.documentos ?? [];
  const paciente = consulta.pacienteNombre?.trim() ?? "";
  const estudios = formato === "Estudios";
  const consentimiento = formato === "Consentimiento";
  const titulo = tituloDe(formato);
  const valor = borradores[formato] ?? "";
  const texto = estudios ? textoDocumento("estudios", consulta, hoy, { estudios: valor }) : valor.trim();
  const yaExiste = documentos.some(d => d.titulo === titulo && d.texto === texto);
  const tieneNota = documentos.some(d => d.titulo === "Nota postoperatoria");
  const tieneEgreso = documentos.some(d => d.titulo === "Indicaciones de egreso");
  const siguiente = tieneNota && !tieneEgreso ? "Revisar indicaciones de egreso" :
    tieneNota && !consulta.seguimientos?.length ? "Revisar seguimiento" : "Estudios, nota e indicaciones";
  function escribir(nuevo: string) {
    editar(b => ({ ...b, [formato]: nuevo }));
    revisar(false);
  }
  const voz = useDictado(t => editar(b => ({ ...b, [formato]: [b[formato], t].filter(Boolean).join(" ") })));
  const listo = vista && revisado === texto && !!paciente && identidad === paciente && !!valor.trim() && !voz.escuchando;
  const cambiarFormato = (f: Formato) => { elegir(f); revisar(false); };
  function conservar() {
    if (!listo || yaExiste || consulta.estado === "cerrada") return;
    guardar([...documentos, { tipo: estudios ? "estudios" : "nota", titulo, texto, creadoEn: new Date().toISOString() }]);
  }
  return (
    <section ref={caja} className="scroll-mt-20 rounded-2xl border border-teal-200 bg-white text-navy">
      <button type="button" className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={abierto}
        disabled={voz.escuchando} onClick={() => {
          if (!abierto && tieneNota && !tieneEgreso && !Object.keys(borradores).length) cambiarFormato("Indicaciones de egreso");
          abrir(!abierto);
        }}>
        <ClipboardList className="size-9 shrink-0 rounded-xl bg-teal-50 p-2 text-teal-700" />
        <span className="grow"><strong>Asistente quirúrgico</strong><span className="block text-xs text-slate-600">{siguiente}</span></span>
        <ChevronDown className={abierto ? "rotate-180" : ""} aria-hidden />
      </button>
      {abierto && <div className="space-y-3 border-t p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {MOMENTOS.map(m => <div key={m.titulo}>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{m.titulo}</h3>
            <ul className="divide-y overflow-hidden rounded-xl border">
              {m.formatos.map(f => {
                const estado = estadoDe(f, documentos, borradores[f]);
                return <li key={f}>
                  <button type="button" disabled={voz.escuchando} aria-pressed={f === formato} onClick={() => cambiarFormato(f)}
                    className={`flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold ${f === formato ? "bg-primary/[0.07] text-primary" : "bg-white hover:bg-slate-50"}`}>
                    <span>{f}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${ESTILO_ESTADO[estado]}`}>{estado}</span>
                  </button>
                </li>;
              })}
            </ul>
          </div>)}
        </div>
        <p className="text-sm font-bold">{paciente || "Escribe el nombre del paciente en la consulta"} · {consulta.folio}</p>
        {estudios && <div className="flex flex-wrap gap-2">
          {ESTUDIOS.map(e => <button key={e} type="button" disabled={vista || voz.escuchando || valor.split("\n").includes(e)}
            onClick={() => escribir([valor.trim(),e].filter(Boolean).join("\n"))}
            className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900 disabled:opacity-50">+ {e}</button>)}
        </div>}
        {consentimiento && <p className="text-sm text-amber-900">Pega la plantilla aprobada para este procedimiento. Solo se genera un borrador. Requiere explicación, revisión y firmas.</p>}
        {vista ? <article className="rounded-xl border p-4"><h3 className="font-bold">{titulo}</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{texto}</p></article> :
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="texto-cirugia" className="font-semibold">{titulo}</label>
              {formato === "Resumen clínico" && !valor && <Button type="button" size="sm" variant="outline" disabled={voz.escuchando || !resumen(consulta)}
                onClick={() => escribir(resumen(consulta))}>Traer datos de esta consulta</Button>}
              {voz.disponible && <Button type="button" size="sm" onClick={() => {
                if (voz.escuchando || window.confirm("El proveedor del navegador puede procesar el audio fuera de Lymbika. Usa el dictado solo si estás autorizado. ¿Iniciar?")) voz.alternar();
              }}>{voz.escuchando ? <><Square /> Detener</> : <><Mic /> Dictar</>}</Button>}
            </div>
            <Textarea id="texto-cirugia" value={valor} onChange={e => escribir(e.target.value)} rows={6}
              placeholder={estudios ? "Escribe solo los estudios indicados, uno por línea" : "Escribe o dicta aquí. Revisa el texto antes de guardarlo."} />
            <p aria-live="polite" className="text-sm text-slate-600">{voz.error || voz.provisional || (voz.escuchando ? "Escuchando…" : "")}</p>
            <details className="rounded-xl bg-slate-50 p-3 text-sm"><summary className="cursor-pointer font-semibold">Guía para revisar antes de terminar</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">{guias[formato].map(g => <li key={g}>{g}</li>)}</ul>
            </details>
          </>}
        <p className="text-xs text-slate-600">El borrador se pierde al cambiar de consulta o salir. Los documentos guardados se consultan en Documentos. Revisa paciente, región, niveles, fechas y texto.</p>
        <div className="flex flex-wrap gap-2">
          {vista && !listo && <p role="alert" className="text-sm text-amber-900">Cambió el paciente o el texto. Edita y revisa de nuevo.</p>}
          {vista ? <>
            <Button type="button" variant="outline" onClick={() => revisar(false)}>Editar</Button>
            <Button type="button" disabled={!listo || yaExiste || consulta.estado === "cerrada"} onClick={conservar}>{yaExiste ? "Añadido a la consulta" : "Revisé y quiero guardar"}</Button>
            <Button type="button" variant="outline" disabled={!listo} onClick={() => imprimir({ titulo, texto })}><Printer /> Imprimir</Button>
          </> : <Button type="button" disabled={voz.escuchando || !paciente || !valor.trim()} onClick={() => { identificar(paciente); confirmarTexto(texto); revisar(true); }}>Revisar documento</Button>}
          <Button type="button" variant="ghost" disabled={voz.escuchando} onClick={coordinar}>Coordinar</Button>
          <Button type="button" variant="ghost" disabled={voz.escuchando} onClick={seguimiento}>Seguimiento</Button>
        </div>
      </div>}
    </section>
  );
}
