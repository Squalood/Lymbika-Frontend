/**
 * Ola de marca (lima + el color de la sección vecina) para pasar de una sección clara a una de
 * color sin corte recto, como en la portada. Va en una sección `relative` SIN `overflow-hidden`: se
 * sale 2 px a propósito, porque recortada a medio pixel dejaba una rayita del color de la sección.
 */
export default function Ola({ lado, relleno }: { lado: "arriba" | "abajo"; relleno: string }) {
  return (
    <svg
      className={`pointer-events-none absolute inset-x-0 h-10 w-full sm:h-16 ${lado === "arriba" ? "-top-0.5 rotate-180" : "-bottom-0.5"}`}
      viewBox="0 0 400 60"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d="M0 16 C120 -4 250 36 400 6 V40 H0Z" fill="#c8f031" />
      <path d="M0 28 C130 10 260 46 400 18 V60 H0Z" fill={relleno} />
    </svg>
  );
}
