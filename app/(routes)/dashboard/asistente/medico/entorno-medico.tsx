"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CalendarDays, Scissors, CircleHelp, Globe, Home, LogOut, Plus, Search, Stethoscope, UserRound, Users, X, ArrowLeftRight } from "lucide-react";
import { logoutAction } from "@/app/data/actions/auth-actions";
import { volverADireccion } from "./vista-acciones";
import { limpiarAlSalir } from "@/lib/datos-locales";
import { TransicionDeFormulario } from "@/components/features/marca/pantalla-transicion";
import { listarConsultas } from "../consulta/acciones";
import type { ResumenConsulta } from "../consulta/tipos";
import MarcaLymbika, { COLOR } from "./marca";
import { lugarAnotado, rutaNuevaConsulta } from "./nueva-consulta";

/**
 * Entorno profesional del médico (visión «Lymbika OS», dic-2026). Sustituye la cuenta de
 * consumidor: sin carrito, favoritos, membresía de pacientes, WhatsApp flotante ni pie
 * corporativo. Cuatro espacios (Inicio, Pacientes, Agenda, Mi práctica), la consulta como
 * acción principal, búsqueda de pacientes y el menú del usuario con lo secundario.
 * En celular, barra inferior para usarse con una mano.
 */

const ESPACIOS = [
  { href: "/dashboard/asistente/inicio", t: "Inicio", icono: Home },
  { href: "/dashboard/asistente/pacientes", t: "Pacientes", icono: Users },
  { href: "/dashboard/asistente/agenda", t: "Agenda", icono: CalendarDays },
  { href: "/dashboard/asistente/mi-practica", t: "Mi práctica", icono: Stethoscope },
];

/** El cirujano suma «Cirugías» (28-dic-2026, Dr. Parra), junto a Inicio. */
const ESPACIOS_CIRUJANO = [ESPACIOS[0], { href: "/dashboard/asistente/cirugias", t: "Cirugías", icono: Scissors }, ...ESPACIOS.slice(1)];

/** «¿Cómo funciona?» siempre visible (27-dic-2026): abre la primera vez en Inicio. */
const COMO_FUNCIONA = "/dashboard/asistente/inicio?como=1";

