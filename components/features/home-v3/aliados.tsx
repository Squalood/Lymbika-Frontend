import Image from "next/image";
import { ALIADOS } from "./contenido";

/**
 * Franja «Dónde estamos»: Lymbika y las sedes y organizaciones donde trabaja (lista en
 * `contenido.ts`). Logos con sus colores originales; sin archivo, el nombre a la misma altura.
 */
export default function Aliados() {
  if (ALIADOS.length === 0) return null;
  return (
    <section className="border-b bg-white" aria-labelledby="aliados-titulo">
      <div className="mx-auto max-w-6xl px-5 py-8">
        <p id="aliados-titulo" className="text-center text-sm font-semibold text-navy/70 sm:text-left">
          Dónde estamos y con quién trabajamos
        </p>
        <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-6 sm:justify-between lg:flex-nowrap lg:gap-x-6">
          {ALIADOS.map((a) => (
            <li key={a.nombre} className="flex h-11 items-center sm:h-12">
              {a.emblema ? (
                <span className="flex h-full items-center gap-2" title={a.nombre}>
                  <Image src={a.emblema} alt="" width={240} height={240} unoptimized className="h-full w-auto rounded-md" />
                  <span className="font-serif text-3xl font-semibold lowercase leading-none tracking-tight text-[#3b2a22] sm:text-4xl">
                    {a.texto ?? a.nombre}
                  </span>
                  <span className="sr-only">{a.nombre}</span>
                </span>
              ) : a.logo && a.conNombre ? (
                <span className="flex h-full items-center gap-2">
                  <span
                    className="h-9 w-9 bg-primary sm:h-10 sm:w-10"
                    style={{
                      WebkitMaskImage: `url(${a.logo})`,
                      maskImage: `url(${a.logo})`,
                      WebkitMaskSize: "contain",
                      maskSize: "contain",
                      WebkitMaskRepeat: "no-repeat",
                      maskRepeat: "no-repeat",
                      WebkitMaskPosition: "center",
                      maskPosition: "center",
                    }}
                    aria-hidden
                  />
                  <span className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{a.nombre}</span>
                </span>
              ) : a.logo ? (
                <Image
                  src={a.logo}
                  alt={a.nombre}
                  width={a.ancho ?? 240}
                  height={a.alto ?? 120}
                  unoptimized
                  className="h-full w-auto object-contain"
                />
              ) : (
                <span className="whitespace-nowrap text-xl font-bold tracking-tight text-navy sm:text-2xl">{a.nombre}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
