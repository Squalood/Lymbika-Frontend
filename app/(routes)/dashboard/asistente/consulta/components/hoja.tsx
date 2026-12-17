/**
 * Hoja imprimible con el logo de Lymbika: receta o cualquier documento de la
 * consulta. Solo ella sale al imprimir (el resto de la página se oculta con
 * el CSS de abajo), en tamaño carta.
 */

import { fechaLarga, resumenSignos } from "../plantillas";
import type { Consulta, LineaReceta } from "../tipos";

export type ContenidoHoja = { tipo: "receta" } | { tipo: "documento"; titulo: string; texto: string };

const CSS_IMPRESION = `
@media print {
  @page { size: letter; margin: 12mm; }
  body * { visibility: hidden !important; }
  #hoja-consulta, #hoja-consulta * { visibility: visible !important; }
  #hoja-consulta { position: absolute; inset: 0; display: block !important; }
}
`;

function lineaReceta(l: LineaReceta) {
  const como = [l.dosis, l.via, l.frecuencia, l.duracion ? `durante ${l.duracion}` : null].filter(Boolean).join(", ");
  return { titulo: [l.nombre, l.presentacion].filter(Boolean).join(" · "), como, extra: l.indicaciones };
}

export default function Hoja({ consulta, contenido }: { consulta: Consulta; contenido: ContenidoHoja | null }) {
  if (!contenido) return null;
  return (
    <>
      <style>{CSS_IMPRESION}</style>
      <div id="hoja-consulta" className="hidden bg-white text-[12px] leading-snug text-slate-900">
        <HojaContenido consulta={consulta} contenido={contenido} />
      </div>
    </>
  );
}

/** Vista previa en pantalla: la misma hoja, en tarjeta, mientras el doctor escribe. */
export function VistaHoja({ consulta, contenido }: { consulta: Consulta; contenido: ContenidoHoja }) {
  return (
    <div className="rounded-2xl bg-slate-200/70 p-3">
      <p className="mb-2 px-1 text-xs font-medium text-slate-600">Así se va a imprimir</p>
      <div className="aspect-[8.5/11] overflow-hidden rounded-lg bg-white p-5 text-[10px] leading-snug text-slate-900 shadow-md">
        <HojaContenido consulta={consulta} contenido={contenido} compacta />
      </div>
    </div>
  );
}

function HojaContenido({ consulta, contenido, compacta = false }: { consulta: Consulta; contenido: ContenidoHoja; compacta?: boolean }) {
  const m = consulta.membrete ?? {};
  const receta = consulta.receta ?? [];
  const signos = resumenSignos(consulta);
  return (
    <>
        <div className={`flex flex-col ${compacta ? "h-full" : "min-h-[250mm]"}`}>
          <header className="flex items-start justify-between gap-6 border-b-2 border-[hsl(227.6_76%_42.5%)] pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- en impresión next/image no siempre alcanza a cargar */}
            <img src="/logos/logo-lymbika.svg" alt="Lymbika" className={compacta ? "h-7 w-auto" : "h-12 w-auto"} />
            <div className="text-right">
              <p className={compacta ? "text-xs font-bold" : "text-base font-bold"}>{m.nombre || "Tu nombre (en «Mis datos»)"}</p>
              {m.especialidad && <p>{m.especialidad}</p>}
              {m.universidad && <p className="text-slate-600">{m.universidad}</p>}
              <p className="text-slate-600">
                {[m.cedula && `Céd. prof. ${m.cedula}`, m.cedulaEspecialidad && `Céd. esp. ${m.cedulaEspecialidad}`].filter(Boolean).join(" · ")}
              </p>
            </div>
          </header>

          <section className="mt-3 grid grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 border-b pb-2">
            <p>
              <span className="text-slate-500">Paciente: </span>
              <span className="font-semibold">{consulta.pacienteNombre ?? ""}</span>
              {consulta.pacienteEdad && <span> · {consulta.pacienteEdad}</span>}
              {consulta.pacienteSexo && consulta.pacienteSexo !== "otro" && <span> · {consulta.pacienteSexo === "F" ? "Femenino" : "Masculino"}</span>}
            </p>
            <p className="text-right">
              <span className="text-slate-500">Fecha: </span>
              {fechaLarga(consulta.fecha ?? new Date().toISOString())}
            </p>
            {signos && <p className="col-span-2 text-slate-700">{signos}</p>}
            {consulta.alergias && (
              <p className="col-span-2">
                <span className="font-semibold text-red-700">Alergias: </span>
                {consulta.alergias}
              </p>
            )}
            <p className="col-span-2 text-[10px] text-slate-400">Folio {consulta.folio}</p>
          </section>

          <main className="mt-4 flex-1">
            {contenido.tipo === "receta" ? (
              <>
                {consulta.diagnostico && (
                  <p className="mb-3">
                    <span className="text-slate-500">Diagnóstico: </span>
                    {consulta.diagnostico}
                  </p>
                )}
                <p className={`mb-2 font-bold italic text-[hsl(227.6_76%_42.5%)] ${compacta ? "text-base" : "text-2xl"}`}>Rx</p>
                <ol className="space-y-3">
                  {receta.map((l, i) => {
                    const r = lineaReceta(l);
                    return (
                      <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-1">
                        <span className="font-semibold">{i + 1}.</span>
                        <div>
                          <p className="font-semibold">
                            {r.titulo}
                            {l.cantidad > 1 && <span className="font-normal text-slate-600"> ({l.cantidad} cajas)</span>}
                          </p>
                          {r.como && <p>{r.como}</p>}
                          {r.extra && <p className="text-slate-600">{r.extra}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {consulta.indicaciones && (
                  <div className="mt-5">
                    <p className="font-semibold">Indicaciones</p>
                    <p className="whitespace-pre-line">{consulta.indicaciones}</p>
                  </div>
                )}
              </>
            ) : (
              <>
                <h1 className="mb-4 text-center text-base font-bold uppercase tracking-wide">{contenido.titulo}</h1>
                <p className="whitespace-pre-line text-[13px] leading-relaxed">{contenido.texto}</p>
              </>
            )}
          </main>

          <footer className={compacta ? "mt-4" : "mt-10"}>
            <div className="mx-auto w-64 border-t border-slate-500 pt-1 text-center">
              <p className="font-semibold">{m.nombre ?? "Firma del médico"}</p>
              {m.cedula && <p className="text-slate-600">Céd. prof. {m.cedula}</p>}
            </div>
            <p className="mt-6 border-t pt-2 text-center text-[10px] text-slate-500">
              {[m.direccion, m.telefono, m.correo].filter(Boolean).join(" · ") || "Lymbika Healthcare"} · lymbika.com
            </p>
          </footer>
        </div>
    </>
  );
}
