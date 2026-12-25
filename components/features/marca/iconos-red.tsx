"use client";

import { useId } from "react";

/**
 * Íconos de «Tu red Lymbika» (23-dic-2026): una familia en SVG propio con la misma luz (arriba a
 * la izquierda), materiales de cristal y metal pulido, perspectiva de tres cuartos y la gama de la
 * marca (azul eléctrico #2459E8, turquesa #00B7AD, azul profundo #102443). Sin imágenes externas.
 */

type P = { tam?: number; className?: string };

function Sombra({ id, cx = 50, cy = 90, rx = 26 }: { id: string; cx?: number; cy?: number; rx?: number }) {
  return (
    <>
      <defs>
        <radialGradient id={id} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#102443" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#102443" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={cx} cy={cy} rx={rx} ry={5} fill={`url(#${id})`} />
    </>
  );
}

/** Cápsula translúcida: mitad azul sólida, mitad turquesa de cristal con gránulos. */
export function IconoCapsula({ tam = 64, className }: P) {
  const u = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" width={tam} height={tam} className={className} aria-hidden>
      <defs>
        <linearGradient id={`${u}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6E93FF" />
          <stop offset="0.45" stopColor="#2459E8" />
          <stop offset="1" stopColor="#163C9E" />
        </linearGradient>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B9FBF6" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#3CCFC6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#00897F" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id={`${u}c`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Sombra id={`${u}s`} cy={88} rx={30} />
      <g transform="rotate(-38 50 50)">
        {/* Mitad turquesa de cristal */}
        <path d="M50 30 H66 a20 20 0 0 1 0 40 H50 Z" fill={`url(#${u}b)`} stroke="#ffffff" strokeOpacity="0.6" strokeWidth="0.8" />
        {[[58, 44, 2.2], [64, 52, 1.8], [70, 46, 1.6], [61, 59, 2], [72, 57, 1.4], [67, 40, 1.3]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" fillOpacity="0.75" />
        ))}
        {/* Mitad azul sólida */}
        <path d="M50 30 H34 a20 20 0 0 0 0 40 H50 Z" fill={`url(#${u}a)`} />
        <rect x="48.5" y="30" width="3" height="40" fill="#0E2F86" opacity="0.35" />
        {/* Reflejo largo */}
        <rect x="22" y="35" width="56" height="4.5" rx="2.25" fill={`url(#${u}c)`} opacity="0.85" />
        <ellipse cx="30" cy="40" rx="5" ry="2.2" fill="#fff" opacity="0.7" />
      </g>
    </svg>
  );
}

