"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, MessageCircle, Search, Stethoscope } from "lucide-react";
import Orientacion from "@/components/features/home-v3/orientacion";
import { useGetDoctors } from "@/hooks/use-doctors";
import { useSiteConfig } from "@/components/site-config-provider";
import { whatsappLink } from "@/lib/site-config";
import { formatPrice } from "@/lib/format-price";
import { normal } from "@/lib/especialidades";
import { cn } from "@/lib/utils";
import type { DoctorType } from "@/types/doctor";

/**
 * Directorio de especialistas (25-dic-2026, Dr. Parra: «la página donde cae la lista de los
 * especialistas no me gusta, pierde presencia; que sea un mismo flujo»). Antes era una lista
 * genérica con filtros de radio a un lado. Ahora sigue el inicio: el mismo fondo claro con los
 * azules de la marca, la misma orientación «¿qué necesitas revisar?» de la pestaña Especialista
 * del cotizador, especialidades como pastillas y tarjetas con foto, consulta y «Ver perfil».
 * `?especialidad=<slug>` llega ya filtrado.
 */

const FONDO_CLARO = {
  backgroundColor: "#fff",
  backgroundImage: [
    "radial-gradient(40rem 26rem at 88% 20%, rgba(26,61,191,.14), transparent 68%)",
    "radial-gradient(24rem 18rem at 100% 100%, rgba(15,157,138,.12), transparent 70%)",
    "radial-gradient(26rem 20rem at 0% 100%, rgba(47,111,228,.08), transparent 70%)",
  ].join(","),
};

const MENSAJE = "Hola, vengo del directorio de especialistas de lymbika.com y quiero que me orienten.";

/**
 * Quién sale en el directorio (25-dic-2026, Dr. Parra): solo médicos con foto propia. Fuera las
 * licenciadas, nutrición, psicología y afines. Sin listas de nombres en código (26-dic-2026): a un
 * médico que no debe salir se le quita la publicación en Strapi.
 */
const NO_MEDICO = /^(lic|licda|licenciad|psic|nutri|mtr[oa])\b/;
const AREA_NO_MEDICA = /(nutri|psicolog|tanatolog|coach)/;

function enDirectorio(d: DoctorType) {
  if (!d.slug || !d.image?.[0]?.url) return false;
  if (NO_MEDICO.test(normal(d.doctorName).replace(/\./g, ""))) return false;
  return !(d.services ?? []).some((s) => AREA_NO_MEDICA.test(normal(s.serviceName)));
}

/**
 * Fichas repetidas del mismo médico (26-dic-2026: «Dr Mario Loui Soltero Chavira» tenía dos fichas
 * publicadas, una con slug «-1» sin servicios). Mismo nombre sin títulos ni acentos = misma persona;
 * se queda la ficha con más datos (servicios, reseñas) y, si empatan, la de slug sin sufijo «-N».
 * Solo afecta a la vista: las dos fichas siguen en Strapi para que coordinación las una.
 */
function claveNombre(d: DoctorType) {
  return normal(d.doctorName)
    .replace(/\./g, " ")
    .split(/\s+/)
    .filter((p) => p && !/^dra?$/.test(p))
    .sort()
    .join(" ");
}
function riqueza(d: DoctorType) {
  return (d.services?.length ?? 0) * 10 + (d.reviews?.length ?? 0) + (/-\d+$/.test(d.slug) ? 0 : 0.5);
}
function sinRepetidos(lista: DoctorType[]) {
  const mejor = new Map<string, DoctorType>();
  for (const d of lista) {
    const k = claveNombre(d);
    const actual = mejor.get(k);
    if (!actual || riqueza(d) > riqueza(actual)) mejor.set(k, d);
  }
  const quedan = new Set(mejor.values());
  return lista.filter((d) => quedan.has(d));
}

function foto(d: DoctorType) {
  return d.image?.[0]?.url || d.mainImage?.url || "/placeholder-image.webp";
}

