"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CreditCard, Globe, LogOut, Settings, UserRound } from "lucide-react";
import { logoutAction } from "@/app/data/actions/auth-actions";
import { limpiarDatosLocales } from "@/lib/datos-locales";
import { TransicionDeFormulario } from "@/components/features/marca/pantalla-transicion";

/**
 * Menú de la cuenta en la barra del equipo (23-dic-2026, Dr. Parra: al entrar caía en el panel
 * viejo de tarjetas Asistente / Operación / Config / Membresía). El equipo entra directo a su
 * trabajo y lo que estaba en esas tarjetas vive aquí, sin perder nada.
 */
export default function MenuEquipo({ nombre, puedeConfigurar }: { nombre: string; puedeConfigurar: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fuera = (e: MouseEvent) => !caja.current?.contains(e.target as Node) && setAbierto(false);
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, []);
  const iniciales = nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "L";
  const fila = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-slate-50";
  const cerrar = () => setAbierto(false);
  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-label="Menú de tu cuenta"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#102443] text-xs font-bold text-white"
      >
        {iniciales}
      </button>
      {abierto && (
        <div className="absolute right-0 top-11 z-50 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-lg" role="menu">
          <p className="truncate px-4 pb-1.5 pt-2.5 text-sm font-bold text-[#102443]">{nombre}</p>
          {puedeConfigurar && (
            <Link href="/dashboard/configuracion" className={fila} role="menuitem" onClick={cerrar}>
              <Settings className="h-4 w-4 text-slate-500" /> Configuración del equipo
            </Link>
          )}
          <Link href="/dashboard/account" className={fila} role="menuitem" onClick={cerrar}>
            <UserRound className="h-4 w-4 text-slate-500" /> Mi cuenta
          </Link>
          <Link href="/dashboard/summaries" className={fila} role="menuitem" onClick={cerrar}>
            <CreditCard className="h-4 w-4 text-slate-500" /> Mi membresía
          </Link>
          <Link href="/" className={fila} role="menuitem" onClick={cerrar}>
            <Globe className="h-4 w-4 text-slate-500" /> Ir a lymbika.com
          </Link>
          {/* Igual que el médico y el panel de clientes: borra lo guardado en el navegador (C11). */}
          <form action={logoutAction} onSubmit={() => limpiarDatosLocales()} className="border-t border-slate-100">
            <TransicionDeFormulario texto="Cerrando sesión…" />
            <button type="submit" className={`${fila} text-red-600`} role="menuitem">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
