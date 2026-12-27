"use client";

/**
 * Equipo y dirección revisan un paquete de cirugía (26-dic-2026, Dr. Parra).
 * - Un renglón por hospital: el equipo captura hospital, insumos y otros, y el precio de Lymbika
 *   cuando el hospital aún no tiene precio publicado. Primer y segundo ayudante y anestesiólogo
 *   salen del porcentaje sobre honorarios que define dirección (no se supone ninguno).
 * - Dirección ve costo, precio actual, precio propuesto y margen. «Aprobar», «Pedir cambios» y
 *   «Cambiar precio publicado» van aparte y cada uno pide confirmación.
 * - Con algún costo faltante dice «Faltan costos» y un hospital sin precio publicado no se aprueba.
 *   Ayudantes y anestesiólogo sin Sí ni No también faltan («¿Participa?»): nunca cuentan como $0.
 * - Margen negativo: «Pierdes $X en este hospital». Aprobar o cambiar el precio con pérdida pide una
 *   segunda confirmación con motivo, que queda en la bitácora.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { aprobarHospitales, cambiarPrecioPublicado, guardarPaquete, guardarPorcentajes, pedirCambios } from "../acciones";
import type { Ficha, Porcentajes, Renglon } from "../tipos";

const pesos = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));
const ESTADO: Record<Ficha["estado"], string> = { borrador: "Borrador del cirujano", en_revision: "En revisión", aprobado: "Aprobado", rechazado: "Cambios pedidos al cirujano" };
const tarjeta = "rounded-2xl border border-slate-200 bg-white p-4";
const boton = "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const secundario = `${boton} border border-slate-200 bg-white text-[#102443] hover:bg-slate-50`;
const ROLES_PCT: Array<{ clave: keyof Porcentajes; rol: string }> = [
  { clave: "primerAyudante", rol: "Primer ayudante" },
  { clave: "segundoAyudante", rol: "Segundo ayudante" },
  { clave: "anestesiologo", rol: "Anestesiólogo" },
];
const num = (t: string) => (t.trim() === "" ? null : Number(t.replace(/[^\d.]/g, "")));
const txt = (n: number | null | undefined) => (n == null ? "" : String(n));

/** `perdida`: si existe, después de «Confirmar» se pide una segunda confirmación con motivo. */
type Confirmar = { titulo: string; texto: string; perdida?: string; accion: (motivo?: string) => Promise<string | null> } | null;

