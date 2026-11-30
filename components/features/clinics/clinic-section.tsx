/**
 * Bloque con título de la ficha de clínica (diseño nuevo): mismo espaciado y
 * tipografía en el catálogo y en la página de procedimiento.
 */
export default function ClinicSection({
  titulo,
  id,
  className = "",
  children,
}: {
  titulo?: string;
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`scroll-mt-24 pt-8 md:pt-10 ${className}`}>
      {titulo && (
        <h2 className="mb-3 text-xl font-extrabold tracking-tight text-navy md:text-[26px]">{titulo}</h2>
      )}
      {children}
    </section>
  );
}
