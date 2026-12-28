"use client";
import Image from "next/image";
import { Building2, Check, CreditCard, Headset, Hospital, ShieldCheck, Stethoscope, TestTube2, CalendarHeart } from "lucide-react";
import { formatPrice } from "@/lib/format-price";
import { mensualidadMinima, planesFinanciamiento } from "@/lib/financiamiento";
import { HOSPITAL_POR_CONFIRMAR, type OpcionCaso } from "@/lib/case/opciones";
import { Pastillas } from "./pastillas";

export type Pago = "contado" | "meses" | "seguro";

export const PAGOS: { value: Pago; label: string }[] = [
  { value: "contado", label: "De contado" },
  { value: "meses", label: "A meses con tarjeta" },
  { value: "seguro", label: "Con mi seguro" },
];

type Props = {
  procedimiento: string;
  opcion: OpcionCaso | null;
  ciudad: string;
  pago: Pago | null;
  onPago: (p: Pago) => void;
};

/**
 * «Revisa tu paquete», el paso que en Expedia va antes de los datos del viajero (Dr. Parra,
 * 21-dic-2026: «falta darle la secuencia completa»): qué incluye, cómo prefiere pagarlo (opcional)
 * y la ruta completa hasta el alta. Sin preguntas de fecha: la marcan la valoración y el hospital.
 * No cobra: el apartado lo cierra el coordinador.
 */
export function RevisarPaquete({ procedimiento, opcion, ciudad, pago, onPago }: Props) {
  const mensual = opcion?.precio ? mensualidadMinima(opcion.precio) : null;
  const lugar = opcion?.lugar ?? "El hospital que te recomendemos";
  const ruta = [
    { icono: Headset, titulo: "Tu coordinador te escribe", texto: "Por WhatsApp. Es tu contacto de principio a fin." },
    { icono: Stethoscope, titulo: "Valoración con el cirujano", texto: "Confirma si la necesitas y cierra el precio por escrito." },
    { icono: TestTube2, titulo: "Estudios preoperatorios", texto: "Te decimos cuáles y dónde; los subes a tu caso." },
    { icono: Hospital, titulo: lugar === HOSPITAL_POR_CONFIRMAR ? "Cirugía en el hospital que confirmes" : `Cirugía en ${lugar}`, texto: "La fecha se acuerda contigo según la valoración y la disponibilidad del hospital." },
    { icono: CalendarHeart, titulo: "Alta y seguimiento", texto: "Revisiones posoperatorias y tu coordinador al pendiente." },
  ];

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="flex gap-3 p-5">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-primary/10">
            {opcion?.foto ? (
              <Image src={opcion.foto} alt="" fill sizes="64px" className="object-cover" />
            ) : (
              <Building2 className="absolute inset-0 m-auto h-7 w-7 text-primary" aria-hidden />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Tu paquete</p>
            <p className="text-lg font-bold leading-tight text-navy">{procedimiento}</p>
            <p className="text-sm text-muted-foreground">
              {lugar} · {ciudad}
            </p>
            {!!opcion?.doctores?.length && <p className="text-sm text-navy">Con {opcion.doctores.join(" o ")}</p>}
          </div>
        </div>
        {opcion && opcion.incluye.length > 0 && (
          <ul className="grid gap-1.5 border-t px-5 py-4 text-sm sm:grid-cols-2">
            {opcion.incluye.map((c, i) => (
              <li key={i} className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden /> {c}
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end justify-between gap-3 border-t bg-slate-50 px-5 py-4">
          <div>
            <p className="text-xs text-muted-foreground">Total de referencia{opcion?.desde ? ", desde" : ""}</p>
            <p className="text-2xl font-bold tracking-tight text-navy">{opcion?.precio ? formatPrice(opcion.precio, 0) : "Precio por confirmar"}</p>
            {opcion && !opcion.precio && (
              <p className="mt-1 text-sm text-navy">Todavía no hay precio publicado en {opcion.lugar}. Un coordinador te lo confirma por escrito, con lo que incluye.</p>
            )}
          </div>
          {mensual && (
            <p className="text-right text-sm font-semibold text-primary">
              o {formatPrice(mensual.monthly, 0)}
              <span className="block text-xs font-medium">al mes a {mensual.meses} meses</span>
            </p>
          )}
        </div>
      </section>

      <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
        <Pastillas titulo="¿Cómo prefieres pagarlo? (opcional)" opciones={PAGOS} value={pago} onChange={onPago} />
        {pago === "meses" && (
          <div className="-mt-2 rounded-2xl bg-primary/5 p-3 text-xs text-navy">
            <p className="flex gap-2">
              <CreditCard className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              Con tarjeta de crédito participante, hasta 18 meses. El banco cobra sobretasa; te la decimos antes de pagar.
            </p>
            {opcion?.precio && mensual && (
              <table className="mt-3 w-full text-sm">
                <caption className="sr-only">Mensualidad y total por plazo</caption>
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-1 font-medium">Plazo</th>
                    <th className="pb-1 text-right font-medium">Al mes</th>
                    <th className="pb-1 text-right font-medium">Total financiado</th>
                  </tr>
                </thead>
                <tbody>
                  {planesFinanciamiento(opcion.precio).map((p) => (
                    <tr key={p.meses} className="border-t border-primary/10">
                      <td className="py-1.5">{p.meses} meses</td>
                      <td className="py-1.5 text-right font-semibold">{formatPrice(p.monthly, 0)}</td>
                      <td className="py-1.5 text-right">{formatPrice(p.total, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
        {pago === "seguro" && (
          <p className="-mt-2 flex gap-2 rounded-2xl bg-primary/5 p-3 text-xs text-navy">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            Ten a la mano tu póliza y la indicación del médico. Un coordinador revisa contigo los requisitos; la cobertura, el deducible y el coaseguro los define tu aseguradora.
          </p>
        )}
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="font-bold text-navy">Tu ruta completa</h2>
        <ol className="relative mt-4 space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-0.5 before:bg-primary/15">
          {ruta.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo} className="relative flex gap-3">
              <span className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                <Icono className="h-4 w-4" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold text-navy">{titulo}</span>
                <span className="block text-sm text-muted-foreground">{texto}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
