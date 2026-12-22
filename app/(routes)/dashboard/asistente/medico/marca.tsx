/**
 * Marca del entorno profesional (dic-2026, visión «Lymbika OS»: el logo negro se sentía
 * genérico). Mismo isotipo (máscara del SVG original, sin redibujarlo) en degradado azul
 * tecnológico → turquesa; «Lymbika» en azul profundo, «Health» en turquesa y un «OS» discreto.
 * Solo en el entorno del médico: el sitio público no cambia.
 */
export const COLOR = { profundo: "#102443", azul: "#2459E8", turquesa: "#00B7AD", fondo: "#F7F9FC" } as const;

export function Isotipo({ tam = 28 }: { tam?: number }) {
  return (
    <span
      aria-hidden
      className="inline-block shrink-0"
      style={{
        width: tam,
        height: tam,
        background: `linear-gradient(135deg, ${COLOR.azul} 15%, ${COLOR.turquesa} 90%)`,
        WebkitMaskImage: "url(/logos/isotipo-lymbika.svg)",
        maskImage: "url(/logos/isotipo-lymbika.svg)",
        WebkitMaskSize: "contain",
        maskSize: "contain",
        WebkitMaskRepeat: "no-repeat",
        maskRepeat: "no-repeat",
      }}
    />
  );
}

export default function MarcaLymbika({ compacta = false }: { compacta?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label="Lymbika Health OS">
      <Isotipo tam={compacta ? 26 : 30} />
      {!compacta && (
        <span className="flex items-baseline gap-1 leading-none">
          <span className="text-[19px] font-extrabold tracking-tight" style={{ color: COLOR.profundo }}>Lymbika</span>
          <span className="text-[19px] font-medium tracking-tight" style={{ color: COLOR.turquesa }}>Health</span>
          <span className="ml-0.5 rounded-md border border-[#2459E8]/25 px-1 py-px text-[10px] font-bold tracking-wider text-[#2459E8]">OS</span>
        </span>
      )}
    </span>
  );
}