/** Matraz de cristal con líquido azul, menisco y burbujas. */
export function IconoMatraz({ tam = 64, className }: P) {
  const u = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" width={tam} height={tam} className={className} aria-hidden>
      <defs>
        <linearGradient id={`${u}v`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#E6F0FF" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id={`${u}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3CCFC6" />
          <stop offset="0.35" stopColor="#2F7BF0" />
          <stop offset="1" stopColor="#1840B0" />
        </linearGradient>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9DB8FF" />
          <stop offset="1" stopColor="#2459E8" />
        </linearGradient>
        <clipPath id={`${u}k`}>
          <path d="M42 18 V42 L24 76 a8 8 0 0 0 7 12 H69 a8 8 0 0 0 7 -12 L58 42 V18 Z" />
        </clipPath>
      </defs>
      <Sombra id={`${u}s`} cy={91} rx={28} />
      {/* Líquido */}
      <g clipPath={`url(#${u}k)`}>
        <path d="M20 60 Q35 56 50 60 T80 60 V95 H20 Z" fill={`url(#${u}l)`} />
        <ellipse cx="50" cy="60" rx="22" ry="3" fill="#B9FBF6" opacity="0.7" />
        {[[44, 72, 2.4], [55, 78, 1.6], [50, 67, 1.4], [60, 70, 1.1], [40, 81, 1.2]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" fillOpacity="0.7" />
        ))}
      </g>
      {/* Cristal */}
      <path d="M42 18 V42 L24 76 a8 8 0 0 0 7 12 H69 a8 8 0 0 0 7 -12 L58 42 V18 Z" fill={`url(#${u}v)`} stroke={`url(#${u}b)`} strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="38" y="13" width="24" height="6" rx="3" fill={`url(#${u}b)`} />
      {/* Reflejos */}
      <path d="M45 22 V43 L31 72" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
      <path d="M66 74 L70 81" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/** Estetoscopio: tubo en degradado azul → turquesa y campana de metal pulido. */
export function IconoEstetoscopio({ tam = 64, className }: P) {
  const u = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" width={tam} height={tam} className={className} aria-hidden>
      <defs>
        <linearGradient id={`${u}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5E86FF" />
          <stop offset="0.55" stopColor="#2459E8" />
          <stop offset="1" stopColor="#00B7AD" />
        </linearGradient>
        <radialGradient id={`${u}m`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#D5DEEC" />
          <stop offset="1" stopColor="#7C8CA6" />
        </radialGradient>
        <radialGradient id={`${u}d`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#B9FBF6" />
          <stop offset="0.6" stopColor="#00B7AD" />
          <stop offset="1" stopColor="#007F78" />
        </radialGradient>
      </defs>
      <Sombra id={`${u}s`} cx={58} cy={91} rx={26} />
      {/* Olivas */}
      <circle cx="26" cy="14" r="4" fill={`url(#${u}m)`} />
      <circle cx="54" cy="14" r="4" fill={`url(#${u}m)`} />
      {/* Tubo */}
      <path d="M26 16 C24 36 30 50 40 54 C50 50 56 36 54 16" fill="none" stroke={`url(#${u}t)`} strokeWidth="5" strokeLinecap="round" />
      <path d="M40 54 C40 72 50 82 62 80 C72 78 76 70 74 62" fill="none" stroke={`url(#${u}t)`} strokeWidth="5.5" strokeLinecap="round" />
      {/* Brillo del tubo */}
      <path d="M27 20 C26 34 31 46 39 50" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <path d="M42 60 C43 72 51 78 60 77" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.6" />
      {/* Campana */}
      <circle cx="74" cy="56" r="12" fill={`url(#${u}m)`} />
      <circle cx="74" cy="56" r="8" fill={`url(#${u}d)`} />
      <ellipse cx="71" cy="52.5" rx="3.5" ry="2" fill="#fff" opacity="0.8" />
    </svg>
  );
}

/** Lámpara quirúrgica: cúpula de metal, panel de luz turquesa y brazo articulado. */
export function IconoLampara({ tam = 64, className }: P) {
  const u = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" width={tam} height={tam} className={className} aria-hidden>
      <defs>
        <linearGradient id={`${u}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.4" stopColor="#DCE5F2" />
          <stop offset="1" stopColor="#8796AE" />
        </linearGradient>
        <radialGradient id={`${u}l`} cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#B9FBF6" />
          <stop offset="1" stopColor="#00B7AD" />
        </radialGradient>
        <linearGradient id={`${u}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#00B7AD" stopOpacity="0.32" />
          <stop offset="1" stopColor="#2459E8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${u}b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2459E8" />
          <stop offset="1" stopColor="#102443" />
        </linearGradient>
      </defs>
      {/* Haz de luz */}
      <path d="M30 56 L18 92 H82 L70 56 Z" fill={`url(#${u}h)`} />
      {/* Brazo */}
      <path d="M50 8 V20 C50 24 54 26 58 24" fill="none" stroke={`url(#${u}b)`} strokeWidth="4" strokeLinecap="round" />
      <circle cx="50" cy="8" r="3.5" fill="#102443" />
      <rect x="46" y="22" width="8" height="10" rx="3" fill={`url(#${u}b)`} />
      {/* Cúpula */}
      <path d="M22 54 C22 38 35 30 50 30 C65 30 78 38 78 54 Z" fill={`url(#${u}c)`} />
      <ellipse cx="50" cy="54" rx="28" ry="7" fill="#8796AE" />
      <ellipse cx="50" cy="54" rx="24" ry="5.4" fill={`url(#${u}l)`} />
      {/* LEDs */}
      {[-14, -7, 0, 7, 14].map((dx, i) => (
        <circle key={i} cx={50 + dx} cy={54 + (Math.abs(dx) > 10 ? -0.6 : 0)} r="1.5" fill="#ffffff" opacity="0.95" />
      ))}
      {/* Reflejo */}
      <path d="M30 46 C32 39 39 35 46 34" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}
