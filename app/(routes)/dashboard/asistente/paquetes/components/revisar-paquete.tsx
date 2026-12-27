"use client";

/**
 * Equipo y dirección revisan un paquete de cirugía (26-dic-2026, Dr. Parra).
 * - Lo financiero va por separado y lo decide Strapi (`ficha.permisos`): capturar costos,
 *   consultarlos, consultar márgenes, autorizar precios y publicar. Dirección tiene todo; a quien
 *   dirección autorice le toca capturar y consultar costos, sin márgenes. El resto del equipo ve
 *   hospitales, totales publicados y qué falta, sin montos internos.
 * - Un renglón por hospital: hospital, implantes, insumos, proveedores y otros, con vigencia y
 *   quién los actualizó. Ayudantes y anestesiólogo: % sobre honorarios (referencia 30/20/10 que
 *   dirección cambia) solo si participan; sin Sí ni No faltan («¿Participa?»), nunca $0.
 * - Rentabilidad: costos incompletos, costos vencidos, pérdida, margen insuficiente (solo con el
 *   mínimo que configure dirección) o rentable. Pérdida o margen insuficiente piden una segunda
 *   confirmación con motivo, al aprobar y al cambiar el precio publicado.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { aprobarHospitales, cambiarPermisoCostos, cambiarPrecioPublicado, guardarPaquete, guardarPorcentajes, pedirCambios } from "../acciones";
import { RENTABILIDAD_TEXTO, type Ficha, type Permisos, type Porcentajes, type Proveedor, type Renglon, type Rentabilidad } from "../tipos";

const pesos = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));
const ESTADO: Record<Ficha["estado"], string> = { borrador: "Borrador del cirujano", en_revision: "En revisión", aprobado: "Aprobado", rechazado: "Cambios pedidos al cirujano" };
const tarjeta = "rounded-2xl border border-slate-200 bg-white p-4";
const boton = "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const secundario = `${boton} border border-slate-200 bg-white text-[#102443] hover:bg-slate-50`;
const ROLES_PCT: Array<{ clave: keyof Porcentajes; rol: string }> = [
  { clave: "anestesiologo", rol: "Anestesiología" },
  { clave: "primerAyudante", rol: "Primer ayudante" },
  { clave: "segundoAyudante", rol: "Segundo ayudante" },
];
const FUENTE = { acuerdo: "acuerdo", plantilla: "esta cirugía", referencia: "referencia" } as const;
const num = (t: string) => (t.trim() === "" ? null : Number(t.replace(/[^\d.]/g, "")));
const txt = (n: number | null | undefined) => (n == null ? "" : String(n));
const SIN_PERMISOS: Permisos = { capturarCostos: false, verCostos: false, verMargen: false, autorizarPrecios: false, publicar: false };
const COLOR_RENTA: Record<Rentabilidad, string> = {
  rentable: "bg-[#E6FAF8] text-[#0b5f5a]",
  margen_insuficiente: "bg-amber-50 text-amber-800",
  perdida: "bg-red-50 text-red-700",
  costos_incompletos: "bg-slate-100 text-slate-600",
  costos_vencidos: "bg-amber-50 text-amber-800",
};

/** `riesgo`: si existe, después de «Confirmar» se pide una segunda confirmación con motivo. */
type Confirmar = { titulo: string; texto: string; riesgo?: { titulo: string; texto: string }; accion: (motivo?: string) => Promise<string | null> } | null;
type Valores = { hospital: string; implantes: string; insumos: string; otros: string; precioPropuesto: string; vigenteHasta: string; proveedores: Array<{ nombre: string; concepto: string; monto: string }> };

const valoresDe = (r: Renglon): Valores => ({
  hospital: txt(r.costos?.hospital),
  implantes: txt(r.costos?.implantes),
  insumos: txt(r.costos?.insumos),
  otros: txt(r.costos?.otros),
  precioPropuesto: txt(r.costos?.precioPropuesto),
  vigenteHasta: r.costos?.vigenteHasta ?? "",
  proveedores: (r.costos?.proveedores ?? []).map((p: Proveedor) => ({ nombre: p.nombre, concepto: p.concepto, monto: String(p.monto) })),
});

