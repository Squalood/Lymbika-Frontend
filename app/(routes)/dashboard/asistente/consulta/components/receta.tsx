"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ChevronDown, Minus, Plus, Search, Star, Trash2 } from "lucide-react";
import AvatarAsistente from "./avatar-asistente";
import AlergiasReceta from "./alergias-receta";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPrice } from "@/lib/format-price";
import { buscarProductos, revisarAlergias } from "../acciones";
import { chocaConAlergia, habitualesPara, propiasPara } from "../opciones";
import type { ConflictoAlergia, Consulta, LineaReceta, ProductoReceta, RecetasDeDiagnostico } from "../tipos";

// Lo que más se teclea, a un toque. El doctor puede escribir otra cosa en «Más».
const FRECUENCIAS = ["cada 6 horas", "cada 8 horas", "cada 12 horas", "cada 24 horas"];
const DURACIONES = ["3 días", "5 días", "7 días", "10 días"];
const VIAS = ["oral", "tópica", "intramuscular", "inhalada"];

const VACIA: LineaReceta = { producto: null, nombre: "", presentacion: null, dosis: null, via: null, frecuencia: null, duracion: null, cantidad: 1, indicaciones: null };

const corta = (t: string) => t.replace("cada ", "c/").replace(" horas", " h");

/**
 * Receta rápida (dic-2026, Dr. Parra: «sigue siendo difícil buscar rápido un
 * medicamento y hacer una receta»):
 * - «Tus frecuentes»: lo que este doctor más receta, con la pauta de la última
 *   vez, en un toque (sale de sus propias recetas; no sugiere nada nuevo).
 * - «Para <diagnóstico>»: lo que él ya recetó para ese diagnóstico, con su pauta, y
 *   si no, opciones habituales de primera línea que solo abren la búsqueda (la
 *   presentación y la dosis las pone él). Las alergias se revisan por sustancia en Strapi
 *   (`alergias-receta.tsx`); el aviso en las sugerencias es solo por nombre, antes de elegir producto.
 * - Buscador grande con teclado: flechas para moverse, Enter agrega el marcado;
 *   si no está en el catálogo, Enter lo agrega escrito a mano.
 * - Cada medicamento en un renglón: frecuencia, duración y cajas a un toque;
 *   presentación, vía, dosis e indicaciones en «Más».
 * La existencia y el precio salen de la farmacia elegida; lo que hay va primero.
 */
