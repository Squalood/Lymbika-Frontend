import Image from "next/image";
import { ALIADOS } from "./contenido";

/**
 * Franja «Dónde estamos»: las sedes y organizaciones donde trabaja (lista en
 * `contenido.ts`). Logos con sus colores originales; sin archivo, el nombre a la misma altura.
 */
export default function Aliados() {
  if (ALIADOS.length === 0) return null;
  return (
    <section className="border-b bg-white" aria-labelledby="aliados-titulo">
      <div className="mx-auto max-w-6xl px-5 py-8">
        <p id="aliados-titulo" className="text-center text-sm font-semibold text-navy/70">
          Dónde estamos y con quién trabajamos
        </p>
        {/* Cuadrícula pareja: 2 columnas en celular, 3 en tableta y una fila en escritorio; cada
            logo centrado en una celda del mismo alto. */}
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ALIADOS.map((a) => (
            <li
              key={a.nombre}
              className="flex h-20 items-center justify-center rounded-2xl border border-slate-100 bg-white px-4 shadow-[0_4px_14px_rgba(14,24,64,0.05)]"
            >
              {a.emblema ? (
                <span className="flex h-10 items-center gap-2" title={a.nombre}>
                  <Image src={a.emblema} alt="" width={240} height={240} unoptimized className="h-full w-auto rounded-md" />
                  <span className="font-serif text-3xl font-semibold lowercase leading-none tracking-tight text-[#3b2a22]">
                    {a.texto ?? a.nombre}
                  </span>
                  <span className="sr-only">{a.nombre}</span>
                </span>
              ) : a.logo ? (
                <Image
                  src={a.logo}
                  alt={a.nombre}
                  width={a.ancho ?? 240}
                  height={a.alto ?? 120}
                  unoptimized
                  className={(a.ancho ?? 240) / (a.alto ?? 120) < 1.5 ? "h-14 w-14 object-contain" : "h-auto max-h-11 w-auto max-w-full object-contain"}
                />
              ) : (
                <span className="text-center text-lg font-bold tracking-tight text-navy">{a.nombre}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