/** Riesgo de un renglón para la segunda confirmación (lo vuelve a validar Strapi). */
const riesgoDe = (r: Renglon) =>
  r.rentabilidad === "perdida" ? `Pierdes ${pesos(r.perdida)} en ${r.nombre}.` : r.rentabilidad === "margen_insuficiente" ? `Margen insuficiente en ${r.nombre}: ${pesos(r.margen)} (mínimo ${pesos(r.minimoExigido)}).` : null;

export default function RevisarPaquete({ ficha, autorizados }: { ficha: Ficha; autorizados: Array<{ id: number; nombre: string; email: string }> | null }) {
  const router = useRouter();
  const [f, setF] = useState(ficha);
  const p = f.permisos ?? SIN_PERMISOS;
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const [confirmar, setConfirmar] = useState<Confirmar>(null);
  const [segunda, setSegunda] = useState<Confirmar>(null);
  const [motivoRiesgo, setMotivoRiesgo] = useState("");
  const renglones = f.renglones ?? [];
  const enRevision = f.estado === "en_revision";

  const [costos, setCostos] = useState<Record<string, Valores>>(() => Object.fromEntries(renglones.map((r) => [r.nombre, valoresDe(r)])));
  const [insumos, setInsumos] = useState(f.equipoInsumos.join("\n"));
  const [pct, setPct] = useState<Record<keyof Porcentajes, string>>({
    primerAyudante: txt(f.porcentajes?.primerAyudante),
    segundoAyudante: txt(f.porcentajes?.segundoAyudante),
    anestesiologo: txt(f.porcentajes?.anestesiologo),
  });
  const [minimo, setMinimo] = useState({ pesos: txt(f.margenMinimo?.pesos), porcentaje: txt(f.margenMinimo?.porcentaje) });
  const aprobable = (r: Renglon) => !r.aprobado && !(r.faltan ?? []).length && !r.vencidos;
  const [elegidos, setElegidos] = useState<string[]>(renglones.filter(aprobable).map((r) => r.nombre));
  const [motivo, setMotivo] = useState("");
  const [nuevoPrecio, setNuevoPrecio] = useState<Record<string, string>>({});

  function correr(fn: () => Promise<string | null>) {
    setError(null);
    setHecho(null);
    empezar(async () => {
      const r = await fn();
      if (r) setError(r);
      router.refresh();
    });
  }

  function responderParticipa(clave: keyof Porcentajes, v: boolean) {
    correr(async () => {
      const r = await guardarPaquete(f.documentId, { participa: { [clave]: v } });
      if (!r.ok) return r.error;
      setF(r.data);
      return null;
    });
  }

  function guardarCostos() {
    correr(async () => {
      const cuerpo = Object.fromEntries(
        Object.entries(costos).map(([h, c]) => [
          h,
          {
            hospital: num(c.hospital),
            implantes: num(c.implantes),
            insumos: num(c.insumos),
            otros: num(c.otros),
            precioPropuesto: num(c.precioPropuesto),
            vigenteHasta: c.vigenteHasta || null,
            proveedores: c.proveedores.filter((x) => x.nombre.trim() && num(x.monto) != null).map((x) => ({ nombre: x.nombre.trim(), concepto: x.concepto.trim(), monto: num(x.monto) })),
          },
        ]),
      );
      const r = await guardarPaquete(f.documentId, { costos: cuerpo, equipoInsumos: insumos.split("\n").map((x) => x.trim()).filter(Boolean) });
      if (!r.ok) return r.error;
      setF(r.data);
      setElegidos((r.data.renglones ?? []).filter(aprobable).map((x) => x.nombre));
      setHecho("Costos guardados.");
      return null;
    });
  }

  function guardarCondiciones() {
    if (!f.cirugia) return;
    correr(async () => {
      const r = await guardarPorcentajes(f.cirugia!.slug, {
        primerAyudante: pct.primerAyudante === "" ? "referencia" : num(pct.primerAyudante),
        segundoAyudante: pct.segundoAyudante === "" ? "referencia" : num(pct.segundoAyudante),
        anestesiologo: pct.anestesiologo === "" ? "referencia" : num(pct.anestesiologo),
        margenMinimoPesos: num(minimo.pesos),
        margenMinimoPorcentaje: num(minimo.porcentaje),
      });
      if (!r.ok) return r.error;
      setHecho("Condiciones guardadas para esta cirugía.");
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
  const riesgosAlAprobar = porAprobar.map(riesgoDe).filter(Boolean) as string[];
  const sinRespuesta = ROLES_PCT.filter(({ clave }) => renglones[0]?.equipo?.find((e) => e.clave === clave)?.participa === null);
  const tituloRiesgo = (t: string) => (/^Pierdes/m.test(t) ? "Vas a perder dinero" : "Margen insuficiente");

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
        {p.verCostos && <Dato t="Honorarios del cirujano" v={pesos(f.honorarios)} />}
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

      {p.verCostos && (
        <section className={`${tarjeta} space-y-3`} aria-labelledby="pct">
          <h2 id="pct" className="text-sm font-semibold text-[#102443]">Condiciones de esta cirugía</h2>
          <p className="text-xs text-slate-500">% sobre los honorarios del cirujano, solo si ese integrante participa. Vacío = referencia (30 / 20 / 10 %). Lo cambia dirección según el acuerdo.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {ROLES_PCT.map(({ clave, rol }) => {
              const fuente = f.porcentajes?.fuente?.[clave];
              return (
                <label key={clave} className="text-xs text-slate-600">
                  {rol}
                  {fuente ? <span className="ml-1 text-slate-400">({FUENTE[fuente]})</span> : null}
                  <div className="mt-1 flex items-center gap-1">
                    <input inputMode="decimal" disabled={!p.verMargen} value={pct[clave]} onChange={(e) => setPct({ ...pct, [clave]: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Referencia" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443] disabled:bg-slate-50" />
                    <span className="text-slate-400">%</span>
                  </div>
                </label>
              );
            })}
          </div>
          {p.verMargen && (
            <>
              <p className="pt-1 text-xs font-semibold text-slate-500">Margen mínimo (vacío = sin mínimo)</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-slate-600">
                  En pesos
                  <input inputMode="numeric" value={minimo.pesos} onChange={(e) => setMinimo({ ...minimo, pesos: e.target.value.replace(/[^\d]/g, "") })} placeholder="Sin mínimo" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443]" />
                </label>
                <label className="text-xs text-slate-600">
                  En % del precio
                  <input inputMode="decimal" value={minimo.porcentaje} onChange={(e) => setMinimo({ ...minimo, porcentaje: e.target.value.replace(/[^\d.]/g, "") })} placeholder="Sin mínimo" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443]" />
                </label>
              </div>
              <button type="button" className={secundario} disabled={ocupado} onClick={guardarCondiciones}>Guardar condiciones</button>
            </>
          )}
        </section>
      )}

      <section className="space-y-3" aria-labelledby="hospitales">
        <h2 id="hospitales" className="px-1 text-sm font-semibold text-[#102443]">Un precio por hospital</h2>
        {!p.verCostos && <p className="px-1 text-xs text-slate-500">Los costos internos los capturan dirección y quien ella autorice.</p>}
        {renglones.map((r) =>
          p.verCostos ? (
            <RenglonHospital
              key={r.nombre}
              r={r}
              valores={costos[r.nombre] ?? valoresDe(r)}
              onCambio={(v) => setCostos({ ...costos, [r.nombre]: v })}
              editable={p.capturarCostos && enRevision && !r.aprobado}
              verMargen={p.verMargen}
            />
          ) : (
            <article key={r.nombre} className={`${tarjeta} flex items-center justify-between gap-3 text-sm`}>
              <span className="font-semibold text-[#102443]">{r.nombre}</span>
              <span className="text-right text-xs text-slate-500">
                {r.serviceRate ? <b className="text-[#102443]">{pesos(r.precioActual)}</b> : "Sin precio publicado"}
                {(r.faltan ?? []).length ? <span className="block text-amber-800">Faltan costos</span> : null}
              </span>
            </article>
          ),
        )}
        <div className={`${tarjeta} space-y-2`}>
          <label htmlFor="insumos" className="text-sm font-semibold text-[#102443]">Material e instrumental del paquete</label>
          <textarea id="insumos" rows={3} value={insumos} onChange={(e) => setInsumos(e.target.value)} disabled={!enRevision || !p.capturarCostos} className="w-full rounded-xl border border-slate-200 p-3 text-sm disabled:bg-slate-50" placeholder="Uno por línea" />
        </div>
        {enRevision && p.capturarCostos && <button type="button" className={`${primario} w-full`} disabled={ocupado} onClick={guardarCostos}>{ocupado ? "Guardando…" : "Guardar costos"}</button>}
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

      {(p.publicar || p.autorizarPrecios) && (
        <section className={`${tarjeta} space-y-4`} aria-labelledby="direccion">
          <h2 id="direccion" className="text-sm font-semibold text-[#102443]">Dirección</h2>

          {enRevision && p.publicar && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500">Aprobar y publicar</p>
              {renglones.filter((r) => !r.aprobado).map((r) => {
                const bloqueado = !r.serviceRate && ((r.faltan ?? []).length > 0 || Boolean(r.vencidos));
                return (
                  <label key={r.nombre} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${bloqueado ? "border-dashed border-slate-200 text-slate-400" : "border-slate-200"}`}>
                    <input type="checkbox" disabled={bloqueado} checked={elegidos.includes(r.nombre)} onChange={(e) => setElegidos(e.target.checked ? [...elegidos, r.nombre] : elegidos.filter((x) => x !== r.nombre))} />
                    <span className="flex-1">{r.nombre}</span>
                    <span className="text-right text-xs">
                      {r.vencidos ? "Costos vencidos" : (r.faltan ?? []).length && !r.serviceRate ? "Faltan costos" : r.serviceRate ? `Se queda en ${pesos(r.precioActual)}` : `Se publica en ${pesos(r.total)}`}
                      {r.rentabilidad === "perdida" && <b className="block text-red-700">Pierdes {pesos(r.perdida)}</b>}
                      {r.rentabilidad === "margen_insuficiente" && <b className="block text-amber-800">Margen insuficiente</b>}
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
                    riesgo: riesgosAlAprobar.length ? { titulo: tituloRiesgo(riesgosAlAprobar.join("\n")), texto: riesgosAlAprobar.join("\n") } : undefined,
                    accion: async (m) => {
                      const x = await aprobarHospitales(f.documentId, porAprobar.map((r) => r.nombre), m);
                      if (!x.ok) return x.error;
                      setHecho(x.data.publicados.length ? `Aprobado. Publicado: ${x.data.publicados.map((q) => `${q.hospital} ${pesos(q.precio)}`).join(", ")}.` : "Aprobado.");
                      return null;
                    },
                  })
                }
              >
                <Check className="h-4 w-4" /> Aprobar {porAprobar.length ? `(${porAprobar.length})` : ""}
              </button>
            </div>
          )}

          {enRevision && p.publicar && (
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

          {p.autorizarPrecios && renglones.some((r) => r.serviceRate) && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500">Cambiar precio publicado</p>
              <p className="text-xs text-slate-500">Aparte de aprobar. Cada cambio es una versión nueva; las cotizaciones ya emitidas conservan la suya.</p>
              {renglones.filter((r) => r.serviceRate).map((r) => (
                <div key={r.nombre} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm">
                  <span className="min-w-0 flex-1">
                    {r.nombre} · hoy <b>{pesos(r.precioActual)}</b>
                    {r.versionPrecio ? <span className="ml-1 text-xs text-slate-400">v{r.versionPrecio}</span> : null}
                  </span>
                  <input inputMode="numeric" value={nuevoPrecio[r.nombre] ?? ""} onChange={(e) => setNuevoPrecio({ ...nuevoPrecio, [r.nombre]: e.target.value.replace(/[^\d]/g, "") })} placeholder={r.precioPropuesto ? String(r.precioPropuesto) : "Nuevo precio"} className="h-10 w-32 rounded-xl border border-slate-200 px-3" />
                  <button
                    type="button"
                    className={secundario}
                    disabled={ocupado || !num(nuevoPrecio[r.nombre] ?? "")}
                    onClick={() => {
                      const precio = num(nuevoPrecio[r.nombre] ?? "")!;
                      const evaluable = !(r.faltan ?? []).length && !r.vencidos && r.costo != null;
                      const margen = evaluable ? precio - r.costo! : null;
                      const pctMin = f.margenMinimo?.porcentaje != null ? Math.ceil((precio * f.margenMinimo.porcentaje) / 100) : null;
                      const exigido = f.margenMinimo?.pesos == null && pctMin == null ? null : Math.max(f.margenMinimo?.pesos ?? 0, pctMin ?? 0);
                      const riesgo =
                        margen == null ? null : margen < 0 ? `Pierdes ${pesos(-margen)} en ${r.nombre} con este precio.` : exigido != null && margen < exigido ? `Margen insuficiente en ${r.nombre}: ${pesos(margen)} (mínimo ${pesos(exigido)}).` : null;
                      setConfirmar({
                        titulo: "Cambiar precio publicado",
                        texto: `${r.nombre}: de ${pesos(r.precioActual)} a ${pesos(precio)}. El paciente verá el precio nuevo; las cotizaciones emitidas no cambian.${evaluable ? "" : r.vencidos ? " Costos vencidos: no se puede calcular el margen." : " Faltan costos: no se puede calcular el margen."}`,
                        riesgo: riesgo ? { titulo: tituloRiesgo(riesgo), texto: riesgo } : undefined,
                        accion: async (m) => {
                          const x = await cambiarPrecioPublicado(f.documentId, r.nombre, precio, m);
                          if (!x.ok) return x.error;
                          setHecho(`Precio de ${r.nombre}: ${pesos(x.data.de)} → ${pesos(x.data.a)} (versión ${x.data.version}).`);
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

      {autorizados && <PermisosCostos inicial={autorizados} />}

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
                if (c.riesgo) {
                  setMotivoRiesgo("");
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
            <DialogTitle className="text-red-700">{segunda?.riesgo?.titulo}</DialogTitle>
            <DialogDescription className="whitespace-pre-line text-red-700">{segunda?.riesgo?.texto}</DialogDescription>
          </DialogHeader>
          <label htmlFor="motivo-riesgo" className="text-sm font-semibold text-[#102443]">
            Motivo (queda en la bitácora)
          </label>
          <textarea id="motivo-riesgo" rows={3} value={motivoRiesgo} onChange={(e) => setMotivoRiesgo(e.target.value)} className="w-full rounded-xl border border-slate-200 p-3 text-base" placeholder="Por qué se acepta" />
          <DialogFooter className="gap-2">
            <button type="button" className={secundario} onClick={() => setSegunda(null)}>Cancelar</button>
            <button
              type="button"
              className={`${boton} bg-red-600 text-white hover:bg-red-700`}
              disabled={ocupado || motivoRiesgo.trim().length < 5}
              onClick={() => {
                const c = segunda;
                const m = motivoRiesgo.trim();
                setSegunda(null);
                if (c) correr(() => c.accion(m));
              }}
            >
              Confirmar de todos modos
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

function RenglonHospital({ r, valores, onCambio, editable, verMargen }: { r: Renglon; valores: Valores; onCambio: (v: Valores) => void; editable: boolean; verMargen: boolean }) {
  const campo = (k: "hospital" | "implantes" | "insumos" | "otros" | "precioPropuesto", etiqueta: string, ayuda = "Falta") => (
    <label className="text-xs text-slate-600">
      {etiqueta}
      <input inputMode="numeric" disabled={!editable} value={valores[k]} onChange={(e) => onCambio({ ...valores, [k]: e.target.value.replace(/[^\d.]/g, "") })} placeholder={ayuda} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443] disabled:bg-slate-50" />
    </label>
  );
  const linea = (t: string, v: string, fuerte = false) => (
    <div className={`flex justify-between gap-3 py-1 ${fuerte ? "font-semibold text-[#102443]" : "text-slate-600"}`}>
      <span>{t}</span>
      <span>{v}</span>
    </div>
  );
  const proveedores = r.costos?.proveedores ?? [];
  return (
    <article className={`${tarjeta} space-y-3`} aria-label={r.nombre}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#102443]">{r.nombre}</h3>
        <span className="flex flex-wrap gap-1.5">
          {r.aprobado && <span className="rounded-full bg-[#E6FAF8] px-2.5 py-1 text-xs font-semibold text-[#0b5f5a]">Aprobado</span>}
          {r.rentabilidad && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${COLOR_RENTA[r.rentabilidad]}`}>{RENTABILIDAD_TEXTO[r.rentabilidad]}</span>}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {campo("hospital", "Hospital")}
        {campo("implantes", "Implantes", "0 si no lleva")}
        {campo("insumos", "Insumos")}
        {campo("otros", "Otros (opcional)", "Opcional")}
        {campo("precioPropuesto", r.serviceRate ? "Precio propuesto" : "Precio de Lymbika")}
        <label className="text-xs text-slate-600">
          Costos vigentes hasta
          <input type="date" disabled={!editable} value={valores.vigenteHasta} onChange={(e) => onCambio({ ...valores, vigenteHasta: e.target.value })} className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-[#102443] disabled:bg-slate-50" />
        </label>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-500">Proveedores (opcional)</p>
        {valores.proveedores.map((x, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_7rem_auto] gap-2">
            <input disabled={!editable} value={x.nombre} onChange={(e) => onCambio({ ...valores, proveedores: valores.proveedores.map((y, j) => (j === i ? { ...y, nombre: e.target.value } : y)) })} placeholder="Proveedor" className="h-10 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
            <input disabled={!editable} value={x.concepto} onChange={(e) => onCambio({ ...valores, proveedores: valores.proveedores.map((y, j) => (j === i ? { ...y, concepto: e.target.value } : y)) })} placeholder="Concepto" className="h-10 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
            <input disabled={!editable} inputMode="numeric" value={x.monto} onChange={(e) => onCambio({ ...valores, proveedores: valores.proveedores.map((y, j) => (j === i ? { ...y, monto: e.target.value.replace(/[^\d.]/g, "") } : y)) })} placeholder="Monto" className="h-10 rounded-xl border border-slate-200 px-3 text-sm disabled:bg-slate-50" />
            {editable && (
              <button type="button" aria-label="Quitar proveedor" className="grid h-10 w-10 place-items-center rounded-xl text-slate-400 hover:bg-slate-50" onClick={() => onCambio({ ...valores, proveedores: valores.proveedores.filter((_, j) => j !== i) })}>
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {editable && (
          <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-[#2459E8]" onClick={() => onCambio({ ...valores, proveedores: [...valores.proveedores, { nombre: "", concepto: "", monto: "" }] })}>
            <Plus className="h-3.5 w-3.5" /> Agregar proveedor
          </button>
        )}
      </div>
      <div className="rounded-xl bg-slate-50 p-3 text-sm">
        {linea("Honorarios del cirujano", pesos(r.honorarios))}
        {linea("Hospital", pesos(r.costos?.hospital))}
        {linea("Implantes", pesos(r.costos?.implantes))}
        {linea("Insumos", pesos(r.costos?.insumos))}
        {proveedores.map((x, i) => (
          <div key={i}>{linea(`${x.nombre}${x.concepto ? ` · ${x.concepto}` : ""}`, pesos(x.monto))}</div>
        ))}
        {r.costos?.otros ? linea("Otros", pesos(r.costos.otros)) : null}
        {(r.equipo ?? []).map((e) =>
          e.participa === false ? (
            <div key={e.clave}>{linea(e.rol, "No participa")}</div>
          ) : e.participa === null ? (
            <div key={e.clave}>{linea(e.rol, "¿Participa? Falta")}</div>
          ) : (
            <div key={e.clave}>{linea(`${e.rol} (${e.porcentaje == null ? "% sin definir" : `${e.porcentaje} %`}${e.fuente === "referencia" ? ", referencia" : ""})`, pesos(e.monto))}</div>
          ),
        )}
        <div className="mt-1 border-t border-slate-200 pt-1">{linea("Costo", (r.faltan ?? []).length ? `${pesos(r.costo)} + lo que falta` : pesos(r.costo), true)}</div>
        {linea("Precio actual", r.serviceRate ? pesos(r.precioActual) : "Sin precio publicado")}
        {linea("Precio propuesto", pesos(r.precioPropuesto))}
        {linea("Total que ve el paciente", pesos(r.total), true)}
        {verMargen && linea("Margen", r.margen == null ? "—" : `${pesos(r.margen)} (${r.margenPct} %)`, true)}
        {verMargen && r.minimoExigido != null && linea("Margen mínimo", pesos(r.minimoExigido))}
      </div>
      <p className="text-xs text-slate-500">
        {r.costos?.vigenteHasta ? `Vigentes hasta ${r.costos.vigenteHasta}` : "Sin vigencia"}
        {r.costos?.actualizadoPor ? ` · actualizó ${r.costos.actualizadoPor}${r.costos.actualizadoEn ? ` el ${r.costos.actualizadoEn.slice(0, 10)}` : ""}` : ""}
      </p>
      {verMargen && r.rentabilidad === "perdida" && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">Pierdes {pesos(r.perdida)} en este hospital.</p>}
      {verMargen && r.rentabilidad === "margen_insuficiente" && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Margen insuficiente: {pesos(r.margen)} (mínimo {pesos(r.minimoExigido)}).</p>
      )}
      {r.vencidos && <p className="text-xs font-semibold text-amber-800">Costos vencidos: actualízalos antes de aprobar.</p>}
      {(r.faltan ?? []).length > 0 && <p className="text-xs text-amber-800">Faltan costos: {r.faltan!.join(", ")}.</p>}
      {verMargen && r.aviso && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{r.aviso} Lo decide dirección.</p>}
    </article>
  );
}

/** Solo dirección: quién más captura y consulta costos (sin márgenes ni precios). */
function PermisosCostos({ inicial }: { inicial: Array<{ id: number; nombre: string; email: string }> }) {
  const [lista, setLista] = useState(inicial);
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const cambiar = (email: string, permitir: boolean) =>
    empezar(async () => {
      setError(null);
      const r = await cambiarPermisoCostos(email, permitir);
      if (!r.ok) return setError(r.error);
      setLista(permitir ? [...lista.filter((x) => x.id !== r.data.id), { id: r.data.id, nombre: r.data.nombre, email: r.data.email }] : lista.filter((x) => x.id !== r.data.id));
      setCorreo("");
    });
  return (
    <details className={`${tarjeta} text-sm`}>
      <summary className="cursor-pointer font-semibold text-[#102443]">Quién captura y consulta costos</summary>
      <p className="mt-2 text-xs text-slate-500">Además de dirección. No ven márgenes ni autorizan precios. Apagado por omisión; nadie se lo da desde su perfil.</p>
      <ul className="mt-2 divide-y divide-slate-100">
        {lista.map((u) => (
          <li key={u.id} className="flex items-center justify-between gap-2 py-2">
            <span>
              {u.nombre} <span className="text-xs text-slate-500">{u.email}</span>
            </span>
            <button type="button" className="text-xs font-semibold text-red-700" disabled={ocupado} onClick={() => cambiar(u.email, false)}>Quitar</button>
          </li>
        ))}
        {!lista.length && <li className="py-2 text-xs text-slate-500">Nadie más.</li>}
      </ul>
      <div className="mt-2 flex gap-2">
        <input value={correo} onChange={(e) => setCorreo(e.target.value)} inputMode="email" placeholder="Correo de la cuenta" className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
        <button type="button" className={secundario} disabled={ocupado || !correo.trim()} onClick={() => cambiar(correo, true)}>Autorizar</button>
      </div>
      {error && <p className="mt-2 text-xs text-red-700" role="alert">{error}</p>}
    </details>
  );
}
