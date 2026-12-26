"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Search, UserPlus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { sinAcentos } from "@/lib/utils";
import type { ResumenConsulta } from "../consulta/tipos";
import type { SituacionCaso } from "./resuelve-lymbika";

/**
 * Elegir o agregar paciente (26-dic-2026), para «Tengo una cirugía» y «Pedir algo a Lymbika»
 * de Inicio. Junta sus casos con el equipo y sus consultas recientes; un mismo paciente sale
 * una vez (por nombre). Solo lo que ya está en su cuenta: no busca en otros lados.
 */

export type Elegido =
  | { tipo: "caso"; caso: string; nombre: string; consulta: string | null }
  | { tipo: "consulta"; consulta: string; nombre: string }
  | { tipo: "nuevo" };

type Fila = { clave: string; nombre: string; detalle: string; elegido: Elegido };

export default function ElegirPaciente({
  abierto,
  titulo,
  descripcion,
  casos,
  consultas,
  onElegir,
  onCerrar,
}: {
  abierto: boolean;
  titulo: string;
  descripcion: string;
  casos: SituacionCaso[];
  consultas: ResumenConsulta[];
  onElegir: (e: Elegido) => void;
  onCerrar: () => void;
}) {
  const [q, setQ] = useState("");
  const filas = useMemo(() => {
    const vistos = new Map<string, Fila>();
    const llave = (n: string) => sinAcentos(n).toLowerCase().replace(/\s+/g, " ").trim();
    const consultaDe = (n: string) => consultas.find((c) => c.pacienteNombre && llave(c.pacienteNombre) === llave(n))?.documentId ?? null;
    for (const c of casos) {
      const k = llave(c.paciente);
      if (!k || vistos.has(k)) continue;
      vistos.set(k, { clave: `caso-${c.caso}`, nombre: c.paciente, detalle: [c.etapa, c.folio].filter(Boolean).join(" · "), elegido: { tipo: "caso", caso: c.caso, nombre: c.paciente, consulta: consultaDe(c.paciente) } });
    }
    for (const c of consultas) {
      const n = c.pacienteNombre?.trim();
      const k = n ? llave(n) : "";
      if (!n || !k || vistos.has(k)) continue;
      vistos.set(k, { clave: `con-${c.documentId}`, nombre: n, detalle: [c.diagnostico?.trim(), c.folio].filter(Boolean).join(" · "), elegido: { tipo: "consulta", consulta: c.documentId, nombre: n } });
    }
    const t = llave(q);
    return [...vistos.values()].filter((f) => !t || llave(f.nombre).includes(t) || llave(f.detalle).includes(t));
  }, [casos, consultas, q]);

  return (
    <Sheet open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <SheetContent side="bottom" className="flex max-h-[88dvh] flex-col gap-0 rounded-t-3xl p-0 sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2">
        <SheetHeader className="space-y-1 px-5 pb-3 pt-5 text-left">
          <SheetTitle className="text-xl text-[#102443]">{titulo}</SheetTitle>
          <SheetDescription className="text-sm text-slate-500">{descripcion}</SheetDescription>
        </SheetHeader>
        <div className="space-y-3 px-5 pb-3">
          <button type="button" onClick={() => onElegir({ tipo: "nuevo" })} className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-[#2459E8] px-4 text-left text-[15px] font-semibold text-white shadow-[0_10px_24px_-14px_rgba(36,89,232,0.9)]">
            <UserPlus className="h-5 w-5 shrink-0" aria-hidden /> Paciente nuevo
          </button>
          {filas.length > 5 || q ? (
            <label className="flex h-11 items-center gap-2 rounded-xl bg-slate-100 px-3 text-slate-500">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre" className="w-full bg-transparent text-[16px] text-[#102443] outline-none" aria-label="Buscar paciente" />
            </label>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {filas.length ? (
            <>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">Tus pacientes</p>
              <ul className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200/70">
                {filas.map((f) => (
                  <li key={f.clave}>
                    <button type="button" onClick={() => onElegir(f.elegido)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] text-[#102443]">{f.nombre}</span>
                        {f.detalle && <span className="block truncate text-xs text-slate-400">{f.detalle}</span>}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">{q ? "No hay un paciente con ese nombre." : "Todavía no tienes pacientes. Empieza con «Paciente nuevo»."}</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
