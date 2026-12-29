"use client";

import { useEffect, useState } from "react";
import { BookmarkPlus, ClipboardList, X } from "lucide-react";
import { toast } from "sonner";
import { borrarTratamiento, guardarTratamiento, leerTratamientos } from "../acciones";
import { chocaConAlergia } from "../opciones";
import type { Consulta, LineaReceta, Tratamiento } from "../tipos";

/**
 * «Mis tratamientos» (28-dic-2026, Dr. Parra): el médico guarda la receta completa con un nombre y
 * la carga después con un toque. Lo cargado queda marcado «sin revisar»: antes de mandarlo al POS,
 * «Entregar» le enseña la receta y pide que la confirme (Strapi tampoco la manda sin eso).
 */
export default function MisTratamientos({ consulta, onCargar }: { consulta: Consulta; onCargar: (lineas: LineaReceta[]) => void }) {
  const lineas = consulta.receta ?? [];
  const [lista, setLista] = useState<Tratamiento[] | null>(null);
  const [puedeGuardar, setPuedeGuardar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [nombrando, setNombrando] = useState(false);
  const [administrar, setAdministrar] = useState(false);

  useEffect(() => {
    let vigente = true;
    void leerTratamientos().then((r) => {
      if (!vigente) return;
      setLista(r.ok ? r.data : []);
      setPuedeGuardar(r.ok && r.extra?.puedeGuardar === true);
    });
    return () => {
      vigente = false;
    };
  }, []);

  function cargar(t: Tratamiento) {
    const ya = new Set(lineas.map((l) => l.nombre.trim().toLowerCase()));
    const nuevas = t.lineas.filter((l) => !ya.has(l.nombre.trim().toLowerCase())).map((l) => ({ ...l, tratamiento: t.id }));
    if (!nuevas.length) return toast.info("Esos medicamentos ya están en la receta.");
    const antes = lineas;
    onCargar([...lineas, ...nuevas]);
    const alergia = nuevas.find((l) => chocaConAlergia(consulta.alergias, l.nombre));
    if (alergia) toast.warning(`Ojo: el paciente tiene alergia anotada (${consulta.alergias}). Revisa ${alergia.nombre}.`);
    if (t.aviso) toast.warning(t.aviso);
    toast.success(`Cargué «${t.nombre}» (${nuevas.length}). Revísala antes de mandarla.`, { action: { label: "Deshacer", onClick: () => onCargar(antes) } });
  }

  async function guardar() {
    const n = nombre.trim();
    if (!n) return toast.error("Ponle un nombre.");
    setGuardando(true);
    const r = await guardarTratamiento(n, consulta.diagnostico?.trim() || null, lineas);
    setGuardando(false);
    if (!r.ok) return toast.error(r.error);
    setLista((l) => [r.data, ...(l ?? []).filter((x) => x.id !== r.data.id)]);
    setNombrando(false);
    toast.success(`Guardé «${r.data.nombre}» en Mis tratamientos.`);
  }

  async function borrar(t: Tratamiento) {
    const r = await borrarTratamiento(t.id);
    if (!r.ok) return toast.error(r.error);
    setLista((l) => (l ?? []).filter((x) => x.id !== t.id));
    toast.success(`Borré «${t.nombre}».`);
  }

  if (lista === null) return null;
  const vacia = lista.length === 0;
  if (vacia && !(puedeGuardar && lineas.length)) return null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <ClipboardList className="h-3.5 w-3.5 text-[color:var(--tema,#0E9AA7)]" aria-hidden /> Mis tratamientos · un toque carga la receta completa
        </p>
        {puedeGuardar && !vacia && (
          <button type="button" onClick={() => setAdministrar((v) => !v)} className="text-xs text-slate-500 underline-offset-2 hover:underline">
            {administrar ? "Listo" : "Editar"}
          </button>
        )}
      </div>
      {!vacia && (
        <div className="flex flex-wrap gap-2">
          {lista.map((t) => (
            <span key={t.id} className="inline-flex items-center rounded-full bg-white shadow-sm ring-1 ring-[#DCE6FA]">
              <button type="button" onClick={() => cargar(t)} disabled={administrar} className="rounded-full px-3.5 py-2 text-left text-sm transition active:scale-[0.97] disabled:opacity-60">
                <b className="text-navy">{t.nombre}</b>
                <span className="text-slate-500"> · {t.lineas.length} {t.lineas.length === 1 ? "medicamento" : "medicamentos"}</span>
              </button>
              {administrar && (
                <button type="button" onClick={() => borrar(t)} aria-label={`Borrar ${t.nombre}`} className="mr-1.5 rounded-full p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {puedeGuardar && lineas.length > 0 && (
        <div className="mt-2">
          {nombrando ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                autoFocus
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void guardar())}
                maxLength={80}
                placeholder="Nombre, p. ej. Faringitis adulto"
                className="h-10 min-w-0 flex-1 rounded-xl border px-3 text-sm"
              />
              <button type="button" onClick={guardar} disabled={guardando} className="h-10 rounded-xl bg-navy px-4 text-sm font-bold text-white disabled:opacity-50">
                {guardando ? "Guardando…" : "Guardar"}
              </button>
              <button type="button" onClick={() => setNombrando(false)} className="h-10 px-2 text-sm text-slate-500">
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => (setNombre(consulta.diagnostico?.trim().slice(0, 80) ?? ""), setNombrando(true))}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--tema,#0E9AA7)]"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden /> Guardar esta receta en Mis tratamientos
            </button>
          )}
        </div>
      )}
    </div>
  );
}
