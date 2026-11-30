/**
 * Clases de botón de la ficha de clínica (diseño nuevo). Son píldoras más
 * altas que el Button de shadcn (50 px, pensadas para pacientes mayores en
 * móvil), por eso no se usa ese componente.
 */
const BASE =
  "inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full px-5 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export const BOTON = {
  primario: `${BASE} bg-primary text-primary-foreground hover:bg-primary/90`,
  blanco: `${BASE} bg-white text-navy hover:bg-white/90`,
  whatsapp: `${BASE} bg-[#25D366] text-white hover:bg-[#1fb857]`,
  fantasma: `${BASE} border-[1.5px] bg-white text-navy hover:border-primary/40`,
  /** Se suma a cualquiera de los anteriores. */
  chico: "min-h-[42px] px-4 text-sm",
};