export default function Receta({
  consulta,
  farmacia,
  frecuentes = [],
  porDiagnostico = [],
  especialidad = null,
  onCambiar,
}: {
  consulta: Consulta;
  farmacia: string | null;
  frecuentes?: Array<LineaReceta & { veces: number }>;
  porDiagnostico?: RecetasDeDiagnostico[];
  /** La del membrete: el especialista ve primero los habituales de su especialidad. */
  especialidad?: string | null;
  onCambiar: (cambios: Partial<Consulta>) => void;
}) {
  const lineas = consulta.receta ?? [];
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<ProductoReceta[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [precios, setPrecios] = useState<Record<string, ProductoReceta>>({});
  const caja = useRef<HTMLInputElement>(null);
  // Alergias por sustancia: Strapi compara cada línea con lo anotado (sal, composición, principios activos).
  const [alergiasRevision, setAlergiasRevision] = useState<{ clave: string; data: ConflictoAlergia[] | null; error: string | null }>({ clave: "", data: null, error: null });
  const claveAlergias = JSON.stringify([consulta.alergias ?? "", lineas.map((l) => [l.producto, l.nombre, l.alergia?.huella ?? null, l.alergia?.motivo ?? null])]);
  useEffect(() => {
    if (!consulta.alergias?.trim() || !lineas.length) return;
    let vigente = true;
    const t = setTimeout(async () => {
      const r = await revisarAlergias(consulta.alergias ?? null, lineas);
      if (vigente) setAlergiasRevision({ clave: claveAlergias, data: r.ok ? r.data : null, error: r.ok ? null : r.error });
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
    // claveAlergias resume alergias y líneas: no repetir por cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveAlergias]);
  const revision = alergiasRevision.clave === claveAlergias ? alergiasRevision : { data: null, error: null };
  const conflictoDe = (i: number) => revision.data?.find((c) => c.indice === i && c.estado === "conflicto" && !c.confirmado);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) {
      setResultados([]);
      return;
    }
    let vigente = true;
    const timer = setTimeout(async () => {
      setBuscando(true);
      const r = await buscarProductos(t, farmacia);
      if (!vigente) return;
      setBuscando(false);
      setResultados(r.ok ? r.data : []);
      setMarcado(0);
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [q, farmacia]);

  const poner = (nuevas: LineaReceta[]) => onCambiar({ receta: nuevas });
  const editar = (i: number, cambios: Partial<LineaReceta>) => poner(lineas.map((l, j) => (j === i ? { ...l, ...cambios } : l)));
  const yaEsta = (nombre: string) => lineas.some((l) => l.nombre.trim().toLowerCase() === nombre.trim().toLowerCase());

  function limpiarBusqueda() {
    setQ("");
    setResultados([]);
    caja.current?.focus();
  }

  function agregarProducto(p: ProductoReceta) {
    setPrecios((x) => ({ ...x, [p.documentId]: p }));
    poner([...lineas, { ...VACIA, producto: p.documentId, nombre: p.nombre, presentacion: p.presentacion }]);
    limpiarBusqueda();
  }

  function agregarEscrito() {
    const nombre = q.trim();
    if (nombre.length < 2) return;
    poner([...lineas, { ...VACIA, nombre }]);
    setAbierta(lineas.length);
    limpiarBusqueda();
  }

  function agregarFrecuente(f: LineaReceta & { veces: number }) {
    if (yaEsta(f.nombre)) return;
    poner([...lineas, { ...VACIA, producto: f.producto, nombre: f.nombre, presentacion: f.presentacion, dosis: f.dosis, via: f.via, frecuencia: f.frecuencia, duracion: f.duracion, cantidad: f.cantidad || 1, indicaciones: f.indicaciones }]);
  }

  function alTeclear(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && resultados.length) {
      e.preventDefault();
      setMarcado((m) => (m + 1) % resultados.length);
    } else if (e.key === "ArrowUp" && resultados.length) {
      e.preventDefault();
      setMarcado((m) => (m - 1 + resultados.length) % resultados.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (resultados[marcado]) agregarProducto(resultados[marcado]);
      else if (!buscando) agregarEscrito();
    } else if (e.key === "Escape") {
      limpiarBusqueda();
    }
  }

  const total = lineas.reduce((s, l) => s + (l.producto && precios[l.producto]?.precio ? Number(precios[l.producto].precio) * l.cantidad : 0), 0);
  // Sugerencias por diagnóstico (Dr. Parra: «sí quiero que sugiera»): primero lo que él ya
  // recetó para ese diagnóstico, con su pauta; si no hay, los habituales, que solo buscan.
  const dx = consulta.diagnostico?.trim() ?? "";
  const propias = [...new Map(propiasPara(dx, porDiagnostico).flatMap((g) => g.lineas).map((l) => [l.nombre.trim().toLowerCase(), l])).values()].filter((l) => !yaEsta(l.nombre)).slice(0, 8);
  const habituales = habitualesPara(dx, especialidad).filter((n) => !lineas.some((l) => l.nombre.toLowerCase().includes(n.toLowerCase())) && !propias.some((l) => l.nombre.toLowerCase().includes(n.toLowerCase())));
  const sinAgregar = frecuentes.filter((f) => !yaEsta(f.nombre) && !propias.some((p) => p.nombre === f.nombre));
  const alergia = (nombre: string) => chocaConAlergia(consulta.alergias, nombre);
  const buscarHabitual = (n: string) => {
    if (alergia(n)) toast.warning(`Ojo: el paciente tiene alergia anotada (${consulta.alergias}).`);
    setQ(n);
    caja.current?.focus();
  };

  return (
    <div className="space-y-4">
      {/* Buscador grande: lo primero que se toca. */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[color:var(--tema,#0E9AA7)]" aria-hidden />
        <Input
          ref={caja}
          value={q}
          autoFocus={lineas.length === 0}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={alTeclear}
          role="combobox"
          aria-expanded={resultados.length > 0}
          aria-controls="resultados-receta"
          aria-label="Buscar medicamento"
          placeholder="Escribe el medicamento, la sal o para qué es…"
          className="h-14 rounded-2xl border-2 border-[#DCE6FA] pl-12 text-lg focus-visible:border-[color:var(--tema,#0E9AA7)] focus-visible:ring-0"
        />
        {q.trim().length >= 2 && (
          <div id="resultados-receta" role="listbox" className="absolute z-20 mt-1 max-h-96 w-full overflow-auto rounded-2xl border bg-background shadow-xl">
            {buscando && resultados.length === 0 && <p className="px-4 py-3 text-sm text-muted-foreground">Buscando…</p>}
            {resultados.map((p, i) => (
              <button
                key={p.documentId}
                type="button"
                role="option"
                aria-selected={i === marcado}
                onMouseEnter={() => setMarcado(i)}
                onClick={() => agregarProducto(p)}
                className={`flex w-full items-center justify-between gap-3 border-b px-4 py-3 text-left last:border-0 ${i === marcado ? "bg-[color-mix(in_srgb,var(--tema,#0E9AA7)_10%,white)]" : ""}`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{p.nombre}</span>
                  <span className="block truncate text-xs text-muted-foreground">{[p.sal, p.presentacion, p.conReceta ? "con receta" : null].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  {p.precio ? <span className="block font-semibold">{formatPrice(Number(p.precio))}</span> : null}
                  <span className={`inline-block rounded-full px-2 py-0.5 font-bold ${p.existencia > 0 ? "bg-[#D7F53B] text-navy" : "bg-amber-100 text-amber-800"}`}>{p.existencia > 0 ? `Hay ${p.existencia}` : "Sin existencia"}</span>
                </span>
              </button>
            ))}
            {!buscando && (
              <button type="button" onClick={agregarEscrito} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-[color:var(--tema,#0E9AA7)] hover:bg-slate-50">
                <Plus className="h-4 w-4" aria-hidden /> Agregar «{q.trim()}» escrito a mano
              </button>
            )}
          </div>
        )}
        <p className="mt-1.5 text-xs text-muted-foreground">Enter agrega el primero · ↑ ↓ para elegir otro</p>
      </div>

      {(propias.length > 0 || habituales.length > 0) && (
        <div className="space-y-2 rounded-2xl bg-[color-mix(in_srgb,var(--tema,#0E9AA7)_8%,white)] p-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
            <AvatarAsistente tam={24} /> Para {dx.length > 40 ? `${dx.slice(0, 40)}…` : dx}
          </p>
          {propias.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs text-slate-500">Lo que sueles recetar · un toque y queda con tu pauta</p>
              <div className="flex flex-wrap gap-2">
                {propias.map((f) => (
                  <button key={f.nombre} type="button" onClick={() => agregarFrecuente(f)} className={`rounded-full bg-white px-3.5 py-2 text-left text-sm shadow-sm ring-1 transition active:scale-[0.97] ${alergia(f.nombre) ? "ring-red-400" : "ring-[#DCE6FA] hover:ring-[color:var(--tema,#0E9AA7)]"}`}>
                    {alergia(f.nombre) && <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-red-600" aria-label="Choca con la alergia anotada" />}
                    <b className="text-navy">{f.nombre}</b>
                    {(f.frecuencia || f.duracion) && <span className="text-slate-500"> · {[f.frecuencia && corta(f.frecuencia), f.duracion].filter(Boolean).join(" · ")}</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          {habituales.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs text-slate-500">{propias.length ? "Otras opciones habituales" : "Opciones habituales"} · tócala, elige la presentación y pon tu dosis</p>
              <div className="flex flex-wrap gap-2">
                {habituales.map((n) => (
                  <button key={n} type="button" onClick={() => buscarHabitual(n)} className={`rounded-full border border-dashed bg-white/70 px-3 py-1.5 text-sm text-navy transition hover:border-[color:var(--tema,#0E9AA7)] ${alergia(n) ? "border-red-400 text-red-700" : "border-slate-300"}`}>
                    {alergia(n) && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-label="Choca con la alergia anotada" />}
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {!dx && lineas.length === 0 && <p className="text-xs text-muted-foreground">Pon el diagnóstico en Consulta y aquí te sugiero qué recetar.</p>}

      {sinAgregar.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <Star className="h-3.5 w-3.5 text-[color:var(--tema,#0E9AA7)]" aria-hidden /> Tus frecuentes · un toque y queda con tu pauta
          </p>
          <div className="flex flex-wrap gap-2">
            {sinAgregar.map((f) => (
              <button
                key={f.nombre}
                type="button"
                onClick={() => agregarFrecuente(f)}
                className="rounded-full bg-white px-3.5 py-2 text-left text-sm shadow-sm ring-1 ring-[#DCE6FA] transition hover:ring-[color:var(--tema,#0E9AA7)] active:scale-[0.97]"
              >
                <b className="text-navy">{f.nombre}</b>
                {(f.frecuencia || f.duracion) && <span className="text-slate-500"> · {[f.frecuencia && corta(f.frecuencia), f.duracion].filter(Boolean).join(" · ")}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {lineas.length === 0 && <p className="rounded-2xl border border-dashed p-4 text-center text-sm text-muted-foreground">Busca arriba o toca uno de tus frecuentes.</p>}

      <AlergiasReceta alergias={consulta.alergias ?? null} lineas={lineas} resultado={revision.data} error={revision.error} onPoner={poner} />

      <ol className="space-y-2.5">
        <AnimatePresence initial={false}>
          {lineas.map((l, i) => {
            const p = l.producto ? precios[l.producto] : undefined;
            const mas = abierta === i;
            return (
              <motion.li key={i} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className={`rounded-2xl border bg-background p-3 shadow-sm ${conflictoDe(i) ? "border-red-300 ring-1 ring-red-200" : ""}`}>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--tema,#0E9AA7)] text-xs font-bold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">
                      {conflictoDe(i) && <AlertTriangle className="mr-1 inline h-4 w-4 text-red-600" aria-label="Choca con la alergia anotada" />}
                      {l.nombre || "Medicamento"} {l.presentacion && <span className="font-normal text-slate-500">{l.presentacion}</span>}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Input
                        value={l.dosis ?? ""}
                        onChange={(e) => editar(i, { dosis: e.target.value || null })}
                        placeholder="Dosis (1 tableta)"
                        aria-label="Dosis"
                        className="h-9 w-36 rounded-full text-sm"
                      />
                      {FRECUENCIAS.map((o) => (
                        <Opcion key={o} texto={corta(o)} puesto={l.frecuencia === o} onClick={() => editar(i, { frecuencia: l.frecuencia === o ? null : o })} />
                      ))}
                      <span className="mx-0.5 h-5 w-px bg-slate-200" aria-hidden />
                      {DURACIONES.map((o) => (
                        <Opcion key={o} texto={o} puesto={l.duracion === o} onClick={() => editar(i, { duracion: l.duracion === o ? null : o })} />
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <div className="flex items-center rounded-full ring-1 ring-slate-200" aria-label="Cajas">
                      <button type="button" onClick={() => editar(i, { cantidad: Math.max(1, l.cantidad - 1) })} className="grid h-9 w-9 place-items-center" aria-label="Una caja menos">
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{l.cantidad}</span>
                      <button type="button" onClick={() => editar(i, { cantidad: Math.min(99, l.cantidad + 1) })} className="grid h-9 w-9 place-items-center" aria-label="Una caja más">
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <button type="button" onClick={() => poner(lineas.filter((_, j) => j !== i))} className="grid h-9 w-9 place-items-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Quitar ${l.nombre}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <button type="button" onClick={() => setAbierta(mas ? null : i)} aria-expanded={mas} className="mt-2 ml-10 inline-flex items-center gap-1 text-xs font-semibold text-[color:var(--tema,#0E9AA7)]">
                  Más (vía, presentación, indicaciones) <ChevronDown className={`h-3.5 w-3.5 transition ${mas ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {mas && (
                  <div className="mt-2 ml-10 grid gap-2 sm:grid-cols-2">
                    <Input value={l.nombre} onChange={(e) => editar(i, { nombre: e.target.value })} placeholder="Medicamento" aria-label="Medicamento" />
                    <Input value={l.presentacion ?? ""} onChange={(e) => editar(i, { presentacion: e.target.value || null })} placeholder="Presentación" aria-label="Presentación" />
                    <Input value={l.frecuencia ?? ""} onChange={(e) => editar(i, { frecuencia: e.target.value || null })} placeholder="Otra frecuencia" aria-label="Frecuencia" />
                    <Input value={l.duracion ?? ""} onChange={(e) => editar(i, { duracion: e.target.value || null })} placeholder="Otra duración" aria-label="Duración" />
                    <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                      {VIAS.map((o) => (
                        <Opcion key={o} texto={o} puesto={l.via === o} onClick={() => editar(i, { via: l.via === o ? null : o })} />
                      ))}
                    </div>
                    <Input value={l.indicaciones ?? ""} onChange={(e) => editar(i, { indicaciones: e.target.value || null })} placeholder="Indicaciones (con alimentos…)" aria-label="Indicaciones" className="sm:col-span-2" />
                  </div>
                )}

                {p && (
                  <p className="mt-2 ml-10 text-xs text-muted-foreground">
                    {p.existencia > 0 ? `En farmacia: ${p.existencia}` : "Sin existencia en la farmacia elegida"}
                    {p.precio ? ` · ${formatPrice(Number(p.precio))} c/u` : ""}
                    {p.posologia ? ` · Ficha: ${p.posologia}` : ""}
                  </p>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

      {total > 0 && <p className="text-right text-sm text-muted-foreground">Aprox. en farmacia: <b className="text-foreground">{formatPrice(total)}</b></p>}

      <div className="space-y-1">
        <p className="text-sm font-medium">Indicaciones generales</p>
        <Textarea value={consulta.indicaciones ?? ""} onChange={(e) => onCambiar({ indicaciones: e.target.value })} placeholder="Dieta, cuidados, datos de alarma, próxima cita…" rows={3} />
      </div>
    </div>
  );
}

function Opcion({ texto, puesto, onClick }: { texto: string; puesto: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={puesto}
      className={`h-9 rounded-full px-3 text-sm font-medium transition ${puesto ? "bg-[var(--tema,#0E9AA7)] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
    >
      {texto}
    </button>
  );
}
