import { Check, Headset, ShieldCheck } from "lucide-react";
import { whatsappLink } from "@/lib/site-config";
import { SEGUROS_CONCIERGE } from "./contenido";

const ICONOS = { seguro: ShieldCheck, concierge: Headset };

/** Seguro de gastos médicos y concierge médico (Dr. Parra, 21-dic-2026). Cada tarjeta abre WhatsApp con su mensaje. */
export default function SegurosConcierge({ whatsapp }: { whatsapp: string }) {
  return (
    <section id="seguros" className="scroll-mt-24 bg-white" aria-labelledby="seguros-titulo">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
        <h2 id="seguros-titulo" className="max-w-2xl text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
          {SEGUROS_CONCIERGE.titulo}
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {SEGUROS_CONCIERGE.servicios.map((s) => {
            const Icono = ICONOS[s.clave];
            const oscuro = s.clave === "concierge";
            return (
              <article key={s.clave} className={`flex flex-col rounded-3xl p-6 sm:p-8 ${oscuro ? "bg-navy text-white" : "bg-slate-100 text-navy"}`}>
                <Icono className={`h-8 w-8 ${oscuro ? "text-sky-300" : "text-primary"}`} aria-hidden />
                <h3 className="mt-4 text-2xl font-bold">{s.titulo}</h3>
                <p className={`mt-1 ${oscuro ? "text-blue-100" : "text-slate-600"}`}>{s.detalle}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {s.incluye.map((x) => (
                    <li key={x} className="flex gap-2.5">
                      <Check className={`mt-0.5 h-5 w-5 shrink-0 ${oscuro ? "text-sky-300" : "text-primary"}`} aria-hidden /> {x}
                    </li>
                  ))}
                </ul>
                <a
                  href={whatsappLink(whatsapp, s.mensaje)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-6 flex min-h-12 items-center justify-center rounded-full px-6 font-semibold ${oscuro ? "bg-white text-navy hover:bg-blue-50" : "bg-primary text-white hover:brightness-110"}`}
                >
                  {s.accion}
                </a>
                {s.nota && <p className="mt-3 text-xs text-slate-500">{s.nota}</p>}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