export default function RevisarPaquete({ ficha, direccion, defineporcentajes }: { ficha: Ficha; direccion: boolean; defineporcentajes: boolean }) {
  const router = useRouter();
  const [f, setF] = useState(ficha);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const [confirmar, setConfirmar] = useState<Confirmar>(null);
  const [segunda, setSegunda] = useState<Confirmar>(null);
  const [motivoPerdida, setMotivoPerdida] = useState("");
  const renglones = f.renglones ?? [];
  const enRevision = f.estado === "en_revision";

  // Costos que captura el equipo, por hospital.
  const [costos, setCostos] = useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(renglones.map((r) => [r.nombre, { hospital: txt(r.costos?.hospital), insumos: txt(r.costos?.insumos), otros: txt(r.costos?.otros), precioPropuesto: txt(r.costos?.precioPropuesto) }])),
  );
  const [insumos, setInsumos] = useState(f.equipoInsumos.join("\n"));
  const [pct, setPct] = useState<Record<keyof Porcentajes, string>>({
    primerAyudante: txt(f.porcentajes?.primerAyudante),
    segundoAyudante: txt(f.porcentajes?.segundoAyudante),
    anestesiologo: txt(f.porcentajes?.anestesiologo),
  });
  const [elegidos, setElegidos] = useState<string[]>(renglones.filter((r) => !r.aprobado && !(r.faltan ?? []).length).map((r) => r.nombre));
  const [motivo, setMotivo] = useState("");
  const [nuevoPrecio, setNuevoPrecio] = useState<Record<string, string>>({});

  function responderParticipa(clave: keyof Porcentajes, v: boolean) {
    correr(async () => {
      const r = await guardarPaquete(f.documentId, { participa: { [clave]: v } });
      if (!r.ok) return r.error;
      setF(r.data);
      return null;
    });
  }

  function correr(fn: () => Promise<string | null>) {
    setError(null);
    setHecho(null);
    empezar(async () => {
      const r = await fn();
      if (r) setError(r);
      router.refresh();
    });
  }

  function guardarCostos() {
    correr(async () => {
      const cuerpo = Object.fromEntries(Object.entries(costos).map(([h, c]) => [h, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, num(v)]))]));
      const r = await guardarPaquete(f.documentId, { costos: cuerpo, equipoInsumos: insumos.split("\n").map((x) => x.trim()).filter(Boolean) });
      if (!r.ok) return r.error;
      setF(r.data);
      setElegidos((r.data.renglones ?? []).filter((x) => !x.aprobado && !(x.faltan ?? []).length).map((x) => x.nombre));
      setHecho("Costos guardados.");
      return null;
    });
  }

  function guardarPct() {
    if (!f.cirugia) return;
    correr(async () => {
      const r = await guardarPorcentajes(f.cirugia!.slug, { primerAyudante: num(pct.primerAyudante), segundoAyudante: num(pct.segundoAyudante), anestesiologo: num(pct.anestesiologo) });
      if (!r.ok) return r.error;
      setHecho("Porcentajes guardados para esta cirugía.");
      return null;
    });
  }

  function asignarPrecio(hospital: string) {
    correr(async () => {
      const r = await guardarPaquete(f.documentId, { precioDeHospital: hospital });
      if (!r.ok) return r.error;
      setF(r.data);
      return null;
    });
  }

  const porAprobar = renglones.filter((r) => elegidos.includes(r.nombre));
  const pierdenAlAprobar = porAprobar.filter((r) => r.perdida != null);
  const sinRespuesta = ROLES_PCT.filter(({ clave }) => renglones[0]?.equipo?.find((e) => e.clave === clave)?.participa === null);

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24">
      <header className="space-y-2 px-1">
        <p className="text-[13px] font-semibold text-slate-500">{[f.cirugia?.nombre, f.medico?.nombre].filter(Boolean).join(" · ")}</p>
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight text-[#102443]">{f.publicado?.paquete ?? f.nombre ?? "Paquete de cirugía"}</h1>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-[#E9F0FF] px-2.5 py-1 font-semibold text-[#2459E8]">{ESTADO[f.estado]}</span>
          {!f.publicado && <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-600">Paquete nuevo: aún sin precio publicado</span>}
        </div>
      </header>

      <section className={`${tarjeta} grid gap-2 text-sm sm:grid-cols-2`} aria-label="Lo que envió el cirujano">
        <Dato t="Honorarios del cirujano" v={pesos(f.honorarios)} />
        <Dato t="Equipo quirúrgico" v={f.equipoQuirurgico.map((e) => (e.participa === false ? `${e.rol}: no` : e.rol)).join(", ") || "—"} />
        <Dato t="Hospitales" v={f.hospitales.map((h) => h.nombre).join(", ")} />
        <Dato t="Lo que pide" v={f.requisitos.map((r) => r.nombre).join(", ")} />
      </section>

      {f.precioSinHospital && f.publicado && (
        <section className={`${tarjeta} space-y-2 border-amber-200 bg-amber-50`}>
          <p className="text-sm font-semibold text-amber-900">¿De qué hospital es el precio publicado de {pesos(f.publicado.precio)}?</p>
          <p className="text-xs text-amber-800">Sus conceptos no nombran hospital. Un precio publicado queda solo en su hospital.</p>
          <div className="flex flex-wrap gap-2">
            {f.hospitales.map((h) => (
              <button key={h.nombre} type="button" className={secundario} disabled={ocupado} onClick={() => asignarPrecio(h.nombre)}>{h.nombre}</button>
            ))}
          </div>
        </section>
      )}

      {sinRespuesta.length > 0 && (
        <section className={`${tarjeta} space-y-2 border-amber-200 bg-amber-50`} aria-labelledby="participa">
          <h2 id="participa" className="text-sm font-semibold text-amber-900">¿Participa?</h2>
          <p className="text-xs text-amber-800">El cirujano no lo dijo. Sin Sí o No, el costo sale en «Faltan costos» y un paquete nuevo no se aprueba.</p>
          {sinRespuesta.map(({ clave, rol }) => (
            <div key={clave} className="flex items-center gap-2">
              <span className="flex-1 text-sm text-[#102443]">{rol}</span>
              <button type="button" className={secundario} disabled={ocupado || !enRevision} onClick={() => responderParticipa(clave, true)}>Sí</button>
              <button type="button" className={secundario} disabled={ocupado || !enRevision} onClick={() => responderParticipa(clave, false)}>No</button>
            </div>
          ))}
        </section>
      )}

      <section className={`${tarjeta} space-y-3`} aria-labelledby="pct">
        <h2 id="pct" className="text-sm font-semibold text-[#102443]">Equipo quirúrgico: % sobre honorarios</h2>
        <p className="text-xs text-slate-500">Lo define dirección para esta cirugía y vale para todos sus paquetes. Sin porcentaje, el costo queda en «Faltan costos».</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {ROLES_PCT.map(({ clave, rol }) => (
            <label key={clave} className="text-xs text-slate-600">
              {rol}
              <div className="mt-1 flex items-center gap-1">
                <input inputMode="decimal" disabled={!defineporcentajes} value={pct[clave]} onChange={(e) => setPct({ ...pct, [clave]: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Sin definir" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443] disabled:bg-slate-50" />
                <span className="text-slate-400">%</span>
              </div>
            </label>
          ))}
        </div>
        {defineporcentajes && <button type="button" className={secundario} disabled={ocupado} onClick={guardarPct}>Guardar porcentajes</button>}
      </section>

      <section className="space-y-3" aria-labelledby="hospitales">
        <h2 id="hospitales" className="px-1 text-sm font-semibold text-[#102443]">Un precio por hospital</h2>
        {renglones.map((r) => (
          <RenglonHospital key={r.nombre} r={r} valores={costos[r.nombre] ?? {}} onCambio={(k, v) => setCostos({ ...costos, [r.nombre]: { ...costos[r.nombre], [k]: v } })} editable={enRevision && !r.aprobado} />
        ))}
        <div className={`${tarjeta} space-y-2`}>
          <label htmlFor="insumos" className="text-sm font-semibold text-[#102443]">Equipo e insumos</label>
          <textarea id="insumos" rows={3} value={insumos} onChange={(e) => setInsumos(e.target.value)} disabled={!enRevision} className="w-full rounded-xl border border-slate-200 p-3 text-sm" placeholder="Uno por línea" />
        </div>
        {enRevision && <button type="button" className={`${primario} w-full`} disabled={ocupado} onClick={guardarCostos}>{ocupado ? "Guardando…" : "Guardar costos"}</button>}
        {(f.faltanCostos ?? []).length > 0 && (
          <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">
            <b className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> Faltan costos</b>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {renglones.filter((r) => (r.faltan ?? []).length).map((r) => <li key={r.nombre}><b>{r.nombre}:</b> {r.faltan!.join(", ")}</li>)}
            </ul>
            {!f.publicado && <p className="mt-1 text-xs">Un paquete nuevo no se aprueba incompleto.</p>}
          </div>
        )}
      </section>

      {direccion && (
        <section className={`${tarjeta} space-y-4`} aria-labelledby="direccion">
          <h2 id="direccion" className="text-sm font-semibold text-[#102443]">Dirección</h2>

          {enRevision && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Aprobar</p>
              {renglones.filter((r) => !r.aprobado).map((r) => {
                const incompleto = !r.serviceRate && (r.faltan ?? []).length > 0;
                return (
                  <label key={r.nombre} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${incompleto ? "border-dashed border-slate-200 text-slate-400" : "border-slate-200"}`}>
                    <input type="checkbox" disabled={incompleto} checked={elegidos.includes(r.nombre)} onChange={(e) => setElegidos(e.target.checked ? [...elegidos, r.nombre] : elegidos.filter((x) => x !== r.nombre))} />
                    <span className="flex-1">{r.nombre}</span>
                    <span className="text-right text-xs">
                      {incompleto ? "Faltan costos" : r.serviceRate ? `Se queda en ${pesos(r.precioActual)}` : `Se publica en ${pesos(r.total)}`}
                      {r.perdida != null && <b className="block text-red-700">Pierdes {pesos(r.perdida)}</b>}
                    </span>
                  </label>
                );
              })}
              <button
                type="button"
                className={`${primario} w-full`}
                disabled={ocupado || !porAprobar.length}
                onClick={() =>
                  setConfirmar({
                    titulo: "Aprobar paquete",
                    texto: porAprobar.map((r) => (r.serviceRate ? `${r.nombre}: se aprueba; el precio publicado de ${pesos(r.precioActual)} no cambia.` : `${r.nombre}: se publica un precio nuevo de ${pesos(r.total)}.`)).join("\n"),
                    perdida: pierdenAlAprobar.length ? pierdenAlAprobar.map((r) => `Pierdes ${pesos(r.perdida)} en ${r.nombre}.`).join("\n") : undefined,
                    accion: async (motivo) => {
                      const x = await aprobarHospitales(f.documentId, porAprobar.map((r) => r.nombre), motivo);
                      if (!x.ok) return x.error;
                      setHecho(x.data.publicados.length ? `Aprobado. Publicado: ${x.data.publicados.map((p) => `${p.hospital} ${pesos(p.precio)}`).join(", ")}.` : "Aprobado.");
                      return null;
                    },
                  })
                }
              >
                <Check className="h-4 w-4" /> Aprobar {porAprobar.length ? `(${porAprobar.length})` : ""}
              </button>
            </div>
          )}

          {enRevision && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <label htmlFor="motivo" className="text-xs font-semibold text-slate-500">Pedir cambios al cirujano</label>
              <textarea id="motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Qué debe cambiar" className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
              <button
                type="button"
                className={`${secundario} w-full`}
                disabled={ocupado || !motivo.trim()}
                onClick={() =>
                  setConfirmar({
                    titulo: "Pedir cambios",
                    texto: `El paquete regresa al cirujano con este motivo:\n«${motivo.trim()}»`,
                    accion: async () => {
                      const x = await pedirCambios(f.documentId, motivo.trim());
                      if (!x.ok) return x.error;
                      setF({ ...f, estado: "rechazado", motivoRechazo: motivo.trim() });
                      setHecho("Cambios pedidos al cirujano.");
                      return null;
                    },
                  })
                }
              >
                Pedir cambios
              </button>
            </div>
          )}

          {renglones.some((r) => r.serviceRate) && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500">Cambiar precio publicado</p>
              <p className="text-xs text-slate-500">Aparte de aprobar. Cambia lo que ve el paciente en ese hospital y queda en la bitácora.</p>
              {renglones.filter((r) => r.serviceRate).map((r) => (
                <div key={r.nombre} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm">
                  <span className="min-w-0 flex-1">{r.nombre} · hoy <b>{pesos(r.precioActual)}</b></span>
                  <input inputMode="numeric" value={nuevoPrecio[r.nombre] ?? ""} onChange={(e) => setNuevoPrecio({ ...nuevoPrecio, [r.nombre]: e.target.value.replace(/[^\d]/g, "") })} placeholder={r.precioPropuesto ? String(r.precioPropuesto) : "Nuevo precio"} className="h-10 w-32 rounded-xl border border-slate-200 px-3" />
                  <button
                    type="button"
                    className={secundario}
                    disabled={ocupado || !num(nuevoPrecio[r.nombre] ?? "")}
                    onClick={() => {
                      const precio = num(nuevoPrecio[r.nombre] ?? "")!;
                      const completos = !(r.faltan ?? []).length;
                      const pierde = completos && r.costo != null && precio < r.costo ? r.costo - precio : null;
                      setConfirmar({
                        titulo: "Cambiar precio publicado",
                        texto: `${r.nombre}: de ${pesos(r.precioActual)} a ${pesos(precio)}. El paciente verá el precio nuevo.${completos ? "" : " Faltan costos: no se puede calcular el margen."}`,
                        perdida: pierde != null ? `Pierdes ${pesos(pierde)} en ${r.nombre} con este precio.` : undefined,
                        accion: async (motivo) => {
                          const x = await cambiarPrecioPublicado(f.documentId, r.nombre, precio, motivo);
                          if (!x.ok) return x.error;
                          setHecho(`Precio de ${r.nombre}: ${pesos(x.data.de)} → ${pesos(x.data.a)}.`);
                          return null;
                        },
                      });
                    }}
                  >
                    <Pencil className="h-4 w-4" /> Cambiar
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {hecho && <p className="rounded-xl bg-[#F0FBFA] p-3 text-sm text-[#0b5f5a]" role="status">{hecho}</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

      <Dialog open={Boolean(confirmar)} onOpenChange={(o) => !o && setConfirmar(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmar?.titulo}</DialogTitle>
            <DialogDescription className="whitespace-pre-line">{confirmar?.texto}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <button type="button" className={secundario} onClick={() => setConfirmar(null)}>Cancelar</button>
            <button
              type="button"
              className={primario}
              disabled={ocupado}
              onClick={() => {
                const c = confirmar;
                setConfirmar(null);
                if (!c) return;
                if (c.perdida) {
                  setMotivoPerdida("");
                  setSegunda(c);
                } else correr(() => c.accion());
              }}
            >
              Confirmar
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(segunda)} onOpenChange={(o) => !o && setSegunda(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-700">Vas a perder dinero</DialogTitle>
            <DialogDescription className="whitespace-pre-line text-red-700">{segunda?.perdida}</DialogDescription>
          </DialogHeader>
          <label htmlFor="motivo-perdida" className="text-sm font-semibold text-[#102443]">
            Motivo (queda en la bitácora)
          </label>
          <textarea id="motivo-perdida" rows={3} value={motivoPerdida} onChange={(e) => setMotivoPerdida(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 text-base" placeholder="Por qué se acepta la pérdida" />
          <DialogFooter className="gap-2">
            <button type="button" className={secundario} onClick={() => setSegunda(null)}>Cancelar</button>
            <button
              type="button"
              className={`${boton} bg-red-600 text-white hover:bg-red-700`}
              disabled={ocupado || motivoPerdida.trim().length < 5}
              onClick={() => {
                const c = segunda;
                const m = motivoPerdida.trim();
                setSegunda(null);
                if (c) correr(() => c.accion(m));
              }}
            >
              Confirmar con pérdida
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Dato({ t, v }: { t: string; v: string }) {
  return (
    <div>
      <span className="block text-xs text-slate-500">{t}</span>
      <span className="text-[#102443]">{v}</span>
    </div>
  );
}

function RenglonHospital({ r, valores, onCambio, editable }: { r: Renglon; valores: Record<string, string>; onCambio: (k: string, v: string) => void; editable: boolean }) {
  const campo = (k: string, etiqueta: string) => (
    <label className="text-xs text-slate-600">
      {etiqueta}
      <input inputMode="numeric" disabled={!editable} value={valores[k] ?? ""} onChange={(e) => onCambio(k, e.target.value.replace(/[^\d.]/g, ""))} placeholder="Falta" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443] disabled:bg-slate-50" />
    </label>
  );
  const linea = (t: string, v: string, fuerte = false) => (
    <div className={`flex justify-between gap-3 py-1 ${fuerte ? "font-semibold text-[#102443]" : "text-slate-600"}`}>
      <span>{t}</span>
      <span>{v}</span>
    </div>
  );
  return (
    <article className={`${tarjeta} space-y-3`} aria-label={r.nombre}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#102443]">{r.nombre}</h3>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.aprobado ? "bg-[#E6FAF8] text-[#0b5f5a]" : (r.faltan ?? []).length ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
          {r.aprobado ? "Aprobado" : (r.faltan ?? []).length ? "Faltan costos" : "Completo"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {campo("hospital", "Hospital")}
        {campo("insumos", "Insumos")}
        {campo("otros", "Otros (opcional)")}
        {campo("precioPropuesto", r.serviceRate ? "Precio propuesto" : "Precio de Lymbika")}
      </div>
      <div className="rounded-xl bg-slate-50 p-3 text-sm">
        {linea("Honorarios del cirujano", pesos(r.honorarios))}
        {linea("Hospital", pesos(r.costos?.hospital))}
        {linea("Insumos", pesos(r.costos?.insumos))}
        {r.costos?.otros ? linea("Otros", pesos(r.costos.otros)) : null}
        {(r.equipo ?? []).map((e) =>
          e.participa === false
            ? linea(`${e.rol}`, "No participa")
            : e.participa === null
              ? linea(`${e.rol}`, "¿Participa? Falta")
              : linea(`${e.rol} (${e.porcentaje == null ? "% sin definir" : `${e.porcentaje} %`})`, pesos(e.monto)),
        )}
        <div className="mt-1 border-t border-slate-200 pt-1">{linea("Costo", (r.faltan ?? []).length ? `${pesos(r.costo)} + lo que falta` : pesos(r.costo), true)}</div>
        {linea("Precio actual", r.serviceRate ? pesos(r.precioActual) : "Sin precio publicado")}
        {linea("Precio propuesto", pesos(r.precioPropuesto))}
        {linea("Total que ve el paciente", pesos(r.total), true)}
        {linea("Margen", r.margen == null ? "—" : `${pesos(r.margen)} (${r.margenPct} %)`, true)}
      </div>
      {r.perdida != null && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">Pierdes {pesos(r.perdida)} en este hospital.</p>}
      {(r.faltan ?? []).length > 0 && <p className="text-xs text-amber-800">Faltan costos: {r.faltan!.join(", ")}.</p>}
      {r.aviso && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{r.aviso} Lo decide dirección.</p>}
    </article>
  );
}
