"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPrice } from "@/lib/format-price";
import { buscarProductos } from "../acciones";
import type { Consulta, LineaReceta, ProductoReceta } from "../tipos";

// Lo que más se teclea, a un toque. El doctor puede escribir otra cosa en el campo.
const RAPIDOS: { campo: "frecuencia" | "duracion" | "via"; opciones: string[] }[] = [
  { campo: "frecuencia", opciones: ["cada 6 horas", "cada 8 horas", "cada 12 horas", "cada 24 horas"] },
  { campo: "duracion", opciones: ["3 días", "5 días", "7 días", "10 días"] },
  { campo: "via", opciones: ["oral", "tópica", "intramuscular", "inhalada"] },
];

const VACIA: LineaReceta = { producto: null, nombre: "", presentacion: null, dosis: null, via: null, frecuencia: null, duracion: null, cantidad: 1, indicaciones: null };

/**
 * Receta conectada a la farmacia: al buscar salen los productos con su
 * existencia en la farmacia elegida y su precio; lo que hay va primero.
 * También se puede escribir un medicamento que no esté en el catálogo.
 */
export default function Receta({
  consulta,
  farmacia,
  onCambiar,
}: {
  consulta: Consulta;
  farmacia: string | null;
  onCambiar: (cambios: Partial<Consulta>) => void;
}) {
  const lineas = consulta.receta ?? [];
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<ProductoReceta[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [precios, setPrecios] = useState<Record<string, ProductoReceta>>({});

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
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(timer);
    };
  }, [q, farmacia]);

  const poner = (nuevas: LineaReceta[]) => onCambiar({ receta: nuevas });
  const editar = (i: number, cambios: Partial<LineaReceta>) => poner(lineas.map((l, j) => (j === i ? { ...l, ...cambios } : l)));

  function agregarProducto(p: ProductoReceta) {
    setPrecios((x) => ({ ...x, [p.documentId]: p }));
    poner([...lineas, { ...VACIA, producto: p.documentId, nombre: p.nombre, presentacion: p.presentacion }]);
    setQ("");
    setResultados([]);
  }

  const total = lineas.reduce((s, l) => s + (l.producto && precios[l.producto]?.precio ? Number(precios[l.producto].precio) * l.cantidad : 0), 0);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={farmacia ? "Busca medicamento, sal o padecimiento (lo que hay en la farmacia sale primero)" : "Busca medicamento, sal o padecimiento"}
          className="pl-9"
        />
        {(resultados.length > 0 || buscando) && (
          <div className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border bg-background shadow-lg">
            {buscando && <p className="px-3 py-2 text-sm text-muted-foreground">Buscando…</p>}
            {resultados.map((p) => (
              <button key={p.documentId} type="button" onClick={() => agregarProducto(p)} className="flex w-full items-start justify-between gap-3 border-b px-3 py-2 text-left last:border-0 hover:bg-slate-50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.nombre}</span>
                  <span className="block truncate text-xs text-muted-foreground">{[p.sal, p.presentacion, p.conReceta ? "con receta" : null].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="shrink-0 text-right text-xs">
                  {p.precio ? <span className="block font-semibold">{formatPrice(Number(p.precio))}</span> : null}
                  <span className={p.existencia > 0 ? "text-emerald-700" : "text-amber-700"}>{p.existencia > 0 ? `Hay ${p.existencia}` : "Sin existencia"}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {lineas.length === 0 && <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">Busca arriba o agrega un medicamento a mano.</p>}

      <ol className="space-y-3">
        <AnimatePresence initial={false}>
        {lineas.map((l, i) => {
          const p = l.producto ? precios[l.producto] : undefined;
          return (
            <motion.li key={i} layout initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, height: 0 }} className="rounded-xl border bg-background p-3 shadow-sm">
              <div className="flex items-start gap-2">
                <span className="mt-2 text-sm font-semibold text-muted-foreground">{i + 1}.</span>
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  <Input value={l.nombre} onChange={(e) => editar(i, { nombre: e.target.value })} placeholder="Medicamento" className="font-medium" />
                  <Input value={l.presentacion ?? ""} onChange={(e) => editar(i, { presentacion: e.target.value })} placeholder="Presentación" />
                  <Input value={l.dosis ?? ""} onChange={(e) => editar(i, { dosis: e.target.value })} placeholder="Dosis (1 tableta)" />
                  <Input value={l.via ?? ""} onChange={(e) => editar(i, { via: e.target.value })} placeholder="Vía (oral)" />
                  <Input value={l.frecuencia ?? ""} onChange={(e) => editar(i, { frecuencia: e.target.value })} placeholder="Frecuencia (cada 8 horas)" />
                  <Input value={l.duracion ?? ""} onChange={(e) => editar(i, { duracion: e.target.value })} placeholder="Duración (5 días)" />
                  <Input value={l.indicaciones ?? ""} onChange={(e) => editar(i, { indicaciones: e.target.value })} placeholder="Indicaciones (con alimentos…)" className="sm:col-span-2" />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Button type="button" variant="ghost" size="icon" onClick={() => poner(lineas.filter((_, j) => j !== i))} aria-label="Quitar">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <label className="text-xs text-muted-foreground">
                    Cajas
                    <Input type="number" min={1} max={99} value={l.cantidad} onChange={(e) => editar(i, { cantidad: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} className="mt-1 h-8 w-16" />
                  </label>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
                {RAPIDOS.map((r) =>
                  r.opciones.map((o) => {
                    const puesto = l[r.campo] === o;
                    return (
                      <button
                        key={`${r.campo}-${o}`}
                        type="button"
                        onClick={() => editar(i, { [r.campo]: puesto ? null : o })}
                        className={`rounded-full border px-2.5 py-1 text-xs transition ${puesto ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:text-primary"}`}
                      >
                        {o}
                      </button>
                    );
                  }),
                )}
              </div>
              {p && (
                <p className="mt-2 pl-6 text-xs text-muted-foreground">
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => poner([...lineas, { ...VACIA }])}>
          <Plus className="mr-1 h-4 w-4" /> Medicamento a mano
        </Button>
        {total > 0 && <p className="text-sm text-muted-foreground">Aprox. en farmacia: <b className="text-foreground">{formatPrice(total)}</b></p>}
      </div>

      <div className="space-y-1">
        <p className="text-sm font-medium">Indicaciones generales</p>
        <Textarea value={consulta.indicaciones ?? ""} onChange={(e) => onCambiar({ indicaciones: e.target.value })} placeholder="Dieta, cuidados, datos de alarma, próxima cita…" rows={3} />
      </div>
    </div>
  );
}
