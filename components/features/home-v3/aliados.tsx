import Image from "next/image";
import { ALIADOS } from "./contenido";

/** Franja de logos de organizaciones que trabajan con Lymbika (lista en `contenido.ts`). */
export default function Aliados() {
  if (ALIADOS.length === 0) return null;
  return (
    <section className="border-b bg-white" aria-label="Organizaciones que trabajan con Lymbika">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-5 py-8 sm:flex-row sm:gap-10">
        <p className="shrink-0 text-sm font-semibold text-navy/70">Trabajan con Lymbika</p>
        <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5 sm:justify-start">
          {ALIADOS.map((a) => (
            <li key={a.nombre}>
              <Image
                src={a.logo}
                alt={a.nombre}
                width={a.ancho}
                height={a.alto}
                unoptimized
                className="h-9 w-auto object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0 sm:h-11"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
