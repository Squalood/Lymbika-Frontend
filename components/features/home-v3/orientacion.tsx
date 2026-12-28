"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, TriangleAlert } from "lucide-react";
import EsferaLymbika from "@/components/features/marca/esfera-lymbika";
import { useGetServices } from "@/hooks/use-services";
import { detectarEmergencia } from "@/lib/case/emergency-detection";
import { normal, orientarPorNecesidad } from "@/lib/especialidades";
import { abrirAsistenteSalud, rutaAsistente } from "@/lib/asistente-salud";
import { medir } from "@/lib/embudo";

const EJEMPLOS = ["Me duele la espalda", "Revisar mis rodillas", "Una segunda opinión"];
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Pestaña «Especialista» del cotizador de la home (23-dic-2026): el paciente escribe lo que
 * necesita y ve las especialidades cuyo alcance lo menciona (MOTIVOS de `lib/especialidades.ts`,
 * los mismos del Centro de Atención Juárez). Es solo navegación: no diagnostica ni indica nada.
 * Cada especialidad abre su página (`/specialty/<slug>`, el catálogo de Strapi); si no hay
 * coincidencia, busca el texto en el buscador de siempre (`/search`).
 */
export default function Orientacion({
  placeholder,
  boton,
  sugerencias,
  enDirectorio = false,
}: {
  placeholder?: string;
  boton?: string;
  sugerencias?: string[] | null;
  /** En /doctor-catalog el enlace «Ver todo el directorio» llevaría a la misma página. */
  enDirectorio?: boolean;
}) {
  // Lo editable en Strapi (`buscador` de la portada) sigue mandando: texto de ayuda y sugerencias.
  const ejemplos = sugerencias?.length ? sugerencias.slice(0, 4) : EJEMPLOS;
  const [texto, setTexto] = useState("");
  const [enviado, setEnviado] = useState("");
  // El catálogo de especialidades solo se pide cuando el paciente ya escribió algo.
  const { result: servicios } = useGetServices({ enabled: enviado.length > 0 });
  const orientacion = useMemo(() => (enviado ? orientarPorNecesidad(enviado) : null), [enviado]);
  const urgencia = enviado ? detectarEmergencia(enviado) : false;

  const destino = (clave: string) => {
    const s = servicios.find((x) => normal(x.serviceName) === clave) ?? servicios.find((x) => normal(x.serviceName).startsWith(clave.split(" ")[0]));
    return s ? { href: `/specialty/${s.slug}`, nombre: s.serviceName.trim() } : null;
  };

  const orientar = (t: string) => {
    const limpio = t.trim().slice(0, 120);
    if (!limpio) return;
    setTexto(limpio);
    setEnviado(limpio);
    // Sin el texto: solo que se usó y si encontró algo (nada clínico a la analítica).
    const r = orientarPorNecesidad(limpio);
    medir({ tipo: "acceso", destino: "orientacion", resultado: r.tipo });
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <EsferaLymbika tam={40} className="shrink-0" />
        <p className="text-sm font-semibold leading-snug">Cuéntanos qué necesitas revisar y te llevamos con la especialidad</p>
      </div>
      <form
        className="mt-3 flex items-center gap-1 rounded-2xl bg-white p-1.5 ring-1 ring-slate-200 transition focus-within:ring-2 focus-within:ring-[#2459E8]/40"
        onSubmit={(e) => {
          e.preventDefault();
          orientar(texto);
        }}
      >
        <Search className="ml-2 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={placeholder || "Ej. me duele la espalda"}
          aria-label="¿Qué necesitas revisar?"
          maxLength={120}
          className="h-11 w-full min-w-0 bg-transparent px-1 text-base text-navy outline-none placeholder:text-slate-400"
        />
        <button type="submit" className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:brightness-110">
          {boton || "Buscar"}
        </button>
      </form>

      {!enviado && (
        <div className="mt-3 flex flex-wrap gap-2">
          {ejemplos.map((e) => (
            <button key={e} type="button" onClick={() => orientar(e)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-navy/70 transition hover:bg-[#00B7AD]/10 hover:text-navy">
              {e}
            </button>
          ))}
        </div>
      )}

      {urgencia && (
        <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Si es una emergencia, llama al 911 o acude a urgencias. Lymbika coordina atención programada.
        </p>
      )}

      {orientacion?.tipo === "especialidades" && (
        <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl ring-1 ring-slate-200" aria-live="polite">
          {orientacion.opciones.map((o) => {
            const d = destino(o.clave);
            return (
              <li key={o.clave}>
                <Link href={d?.href ?? "/doctor-catalog"} className="group flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-navy">{d?.nombre ?? mayuscula(o.nombre)}</span>
                    <span className="block text-xs text-muted-foreground">{o.motivos}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary transition group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {orientacion?.tipo === "segunda_opinion" && (
        <Link href={rutaAsistente("opinion")} onClick={() => abrirAsistenteSalud("opinion")} className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200 transition hover:ring-primary/40">
          <span>
            <span className="block font-semibold text-navy">Segunda opinión sobre una cirugía</span>
            <span className="block text-xs text-muted-foreground">Te ayudamos a agendar con otro especialista.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        </Link>
      )}

      {orientacion?.tipo === "sin_coincidencia" && (
        <p className="mt-3 text-sm text-muted-foreground">
          No encontramos una especialidad para eso.{" "}
          <Link href={`/search?query=${encodeURIComponent(enviado)}`} className="font-semibold text-primary hover:underline">
            Buscar «{enviado}» en Lymbika
          </Link>
        </p>
      )}

      {enviado && (
        <p className="mt-3 text-xs text-muted-foreground">Es una guía para elegir especialidad, no un diagnóstico. El médico te valora en la consulta.</p>
      )}
      {!enDirectorio && (
        <Link href="/doctor-catalog" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Ver todo el directorio <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
