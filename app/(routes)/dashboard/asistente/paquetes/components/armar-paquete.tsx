"use client";

/**
 * El cirujano arma su paquete en 5 pasos y un resumen (26-dic-2026, Dr. Parra): cirugía,
 * hospitales, lo que siempre pide, honorarios, equipo y, antes de «Enviar a Lymbika», todo junto. Parte de su precio ya publicado (no lo captura otra vez) o del
 * paquete de Lymbika. Lymbika agrega hospital, insumos y precio, y dirección aprueba antes de
 * publicar. El paciente solo ve el total: los honorarios nunca salen en la página.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, Info, Plus, Send, X } from "lucide-react";
import { crearPaquete, enviarPaquete, guardarPaquete } from "../acciones";
import type { Ficha, Opcion, Requisito } from "../tipos";

const PASOS = ["Cirugía", "Hospitales", "Lo que pides", "Honorarios", "Equipo", "Resumen"];
const ULTIMO = PASOS.length;
// Primer y segundo ayudante y anestesiólogo cuestan un porcentaje de tus honorarios que define dirección:
// el cirujano responde Sí o No en cada uno (sin respuesta nunca cuenta como $0).
const CON_COSTO = ["Primer ayudante", "Segundo ayudante", "Anestesiólogo"];
const ROLES = ["Instrumentista", "Circulante"];
const pesos = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));
const regla = (r: Requisito) => ("siempre" in r.regla ? "Siempre" : `Desde ${r.regla.edadMin} años · puedes pedirlo a cualquier edad`);
const ESTADO: Record<Ficha["estado"], string> = { borrador: "Borrador", en_revision: "En revisión de Lymbika y dirección", aprobado: "Aprobado", rechazado: "Con observaciones" };

const tarjeta = "rounded-2xl border border-slate-200 bg-white p-4";
const boton = "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const secundario = `${boton} border border-slate-200 bg-white text-[#102443] hover:bg-slate-50`;

export default function ArmarPaquete({ opciones, ficha: inicial, plantilla, pasoInicial = 1 }: { opciones: Opcion[]; ficha: Ficha | null; plantilla: Ficha | null; pasoInicial?: number }) {
  const router = useRouter();
  const [ficha, setFicha] = useState<Ficha | null>(inicial);
  const [paso, setPaso] = useState(inicial ? Math.min(Math.max(pasoInicial, 2), ULTIMO) : 1);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const editable = !ficha || ficha.estado === "borrador" || ficha.estado === "rechazado";

  // Paso 1
  const [cirugia, setCirugia] = useState(opciones[0]?.cirugia.slug ?? "");
  const op = opciones.find((o) => o.cirugia.slug === cirugia) ?? null;
  const suyos = op?.precios.filter((p) => p.suyo) ?? [];
  const deLymbika = op?.precios.filter((p) => p.deLymbika) ?? [];
  const [precio, setPrecio] = useState<string | null>(suyos[0]?.documentId ?? null);

  // Pasos 2–5 (lo de la ficha)
  const hospitalesPlantilla = plantilla?.hospitales.map((h) => h.nombre) ?? [];
  const [hospitales, setHospitales] = useState<string[]>(ficha?.hospitales.map((h) => h.nombre) ?? []);
  const base = plantilla?.requisitos ?? [];
  const [quitar, setQuitar] = useState<string[]>(ficha?.diferencias?.quitar ?? []);
  const [agregar, setAgregar] = useState<Array<{ nombre: string; edadMin: number | null }>>(
    (ficha?.diferencias?.agregar ?? []).map((r) => ({ nombre: r.nombre, edadMin: "edadMin" in r.regla ? r.regla.edadMin : null })),
  );
  const [nuevoReq, setNuevoReq] = useState("");
  const [honorarios, setHonorarios] = useState<string>(ficha?.honorarios != null ? String(ficha.honorarios) : "");
  const rolDe = (r: string) => (r === "Ayudante" ? "Primer ayudante" : r);
  const [equipo, setEquipo] = useState<string[]>(ficha?.equipoQuirurgico.filter((e) => !CON_COSTO.includes(rolDe(e.rol))).map((e) => e.rol) ?? []);
  const [participa, setParticipa] = useState<Record<string, boolean | null>>(() =>
    Object.fromEntries(
      CON_COSTO.map((r) => {
        const filas = (ficha?.equipoQuirurgico ?? []).filter((e) => rolDe(e.rol) === r);
        return [r, filas.some((e) => e.participa !== false) ? true : filas.length ? false : null];
      }),
    ),
  );
  const sinRespuesta = CON_COSTO.filter((r) => participa[r] == null);
  const [insumos, setInsumos] = useState<string>((ficha?.equipoInsumos ?? []).join("\n"));
  const [seguimiento, setSeguimiento] = useState<string>((ficha?.seguimiento ?? []).join("\n"));

  const lineas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

  function datosDelPaso(p: number): Record<string, unknown> {
    if (p === 2) return { hospitales: hospitales.map((nombre) => ({ nombre })) };
    if (p === 3) return { requisitos: { quitar, agregar: agregar.map((a) => ({ nombre: a.nombre, tipo: "estudio", edadMin: a.edadMin ?? undefined })) } };
    if (p === 4) return { honorarios: honorarios.trim() ? honorarios : null };
    if (p === 5)
      return {
        equipoQuirurgico: [...CON_COSTO.filter((r) => participa[r] != null).map((rol) => ({ rol, ...(participa[rol] ? {} : { participa: false }) })), ...equipo.map((rol) => ({ rol }))],
        equipoInsumos: lineas(insumos),
        seguimiento: lineas(seguimiento),
      };
    return {};
  }

  function siguiente() {
    setError(null);
    empezar(async () => {
      if (paso === 1) {
        const r = await crearPaquete({ cirugia, precio });
        if (!r.ok) return setError(r.error);
        router.push(`/dashboard/asistente/paquetes/${r.data.documentId}?paso=2`);
        return;
      }
      if (!ficha) return;
      if (editable) {
        const r = await guardarPaquete(ficha.documentId, datosDelPaso(paso));
        if (!r.ok) return setError(r.error);
        setFicha(r.data);
      }
      if (paso < ULTIMO) setPaso(paso + 1);
    });
  }

  function enviar() {
    if (!ficha) return;
    setError(null);
    empezar(async () => {
      const r = await enviarPaquete(ficha.documentId);
      if (!r.ok) return setError(r.error);
      setFicha({ ...ficha, estado: "en_revision", motivoRechazo: null });
    });
  }

  const titulo = ficha ? (ficha.publicado?.paquete ?? ficha.nombre ?? ficha.cirugia?.nombre ?? "Tu paquete") : "Arma tu paquete";

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-24">
      <header className="space-y-3 px-1">
        <p className="text-[13px] font-semibold text-slate-500">{ficha?.cirugia?.nombre ?? "Paquete de cirugía"}</p>
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight text-[#102443]">{titulo}</h1>
        {ficha && <span className="inline-flex rounded-full bg-[#E9F0FF] px-2.5 py-1 text-xs font-semibold text-[#2459E8]">{ESTADO[ficha.estado]}</span>}
        <ol className="flex gap-1.5" aria-label="Pasos">
          {PASOS.map((t, i) => (
            <li key={t} className="flex-1">
              <span className={`block h-1.5 rounded-full ${i + 1 <= paso ? "bg-[#2459E8]" : "bg-slate-200"}`} />
              <span className={`mt-1 hidden truncate text-[11px] sm:block ${i + 1 === paso ? "font-semibold text-[#102443]" : "text-slate-400"}`}>{i + 1}. {t}</span>
            </li>
          ))}
        </ol>
        <p className="text-xs font-semibold text-[#102443] sm:hidden">Paso {paso} de {PASOS.length} · {PASOS[paso - 1]}</p>
      </header>

      {ficha?.motivoRechazo && ficha.estado === "rechazado" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Dirección pidió cambios: {ficha.motivoRechazo}</p>}

      {paso === 1 && (
        <section className="space-y-4">
          <div className={tarjeta}>
            <label className="text-sm font-semibold text-[#102443]" htmlFor="cirugia">¿Qué cirugía?</label>
            <select id="cirugia" value={cirugia} onChange={(e) => { setCirugia(e.target.value); setPrecio(opciones.find((o) => o.cirugia.slug === e.target.value)?.precios.find((p) => p.suyo)?.documentId ?? null); }} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">
              {opciones.map((o) => (
                <option key={o.cirugia.slug} value={o.cirugia.slug}>{o.cirugia.plantilla}</option>
              ))}
            </select>
          </div>
          <div className={`${tarjeta} space-y-2`}>
            <p className="text-sm font-semibold text-[#102443]">¿De dónde partes?</p>
            {suyos.map((p) => (
              <label key={p.documentId} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${precio === p.documentId ? "border-[#2459E8] bg-[#F3F7FF]" : "border-slate-200"}`}>
                <input type="radio" name="precio" checked={precio === p.documentId} onChange={() => setPrecio(p.documentId)} className="mt-1" />
                <span className="min-w-0">
                  <b className="block text-sm text-[#102443]">Tu precio publicado · {pesos(p.precio)}</b>
                  <span className="block text-xs text-slate-500">{p.paquete ?? "Sin nombre de paquete"}{p.ficha ? " · ya tiene ficha: la abrimos" : ""}</span>
                </span>
              </label>
            ))}
            <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${precio === null ? "border-[#2459E8] bg-[#F3F7FF]" : "border-slate-200"}`}>
              <input type="radio" name="precio" checked={precio === null} onChange={() => setPrecio(null)} className="mt-1" />
              <span className="min-w-0">
                <b className="block text-sm text-[#102443]">Partir del paquete de Lymbika</b>
                <span className="block text-xs text-slate-500">
                  Paquete nuevo con la plantilla de Lymbika{deLymbika[0]?.precio ? ` (hoy ${pesos(deLymbika[0].precio)})` : ""}. No se publica hasta que dirección lo apruebe.
                </span>
              </span>
            </label>
          </div>
        </section>
      )}

      {paso === 2 && (
        <section className={`${tarjeta} space-y-2`}>
          <p className="text-sm font-semibold text-[#102443]">¿En qué hospitales operas esta cirugía?</p>
          {[...new Set([...hospitalesPlantilla, ...hospitales])].map((h) => {
            const marcado = hospitales.includes(h);
            const prop = ficha?.hospitales.find((x) => x.nombre === h);
            return (
              <button key={h} type="button" disabled={!editable} onClick={() => setHospitales(marcado ? hospitales.filter((x) => x !== h) : [...hospitales, h])} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left ${marcado ? "border-[#2459E8] bg-[#F3F7FF]" : "border-slate-200"}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${marcado ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-300"}`}>{marcado && <Check className="h-3.5 w-3.5" />}</span>
                <span className="flex-1 text-sm text-[#102443]">{h}</span>
                {marcado && <span className="text-[11px] text-slate-500">{prop?.estado === "confirmado" ? "Confirmado" : "Por confirmar"}</span>}
              </button>
            );
          })}
          <p className="flex gap-2 pt-1 text-xs text-slate-500"><Info className="h-4 w-4 shrink-0" /> Lymbika confirma el hospital y su costo. Cada hospital tiene sus formatos; los que aún no están autorizados saldrán como «Falta formato».</p>
        </section>
      )}

      {paso === 3 && (
        <section className={`${tarjeta} space-y-3`}>
          <p className="text-sm font-semibold text-[#102443]">Lo que siempre pides antes de operar</p>
          <ul className="space-y-2">
            {base.map((r) => {
              const activo = !quitar.includes(r.clave);
              return (
                <li key={r.clave} className={`rounded-xl border p-3 ${activo ? "border-slate-200" : "border-dashed border-slate-200 opacity-60"}`}>
                  <div className="flex items-start gap-3">
                    <button type="button" disabled={!editable} aria-label={activo ? `Quitar ${r.nombre}` : `Volver a pedir ${r.nombre}`} onClick={() => setQuitar(activo ? [...quitar, r.clave] : quitar.filter((c) => c !== r.clave))} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${activo ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-300"}`}>
                      {activo && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <span className="min-w-0">
                      <b className="block text-sm text-[#102443]">{r.nombre}</b>
                      <span className="block text-xs text-slate-500">{regla(r)}</span>
                      {r.tipo === "protocolo" && !(r.contenido && r.contenido.length) && <span className="mt-1 block text-xs font-medium text-amber-700">Contenido pendiente de dirección médica</span>}
                    </span>
                  </div>
                </li>
              );
            })}
            {agregar.map((a, i) => (
              <li key={a.nombre} className="flex items-center gap-3 rounded-xl border border-[#00B7AD]/40 bg-[#F0FBFA] p-3">
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-[#102443]">{a.nombre}</b>
                  <span className="block text-xs text-slate-500">Lo agregaste tú · {a.edadMin ? `desde ${a.edadMin} años` : "siempre"}</span>
                </span>
                {editable && <button type="button" aria-label={`Quitar ${a.nombre}`} onClick={() => setAgregar(agregar.filter((_, j) => j !== i))} className="p-1 text-slate-400"><X className="h-4 w-4" /></button>}
              </li>
            ))}
          </ul>
          {editable && (
            <div className="flex gap-2">
              <input value={nuevoReq} onChange={(e) => setNuevoReq(e.target.value)} placeholder="Agregar estudio o valoración" className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" />
              <button type="button" className={secundario} disabled={!nuevoReq.trim()} onClick={() => { setAgregar([...agregar, { nombre: nuevoReq.trim(), edadMin: null }]); setNuevoReq(""); }}><Plus className="h-4 w-4" /> Agregar</button>
            </div>
          )}
          <p className="text-xs text-slate-500">La lista base es la misma para todos los hospitales y médicos de esta cirugía; tu paquete solo guarda lo que cambias.</p>
        </section>
      )}

      {paso === 4 && (
        <section className={`${tarjeta} space-y-3`}>
          <p className="rounded-xl bg-[#F0FBFA] p-3 text-sm font-semibold text-[#0b5f5a]">Tú pones tus honorarios; Lymbika suma lo demás.</p>
          <label htmlFor="honorarios" className="text-sm font-semibold text-[#102443]">Tus honorarios</label>
          <div className="flex items-center gap-2">
            <span className="text-lg text-slate-400">$</span>
            <input id="honorarios" inputMode="numeric" disabled={!editable} value={honorarios} onChange={(e) => setHonorarios(e.target.value.replace(/[^\d.]/g, ""))} placeholder="0" className="h-12 w-full rounded-xl border border-slate-200 px-3 text-lg font-semibold text-[#102443]" />
          </div>
          <p className="flex gap-2 text-xs text-slate-500"><Info className="h-4 w-4 shrink-0" /> El paciente solo ve el total del paquete. Tus honorarios no salen en la página.</p>
          <p className="text-xs text-slate-500">Lymbika suma hospital, insumos, ayudantes y anestesiólogo de cada hospital. Hay un precio por hospital.</p>
          {ficha?.renglones?.some((r) => r.precioActual != null) && (
            <ul className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              {ficha.renglones.filter((r) => r.precioActual != null).map((r) => (
                <li key={r.nombre}>Precio publicado en {r.nombre}: <b className="text-[#102443]">{pesos(r.precioActual)}</b></li>
              ))}
              <li>No cambia con lo que captures aquí; si no alcanza, lo decide dirección.</li>
            </ul>
          )}
        </section>
      )}

      {paso === 5 && (
        <section className="space-y-4">
          <div className={`${tarjeta} space-y-2`}>
            <p className="text-sm font-semibold text-[#102443]">Tu equipo quirúrgico</p>
            <p className="text-xs text-slate-500">Lymbika pone su costo. Responde en cada uno: sin respuesta no se puede enviar.</p>
            <ul className="divide-y divide-slate-100">
              {CON_COSTO.map((r) => (
                <li key={r} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 text-sm text-[#102443]">
                    {r}
                    {participa[r] == null && <span className="block text-xs font-semibold text-amber-700">¿Participa?</span>}
                  </span>
                  {([true, false] as const).map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      disabled={!editable}
                      aria-pressed={participa[r] === v}
                      onClick={() => setParticipa({ ...participa, [r]: v })}
                      className={`h-10 min-w-14 rounded-full border px-4 text-sm font-semibold ${participa[r] === v ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-200 text-[#102443]"}`}
                    >
                      {v ? "Sí" : "No"}
                    </button>
                  ))}
                </li>
              ))}
            </ul>
            <p className="pt-1 text-xs text-slate-500">También:</p>
            <div className="flex flex-wrap gap-2">
              {ROLES.map((r) => {
                const on = equipo.includes(r);
                return (
                  <button key={r} type="button" disabled={!editable} onClick={() => setEquipo(on ? equipo.filter((x) => x !== r) : [...equipo, r])} className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-200 text-[#102443]"}`}>
                    {r}
                  </button>
                );
              })}
            </div>
          </div>
          <div className={`${tarjeta} space-y-2`}>
            <label htmlFor="insumos" className="text-sm font-semibold text-[#102443]">Equipo e insumos que necesitas</label>
            <textarea id="insumos" rows={3} disabled={!editable} value={insumos} onChange={(e) => setInsumos(e.target.value)} placeholder="Uno por línea" className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
            <p className="text-xs text-slate-500">Lymbika les pone costo con el hospital.</p>
          </div>
          <div className={`${tarjeta} space-y-2`}>
            <label htmlFor="seguimiento" className="text-sm font-semibold text-[#102443]">Seguimiento después de operar</label>
            <textarea id="seguimiento" rows={3} disabled={!editable} value={seguimiento} onChange={(e) => setSeguimiento(e.target.value)} placeholder="Uno por línea" className="w-full rounded-xl border border-slate-200 p-3 text-sm" />
          </div>
        </section>
      )}

      {paso === ULTIMO && ficha && (
        <section className="space-y-3" aria-label="Resumen">
          <div className={`${tarjeta} space-y-3`}>
            <p className="text-sm font-semibold text-[#102443]">Revisa antes de enviar</p>
            <Fila titulo="Cirugía" valor={titulo} />
            <Fila titulo="Hospitales" valor={ficha.hospitales.map((h) => h.nombre).join(", ") || "—"} />
            <Fila
              titulo="Lo que pides"
              valor={[...base.filter((r) => !(ficha.diferencias?.quitar ?? []).includes(r.clave)).map((r) => r.nombre), ...(ficha.diferencias?.agregar ?? []).map((r) => `${r.nombre} (agregado)`)].join(", ") || "—"}
            />
            {(ficha.diferencias?.quitar ?? []).length > 0 && <Fila titulo="Quitaste" valor={base.filter((r) => ficha.diferencias!.quitar!.includes(r.clave)).map((r) => r.nombre).join(", ")} />}
            <Fila titulo="Tus honorarios" valor={pesos(ficha.honorarios)} />
            <Fila titulo="Equipo quirúrgico" valor={ficha.equipoQuirurgico.map((e) => (e.participa === false ? `${e.rol}: no` : e.rol)).join(", ") || "—"} />
            <Fila titulo="Equipo e insumos" valor={ficha.equipoInsumos.join(", ") || "—"} />
            <Fila titulo="Seguimiento" valor={ficha.seguimiento.join(", ") || "—"} />
            <Fila titulo="Documentos" valor={ficha.documentos.map((d) => d.nombre).join(", ")} />
          </div>
          <div className={`${tarjeta} space-y-2`}>
            <p className="text-sm font-semibold text-[#102443]">Precio por hospital</p>
            <ul className="divide-y divide-slate-100">
              {(ficha.renglones ?? []).map((r) => (
                <li key={r.nombre} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-[#102443]">{r.nombre}</span>
                  <span className="text-right text-xs text-slate-500">{r.aprobado ? <b className="text-[#0b5f5a]">Aprobado · {pesos(r.total)}</b> : r.precioActual != null ? `Publicado hoy ${pesos(r.precioActual)}` : "Lo calcula Lymbika"}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-500">Lymbika suma lo demás y dirección aprueba cada hospital. El paciente solo ve el total.</p>
          </div>
          {ficha.estado === "en_revision" && (
            <p className="flex gap-2 rounded-xl bg-[#F0FBFA] p-3 text-sm text-[#0b5f5a]"><Check className="h-4 w-4 shrink-0" /> Enviado. Lymbika pone los costos de cada hospital y dirección lo aprueba antes de publicarlo.</p>
          )}
          {ficha.estado === "aprobado" && <p className="flex gap-2 rounded-xl bg-[#F0FBFA] p-3 text-sm text-[#0b5f5a]"><Check className="h-4 w-4 shrink-0" /> Aprobado por dirección.</p>}
        </section>
      )}

      {paso === 5 && editable && sinRespuesta.length > 0 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Responde Sí o No: {sinRespuesta.join(", ").toLowerCase()}.</p>}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto flex max-w-xl gap-2">
          {paso > 1 && (
            <button type="button" className={secundario} onClick={() => setPaso(paso - 1)} disabled={ocupado || (paso === 2 && Boolean(ficha))}>
              <ChevronLeft className="h-4 w-4" /> Atrás
            </button>
          )}
          {paso < ULTIMO ? (
            <button type="button" className={`${primario} flex-1`} onClick={siguiente} disabled={ocupado || (paso === 1 && !cirugia) || (paso === 2 && editable && !hospitales.length) || (paso === 5 && editable && sinRespuesta.length > 0)}>
              {ocupado ? "Guardando…" : "Siguiente"}
            </button>
          ) : editable ? (
            <button type="button" className={`${primario} flex-1`} onClick={enviar} disabled={ocupado}>
              <Send className="h-4 w-4" /> {ocupado ? "Enviando…" : "Enviar a Lymbika"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Fila({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-2 text-sm">
      <span className="text-slate-500">{titulo}</span>
      <span className="text-[#102443]">{valor}</span>
    </div>
  );
}
