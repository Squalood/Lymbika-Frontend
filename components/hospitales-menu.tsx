"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { HospitalType } from "@/types/hospital";

/**
 * Menú «Hospitales» del navbar con los hospitales de la red (colección `hospital`). Se usa cuando
 * no hay clínicas publicadas: el disparador se llama «Hospitales» en Strapi (`clinics_trigger`) y
 * desde dic-2026 la colección `clinic` llega vacía, así que el menú salía en blanco.
 * Star Médica y UME llevan a su subsitio (route handler: `<a>`, no `next/link`); los demás, a
 * «Coordinar mi caso» con el hospital ya elegido (`/case/start?hospital=`).
 */
const SUBSITIO: Record<string, string> = {
  "star-medica": "/star-medica-juarez",
  ume: "/ume-juarez",
};

const NIVEL: Record<HospitalType["precio"], string> = {
  economico: "$",
  estandar: "$$",
  premium: "$$$",
};

/** Subsitio si lo tiene; si no, la coordinación con ese hospital ya elegido. */
const destino = (h: HospitalType) =>
  (h.slug && SUBSITIO[h.slug]) || `/case/start?hospital=${encodeURIComponent(h.hospitalName)}`;

export function HospitalesMenu({ hospitals }: { hospitals: HospitalType[] }) {
  return (
    <div className="w-[640px] p-4">
      <ul className="grid grid-cols-2 gap-2">
        {hospitals.slice(0, 8).map((h) => (
          <li key={h.id}>
            <a
              href={destino(h)}
              className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-accent"
            >
              <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                {h.imagen?.url && (
                  <Image src={h.imagen.url} alt="" fill sizes="64px" className="object-cover" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{h.hospitalName}</span>
                <span className="text-xs text-muted-foreground">
                  Ciudad Juárez{h.precio && NIVEL[h.precio] ? ` · ${NIVEL[h.precio]}` : ""}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <Link
        href="/hospitals"
        className="mt-3 flex items-center justify-center gap-1 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110"
      >
        Ver todos los hospitales <ChevronRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

/** Lo mismo para el menú del celular: una lista de enlaces. */
export function HospitalesMenuMovil({ hospitals, className }: { hospitals: HospitalType[]; className: string }) {
  return (
    <>
      {hospitals.map((h) => (
        <a key={h.id} href={destino(h)} className={className}>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
          {h.hospitalName}
        </a>
      ))}
      <Link href="/hospitals" className={className}>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
        Ver todos los hospitales
      </Link>
    </>
  );
}
