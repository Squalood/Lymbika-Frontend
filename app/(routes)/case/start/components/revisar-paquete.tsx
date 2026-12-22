"use client";
import Image from "next/image";
import { Building2, Check, CreditCard, Headset, Hospital, Stethoscope, TestTube2, CalendarHeart } from "lucide-react";
import { formatPrice } from "@/lib/format-price";
import { mensualidadMinima } from "@/lib/financiamiento";
import type { OpcionCaso } from "@/lib/case/opciones";
import { Pastillas } from "./pastillas";

export type Pago = "contado" | "meses" | "seguro";
export type Valoracion = "esta-semana" | "proxima-semana" | "despues";

export const PAGOS: { value: Pago; label: string }[] = [
  { value: "contado", label: "De contado" },
  { value: "meses", label: "A meses con tarjeta" },
  { value: "seguro", label: "Con mi seguro" },
];
export const VALORACIONES: { value: Valoracion; label: string }[] = [
  { value: "esta-semana", label: "Esta semana" },
  { value: "proxima-semana", label: "La próxima" },
  { value: "despues", label: "Lo veo con el coordinador" },
];

type Props = {
  procedimiento: string;
  opcion: OpcionCaso | null;
  ciudad: string;
  cuandoTexto: string;
  pago: Pago | null;
  onPago: (p: Pago) => void;
  valoracion: Valoracion | null;
  onValoracion: (v: Valoracion) => void;
};

/**
 * «Revisa tu paquete», el paso que en Expedia va antes de los datos del viajero (Dr. Parra,
 * 21-dic-2026: «falta darle la secuencia completa»): qué compras y qué incluye, cómo lo vas a
 * pagar, cuándo quieres la valoración y la ruta completa hasta el alta. No cobra: el apartado lo
 * cierra el coordinador.
 */
export function RevisarPaquete({ procedimiento, opcion, ciudad, cuandoTexto, pago, onPago, valoracion, onValoracion }: Props) {
  const mensual = opcion?.precio ? mensualidadMinima(opcion.precio) : null;
  const lugar = opcion?.lugar ?? "El hospital que te recomendemos";
  const ruta = [
    { icono: Headset, titulo: "Tu coordinador te escribe", texto: "Hoy mismo, por WhatsApp. Es tu contacto de principio a fin." },
    { icono: Stethoscope, titulo: "Valoración con el cirujano", texto: "Confirma si la necesitas y cierra el precio por escrito." },
    { icono: TestTube2, titulo: "Estudios preoperatorios", texto: "Te decimos cuáles y dónde; los subes a tu caso." },
    { icono: Hospital, titulo: `Cirugía en ${lugar}`, texto: `Apartamos fecha, quirófano y equipo médico${cuandoTexto ? ` (${cuandoTexto.toLowerCase()})` : ""}.` },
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
            <p className="text-xs text-muted-foreground">Total de referencia</p>
            <p className="text-2xl font-bold tracking-tight text-navy">{opcion?.precio ? formatPrice(opcion.precio, 0) : "Por confirmar"}</p>
          </div>
          {mensual && (
            <p className="text-right text-sm font-semibold text-primary">
              o {formatPrice(mensual.monthly, 0)}
              <span className="block text-xs font-medium">al mes a {mensual.meses} meses</span>
            </p>
          )}
        </div>
      </section>

      <section className="space-y-5 rounded-3xl bg-white p-5 shadow-sm">
        <Pastillas titulo="¿Cómo lo quieres pagar?" opciones={PAGOS} value={pago} onChange={onPago} />
        {pago === "meses" && (
          <p className="-mt-2 flex gap-2 rounded-2xl bg-primary/5 p-3 text-xs text-navy">
            <CreditCard className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            Con tarjeta de crédito participante, hasta 18 meses. El banco cobra sobretasa; te la decimos antes de pagar.
          </p>
        )}
        <Pastillas titulo="¿Cuándo quieres tu valoración?" opciones={VALORACIONES} value={valoracion} onChange={onValoracion} />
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
