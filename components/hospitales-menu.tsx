"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useSeleccion } from "@/hooks/use-seleccion";
import { rutaCotizar, unidadDigital } from "@/lib/hospitales-red";
import { HospitalType } from "@/types/hospital";

/**
 * Hospitales de la red (colección `hospital`) en el menú. Los que tienen unidad digital van primero,
 * con «Explorar hospital» y «Cotizar aquí»; los demás abren el cotizador con su sede, conservando la cirugía que ya se eligió. La relación
 * hospital → unidad vive en `lib/hospitales-red.ts`.
 */
const ordenados = (hospitals: HospitalType[]) =>
  [...hospitals].sort((a, b) => Number(!!unidad(b)) - Number(!!unidad(a)));
const unidad = (h: HospitalType) => unidadDigital({ slug: h.slug, nombre: h.hospitalName });

export function HospitalesMenu({ hospitals }: { hospitals: HospitalType[] }) {
  const servicio = useSeleccion()?.servicio;
  const lista = ordenados(hospitals);
  return (
    <div className="w-[640px] p-4">
      <ul className="grid grid-cols-2 gap-2">
        {lista.map((h) => {
          const ruta = unidad(h);
          const foto = (
            <span className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
              {h.imagen?.url && <Image src={h.imagen.url} alt="" fill sizes="64px" className="object-cover" />}
            </span>
          );
          return ruta ? (
            <li key={h.id} className="flex items-center gap-3 rounded-xl bg-primary/5 p-2">
              {foto}
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold">{h.hospitalName}</span>
                <a href={ruta} aria-label={`Explorar ${h.hospitalName}`} className="mr-3 inline-flex min-h-8 items-center font-semibold text-primary hover:underline">Explorar hospital</a>
                <Link href={rutaCotizar({ servicio, hospital: h.hospitalName })} aria-label={`Cotizar en ${h.hospitalName}`} className="inline-flex min-h-8 items-center text-slate-600 hover:underline">Cotizar aquí</Link>
              </span>
            </li>
          ) : (
            <li key={h.id}>
              <Link href={rutaCotizar({ servicio, hospital: h.hospitalName })} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-accent">
                {foto}
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-semibold">{h.hospitalName}</span>
                  <span className="text-slate-600">Cotizar aquí</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/hospitals"
        className="mt-3 flex min-h-11 items-center justify-center gap-1 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:brightness-110"
      >
        Comparar hospitales en Juárez y Delicias <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

/** Lo mismo para el menú del celular. */
export function HospitalesMenuMovil({ hospitals, className }: { hospitals: HospitalType[]; className: string }) {
  const servicio = useSeleccion()?.servicio;
  return (
    <>
      {ordenados(hospitals).map((h) => {
        const ruta = unidad(h);
        return ruta ? (
          <div key={h.id} className="flex items-center justify-between gap-2 rounded-xl bg-primary/5 pr-3">
            <a href={ruta} className={className}>
              <span>
                <span className="block font-semibold">{h.hospitalName}</span>
                <span className="block text-xs text-primary">Explorar hospital</span>
              </span>
            </a>
            <Link href={rutaCotizar({ servicio, hospital: h.hospitalName })} aria-label={`Cotizar en ${h.hospitalName}`} className="flex min-h-11 items-center text-xs font-semibold text-slate-600">Cotizar aquí</Link>
          </div>
        ) : (
          <Link key={h.id} href={rutaCotizar({ servicio, hospital: h.hospitalName })} className={className}>{h.hospitalName}</Link>
        );
      })}
      <Link href="/hospitals" className={`${className} font-semibold text-primary`}>Ver todos, también en Delicias</Link>
    </>
  );
}
