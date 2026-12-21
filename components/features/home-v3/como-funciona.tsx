import { BrainCircuit, UsersRound } from "lucide-react";
import { ETAPAS } from "./contenido";

/** Cómo funciona: las mismas etapas de la tarjeta del hero, más la promesa IA + humano. */
export default function ComoFunciona() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-14 sm:py-20" aria-labelledby="como-titulo">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Cómo funciona</p>
          <h2 id="como-titulo" className="mt-2 text-3xl font-bold tracking-tight text-navy sm:text-4xl">
            Nosotros hacemos que todo se conecte
          </h2>
          <p className="mt-4 text-muted-foreground">
            De la primera valoración al postoperatorio: estudios, cotización, hospital y seguimiento en un solo
            expediente, para que no tengas que perseguir a nadie.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border p-4">
              <BrainCircuit className="h-5 w-5 text-primary" aria-hidden />
              <p className="mt-2 font-semibold text-navy">Tecnología</p>
              <p className="text-sm text-muted-foreground">
                Nuestra plataforma con IA ordena tu caso, precios, citas y documentos.
              </p>
            </div>
            <div className="rounded-2xl border p-4">
              <UsersRound className="h-5 w-5 text-primary" aria-hidden />
              <p className="mt-2 font-semibold text-navy">Personas</p>
              <p className="text-sm text-muted-foreground">
                Un coordinador y médicos reales deciden contigo cada paso.
              </p>
            </div>
          </div>
        </div>

        <ol className="relative grid gap-4 sm:grid-cols-2">
          {ETAPAS.map((etapa, i) => (
            <li key={etapa.titulo} className="rounded-3xl bg-slate-50 p-6">
              <span className="text-sm font-bold text-primary">Paso {i + 1}</span>
              <h3 className="mt-2 text-lg font-semibold text-navy">{etapa.titulo}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{etapa.detalle}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