export default function Catalog() {
  const { doctors: todos, loading, error } = useGetDoctors();
  const doctors = useMemo(() => sinRepetidos(todos.filter(enDirectorio)), [todos]);
  const { whatsappNumber } = useSiteConfig();
  const [especialidad, setEspecialidad] = useState("");
  const [nombre, setNombre] = useState("");

  // Llega filtrado desde otra página (sin useSearchParams: no obliga a un Suspense en la ruta).
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("especialidad");
    if (e) setEspecialidad(e);
  }, []);

  // Especialidades que sí tienen médicos, con cuántos; las de más médicos primero.
  const especialidades = useMemo(() => {
    const m = new Map<string, { slug: string; nombre: string; total: number }>();
    for (const d of doctors) {
      for (const s of d.services ?? []) {
        if (!s?.slug) continue;
        const e = m.get(s.slug) ?? { slug: s.slug, nombre: s.serviceName.trim(), total: 0 };
        e.total += 1;
        m.set(s.slug, e);
      }
    }
    return [...m.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"));
  }, [doctors]);

  const lista = useMemo(() => {
    const q = normal(nombre.trim());
    return doctors.filter(
      (d) => (!especialidad || d.services?.some((s) => s.slug === especialidad)) && (!q || normal(d.doctorName).includes(q))
    );
  }, [doctors, especialidad, nombre]);

  const elegida = especialidades.find((e) => e.slug === especialidad);

  return (
    <main className="bg-slate-50">
      <section className="relative overflow-hidden border-b" style={FONDO_CLARO}>
        <div className="mx-auto grid max-w-6xl gap-8 px-5 pb-10 pt-8 sm:pt-14 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pb-14">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
              <span className="h-[3px] w-6 rounded-full bg-[#c8f031]" aria-hidden />
              Especialistas Lymbika
            </p>
            <h1 className="mt-4 text-4xl font-extrabold leading-[1.04] tracking-tight text-navy sm:text-5xl">
              El especialista <span className="bg-gradient-to-r from-primary to-[#00B7AD] bg-clip-text text-transparent">indicado</span>, sin dar vueltas.
            </h1>
            <p className="mt-4 max-w-lg text-base text-slate-600 sm:text-lg">
              Médicos de la red en Ciudad Juárez y Delicias. Elige por especialidad o cuéntanos qué necesitas y te llevamos con quien corresponde.
            </p>
          </div>
          <div className="rounded-[1.75rem] bg-white p-4 text-navy shadow-[0_1px_0_rgba(16,36,67,0.04),0_28px_60px_-28px_rgba(36,89,232,0.55)] ring-1 ring-slate-200/70 sm:p-5">
            <Orientacion enDirectorio />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-navy">{elegida ? elegida.nombre : "Todos los especialistas"}</h2>
            {!loading && <p className="mt-1 text-sm text-slate-500">{lista.length === 1 ? "1 médico" : `${lista.length} médicos`}</p>}
          </div>
          <label className="flex items-center gap-2 rounded-2xl bg-white px-3 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-primary/40 sm:w-72">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Buscar por nombre"
              aria-label="Buscar médico por nombre"
              className="h-11 w-full bg-transparent text-base text-navy outline-none placeholder:text-slate-400"
            />
          </label>
        </div>

        {especialidades.length > 0 && (
          <ul className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Especialidades">
            {[{ slug: "", nombre: "Todas", total: doctors.length }, ...especialidades].map((e) => {
              const activa = especialidad === e.slug;
              return (
                <li key={e.slug || "todas"} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={activa}
                    onClick={() => setEspecialidad(e.slug)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition",
                      activa ? "bg-navy text-white" : "bg-white text-navy/75 ring-1 ring-slate-200 hover:text-navy hover:ring-primary/40"
                    )}
                  >
                    {e.nombre}
                    <span className={cn("text-xs font-medium", activa ? "text-[#c8f031]" : "text-slate-400")}>{e.total}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {error && <p className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-800">No pudimos cargar el directorio. Intenta de nuevo o escríbenos por WhatsApp.</p>}

        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }, (_, i) => <li key={i} className="h-72 animate-pulse rounded-[1.5rem] bg-white ring-1 ring-slate-200/70" />)
            : lista.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/doctor/${d.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] bg-white ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-30px_rgba(36,89,232,0.6)] hover:ring-primary/30"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-[#eef3ff] to-[#e6f7f5]">
                      <Image src={foto(d)} alt={d.doctorName} fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className="object-cover object-[50%_18%] transition duration-500 group-hover:scale-[1.03]" />
                      {d.priceCon ? (
                        <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-navy shadow">
                          Consulta {formatPrice(d.priceCon, 0)}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <p className="text-lg font-bold leading-tight text-navy">{d.doctorName}</p>
                      <p className="mt-1 flex items-start gap-1.5 text-sm text-primary">
                        <Stethoscope className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        {(d.services ?? []).map((s) => s.serviceName.trim()).join(" · ") || "Médico de la red"}
                      </p>
                      {(d.clinic?.title || d.location) && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                          {d.clinic?.title || d.location}
                        </p>
                      )}
                      <span className="mt-auto flex items-center justify-between pt-4 text-sm font-semibold text-navy">
                        {d.reviews?.length ? <span className="text-xs font-medium text-slate-500">{d.reviews.length} {d.reviews.length === 1 ? "opinión" : "opiniones"}</span> : <span />}
                        <span className="inline-flex items-center gap-1 text-primary">
                          Ver perfil y agendar <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
                        </span>
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
        </ul>

        {!loading && !error && lista.length === 0 && (
          <p className="mt-6 rounded-2xl bg-white p-6 text-center text-sm text-slate-600 ring-1 ring-slate-200/70">
            No hay médicos con ese filtro.{" "}
            <button type="button" onClick={() => { setEspecialidad(""); setNombre(""); }} className="font-semibold text-primary hover:underline">
              Ver todos
            </button>
          </p>
        )}

        <div className="mt-10 flex flex-col items-start gap-4 rounded-[1.75rem] bg-navy p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-xl font-bold">¿No sabes con quién ir?</p>
            <p className="mt-1 text-sm text-white/70">Un coordinador te orienta y te agenda con el especialista indicado.</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link href="/case/start" className="flex items-center justify-center gap-2 rounded-2xl bg-[#c8f031] px-5 py-3 font-semibold text-navy transition hover:brightness-105">
              Quiero que me orienten <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href={whatsappLink(whatsappNumber, MENSAJE)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl px-5 py-3 font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10"
            >
              <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