function Buscador({ onCerrar }: { onCerrar?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<ResumenConsulta[] | null>(null);
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return setRes(null);
    const id = setTimeout(async () => {
      const r = await listarConsultas(t);
      setRes(r.ok ? r.data.slice(0, 6) : []);
    }, 300);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []);

  return (
    <div ref={caja} className="relative w-full">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        placeholder="Buscar paciente"
        aria-label="Buscar paciente"
        className="h-10 w-full rounded-xl border border-transparent bg-slate-100/70 pl-9 pr-9 text-sm text-[#102443] outline-none transition placeholder:text-slate-400 focus:border-[#2459E8]/30 focus:bg-white focus:ring-4 focus:ring-[#2459E8]/10"
      />
      {onCerrar && (
        <button type="button" onClick={onCerrar} aria-label="Cerrar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400">
          <X className="h-4 w-4" />
        </button>
      )}
      {abierto && res && (
        <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          {res.length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-500">Sin consultas con «{q.trim()}».</p>
          ) : (
            <ul>
              {res.map((c) => (
                <li key={c.documentId}>
                  <button
                    type="button"
                    onClick={() => {
                      setAbierto(false);
                      onCerrar?.();
                      router.push(`/dashboard/asistente/consulta?id=${c.documentId}`);
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50"
                  >
                    <span className="min-w-0 truncate font-semibold" style={{ color: COLOR.profundo }}>{c.pacienteNombre?.trim() || "Paciente sin nombre"}</span>
                    <span className="shrink-0 text-xs text-slate-500">{c.diagnostico ? `${c.diagnostico.slice(0, 28)} · ` : ""}{c.fecha}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function MenuUsuario({ nombre, slug, puedeVolver }: { nombre: string; slug: string | null; puedeVolver: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []);
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "Dr";
  const fila = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-slate-50";
  return (
    <div ref={caja} className="relative">
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-label="Menú de tu cuenta" className="flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-semibold text-white ring-2 ring-white shadow-[0_0_0_1px_rgba(16,36,67,0.08)] sm:h-10 sm:w-10" style={{ background: `linear-gradient(135deg, ${COLOR.profundo}, ${COLOR.azul})` }}>
        {iniciales}
      </button>
      {abierto && (
        <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-lg" role="menu">
          <p className="truncate px-4 pb-1.5 pt-2.5 text-sm font-bold" style={{ color: COLOR.profundo }}>{nombre}</p>
          <Link href="/dashboard/asistente/mis-datos" className={fila} role="menuitem" onClick={() => setAbierto(false)}>
            <UserRound className="h-4 w-4 text-slate-500" /> Mis datos y cuenta
          </Link>
          <Link href={COMO_FUNCIONA} className={fila} role="menuitem" onClick={() => setAbierto(false)}>
            <CircleHelp className="h-4 w-4 text-slate-500" /> ¿Cómo funciona?
          </Link>
          {slug && (
            <Link href={`/doctor/${slug}`} className={fila} role="menuitem" onClick={() => setAbierto(false)}>
              <Globe className="h-4 w-4 text-slate-500" /> Ver mi perfil público
            </Link>
          )}
          <Link href="/" className={fila} role="menuitem" onClick={() => setAbierto(false)}>
            <Globe className="h-4 w-4 text-slate-500" /> Ir a lymbika.com
          </Link>
          {puedeVolver && (
            <form action={volverADireccion} className="border-t border-slate-100">
              <TransicionDeFormulario texto="Cambiando de espacio…" />
              <button type="submit" className={`${fila} font-semibold text-[#2459E8]`} role="menuitem">
                <ArrowLeftRight className="h-4 w-4" /> Volver a dirección
              </button>
            </form>
          )}
          <form action={logoutAction} onSubmit={() => limpiarAlSalir()} className="border-t border-slate-100">
            <TransicionDeFormulario texto="Cerrando sesión…" />
            <button type="submit" className={`${fila} text-slate-600`} role="menuitem">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function EntornoMedico({ nombre, slug, puedeVolver = false, cirujano, children }: { nombre: string; slug: string | null; puedeVolver?: boolean; cirujano?: Promise<boolean>; children: React.ReactNode }) {
  const ruta = usePathname() ?? "";
  // El perfil llega aparte para no detener la pantalla; si no se lee, el menú de siempre.
  const [esCirujano, setEsCirujano] = useState(false);
  useEffect(() => {
    let vivo = true;
    cirujano?.then((v) => vivo && setEsCirujano(v), () => {});
    return () => {
      vivo = false;
    };
  }, [cirujano]);
  const espacios = esCirujano ? ESPACIOS_CIRUJANO : ESPACIOS;
  const router = useRouter();
  const [buscar, setBuscar] = useState(false);
  const activo = (href: string) => ruta === href || ruta.startsWith(`${href}/`);
  const enConsulta = ruta.startsWith("/dashboard/asistente/consulta");
  const nueva = () => router.push(rutaNuevaConsulta({ lugar: lugarAnotado() }));

  return (
    <div className="relative isolate min-h-screen overflow-x-clip pb-24 sm:pb-0" style={{ background: COLOR.fondo }}>
      {/* Luz ambiental muy sutil: azul arriba a la izquierda, turquesa a la derecha. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#2459E8]/[0.07] blur-3xl" />
        <div className="absolute -right-32 top-24 h-[28rem] w-[28rem] rounded-full bg-[#00B7AD]/[0.06] blur-3xl" />
      </div>
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-3 sm:h-16 sm:px-5">
          {buscar ? (
            <Buscador onCerrar={() => setBuscar(false)} />
          ) : (
            <>
              <Link href="/dashboard/asistente/inicio" className="shrink-0" aria-label="Inicio">
                <span className="hidden sm:inline"><MarcaLymbika /></span>
                <span className="sm:hidden"><MarcaLymbika compacta /></span>
              </Link>
              <nav className="ml-6 hidden h-full items-stretch gap-6 md:flex" aria-label="Espacios">
                {espacios.map((e) => (
                  <Link
                    key={e.href}
                    href={e.href}
                    aria-current={activo(e.href) ? "page" : undefined}
                    className={`relative flex items-center text-sm font-medium transition after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:rounded-full after:transition ${activo(e.href) ? "text-[#102443] after:bg-[#2459E8]" : "text-slate-500 after:bg-transparent hover:text-[#102443]"}`}
                  >
                    {e.t}
                  </Link>
                ))}
              </nav>
              <div className="ml-auto hidden w-64 lg:block">
                <Buscador />
              </div>
              <button type="button" onClick={() => setBuscar(true)} aria-label="Buscar paciente" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 lg:hidden">
                <Search className="h-5 w-5" />
              </button>
              <Link href={COMO_FUNCIONA} aria-label="¿Cómo funciona?" title="¿Cómo funciona?" className="flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-[#102443]">
                <CircleHelp className="h-5 w-5" aria-hidden /> <span className="hidden xl:inline">¿Cómo funciona?</span>
              </Link>
              {!enConsulta && (
                <button type="button" onClick={nueva} className="hidden h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(36,89,232,0.8)] transition hover:brightness-110 sm:inline-flex" style={{ background: COLOR.azul }}>
                  <Plus className="h-4 w-4" /> Nueva consulta
                </button>
              )}
              {puedeVolver && (
                // Dirección que también atiende: regresar a ver todo con un toque, también en celular.
                <form action={volverADireccion} className="shrink-0">
                  <TransicionDeFormulario texto="Cambiando a dirección…" />
                  <button type="submit" className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold ring-1 ring-[#102443]/15 hover:bg-slate-100" style={{ color: COLOR.profundo }} title="Volver a dirección: ves toda la operación">
                    <ArrowLeftRight className="h-4 w-4" aria-hidden /> Dirección
                  </button>
                </form>
              )}
              <MenuUsuario nombre={nombre} slug={slug} puedeVolver={puedeVolver} />
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-5 sm:py-6">{children}</main>

      {/* Celular: los cuatro espacios y la consulta al centro, al alcance del pulgar. */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/60 bg-white/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden" aria-label="Espacios">
        <div className={`grid items-end ${espacios.length > 4 ? "grid-cols-6" : "grid-cols-5"}`}>
          {espacios.slice(0, 2).map((e) => (
            <Link key={e.href} href={e.href} aria-current={activo(e.href) ? "page" : undefined} className={`flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-[11px] font-semibold tracking-tight transition active:scale-95 active:opacity-70 ${activo(e.href) ? "text-[#2459E8]" : "text-slate-500"}`}>
              <e.icono className="h-5 w-5" /> {e.t}
            </Link>
          ))}
          <button type="button" onClick={nueva} aria-label="Nueva consulta" className="flex h-16 transition active:scale-95 flex-col items-center justify-center gap-0.5 text-[11px] font-bold" style={{ color: COLOR.azul }}>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-[0_10px_22px_-10px_rgba(36,89,232,0.9)]" style={{ background: `linear-gradient(135deg, ${COLOR.azul}, #1E4FD0)` }}>
              <Plus className="h-6 w-6" />
            </span>
          </button>
          {espacios.slice(2).map((e) => (
            <Link key={e.href} href={e.href} aria-current={activo(e.href) ? "page" : undefined} className={`flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-[11px] font-semibold tracking-tight transition active:scale-95 active:opacity-70 ${activo(e.href) ? "text-[#2459E8]" : "text-slate-500"}`}>
              <e.icono className="h-5 w-5" /> {e.t}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
