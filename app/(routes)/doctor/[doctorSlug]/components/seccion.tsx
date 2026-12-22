import type { ReactNode } from "react";

/** Encabezado de sección de la home v3: kicker en azul y título en navy. */
export default function Seccion({
  id,
  kicker,
  titulo,
  children,
}: {
  id: string;
  kicker: string;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 px-5 py-8 sm:px-0 sm:py-10" aria-labelledby={`${id}-titulo`}>
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">{kicker}</p>
      <h2 id={`${id}-titulo`} className="mt-1 text-2xl font-bold tracking-tight text-navy sm:text-3xl">
        {titulo}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}
