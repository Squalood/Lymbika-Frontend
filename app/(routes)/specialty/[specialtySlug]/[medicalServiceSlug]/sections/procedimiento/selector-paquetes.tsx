"use client";

import { Check, X } from "lucide-react";
import ClinicSection from "@/components/features/clinics/clinic-section";
import { pesos, precioDe, tienePrecio, tituloDePaquete } from "@/lib/clinic-catalog";
import { usePaquete } from "./paquete-context";

type Textos = {
  paquetes: string;
  incluye: string;
  noIncluye: string;
  hospital: string;
  hospitalNota: string;
  notaPrecio: string;
  precioTotal: string;
  sinPrecio: string;
};

const textosDe = (lista: { id: number; text: string | null }[] | null) =>
  (lista ?? []).filter((x): x is { id: number; text: string } => !!x.text);

/** Paquetes del procedimiento: pestañas, qué incluye y (si aplica) elección de hospital. */
export default function SelectorPaquetes({ textos, hospitales }: { textos: Textos; hospitales: string[] }) {
  const { paquetes, paquete, indice, setIndice, hospital, sedeFija, setHospital } = usePaquete();
  const incluye = textosDe(paquete.items).filter(x => !sedeFija || !/^\s*paciente\s/i.test(x.text));
  const noIncluye = textosDe(paquete.noIncluye);
  // Con paquetes de varias clínicas, la pestaña dice de cuál es cada uno.
  const variasClinicas = new Set(paquetes.map((p) => p.clinic?.slug)).size > 1;
  const pestana = (p: typeof paquete) =>
    variasClinicas && p.clinic ? `${tituloDePaquete(p)} · ${p.clinic.title.trim()}` : tituloDePaquete(p);

  return (
    <ClinicSection titulo={textos.paquetes} id="paquetes">
        {sedeFija ? (
          <p className="mb-3 font-bold text-navy">Hospital del paquete · {hospital}</p>
        ) : hospitales.length > 0 && (
          <>
            <div className="mb-2 mt-3 text-sm font-extrabold text-navy">{textos.hospital}</div>
            <div className="flex flex-wrap gap-2">
              {hospitales.map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={h === hospital}
                  onClick={() => setHospital(h)}
                  className={`inline-flex min-h-[40px] items-center rounded-full border-[1.5px] px-3.5 text-[13.5px] font-extrabold transition-colors ${
                    h === hospital ? "border-primary bg-primary text-primary-foreground" : "bg-white text-navy hover:border-primary/40"
                  }`}
                >
                  {h}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[12.5px] text-muted-foreground">{textos.hospitalNota} La sede y el equipo se confirman al cotizar.</p>
          </>
        )}

      {paquetes.length > 1 && (
        <div role="tablist" className="flex gap-0.5 overflow-x-auto rounded-2xl bg-[#F1F3FA] p-1">
          {paquetes.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={i === indice}
              onClick={() => setIndice(i)}
              className={`min-h-[42px] flex-1 whitespace-nowrap rounded-xl px-3 text-[13px] font-extrabold transition-colors ${
                i === indice ? "bg-white text-primary shadow-sm" : "text-muted-foreground hover:text-navy"
              }`}
            >
              {pestana(p)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2.5 rounded-3xl border-[1.5px] border-primary bg-white p-4 shadow-[0_12px_30px_rgba(31,85,214,.14)] md:p-6">
        {paquete.doctor?.doctorName && <p className="mb-2 text-sm font-bold text-primary">{paquete.doctor.doctorName}</p>}
        {paquete.badgePrestigio && (
          <span className="inline-block rounded-lg bg-primary/10 px-2 py-1 text-xs font-extrabold text-primary">
            {paquete.badgePrestigio}
          </span>
        )}
        <div className="mt-1 text-[19px] font-extrabold text-navy">{tituloDePaquete(paquete)}</div>
        <div className="mt-1.5 text-[28px] font-extrabold tracking-tight text-navy">
          {tienePrecio(paquete) ? (
            <>
              {pesos(precioDe(paquete))}
              {paquete.periodo && (
                <small className="ml-1 text-sm font-medium tracking-normal text-muted-foreground">{paquete.periodo}</small>
              )}
              <span className="block text-[13px] font-medium tracking-normal text-muted-foreground">
                {paquete.detallePrecio || textos.precioTotal}
              </span>
            </>
          ) : (
            paquete.textoSinPrecio || textos.sinPrecio
          )}
        </div>

        {(incluye.length > 0 || noIncluye.length > 0) && (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {incluye.length > 0 && (
              <div>
                <b className="text-sm font-bold text-navy">{textos.incluye}</b>
                <ul>
                  {incluye.map((x) => (
                    <li key={x.id} className="mt-2 flex items-start gap-2.5 text-[14.5px] leading-snug">
                      <Check className="mt-0.5 size-[18px] shrink-0 text-primary" strokeWidth={2.6} aria-hidden />
                      {x.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {noIncluye.length > 0 && (
              <div>
                <b className="text-sm font-bold text-navy">{textos.noIncluye}</b>
                <ul>
                  {noIncluye.map((x) => (
                    <li key={x.id} className="mt-2 flex items-start gap-2.5 text-[14.5px] leading-snug text-muted-foreground">
                      <X className="mt-0.5 size-4 shrink-0 text-destructive" strokeWidth={2.4} aria-hidden />
                      {x.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <p className="mt-3 text-[12.5px] text-muted-foreground">{paquete.package_note || textos.notaPrecio}</p>
      </div>
    </ClinicSection>
  );
}
