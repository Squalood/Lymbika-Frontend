"use client";

import { useEffect, useRef } from "react";

/**
 * Esfera Lymbika AI (23-dic-2026, rediseño del entorno médico): la identidad visual viva del
 * asistente. Canvas 2D sin dependencias: una esfera de cristal con filamentos que recorren su
 * superficie en 3D (se proyectan con profundidad y se suman con luz), núcleo luminoso y reflejo.
 *
 * Estados (solo los que el frontend ya conoce; no toca la IA ni el micrófono):
 *  reposo · escuchando (dictado activo) · procesando (se manda a la consulta) ·
 *  respondiendo (contesta un caso aquí) · listo (pulso breve al terminar).
 *
 * Rendimiento: densidad de píxeles tope 2, menos filamentos en pantallas chicas, se pausa fuera
 * de la vista y con la pestaña oculta. Con prefers-reduced-motion pinta un solo cuadro quieto.
 */

export type EstadoEsfera = "reposo" | "escuchando" | "procesando" | "respondiendo" | "listo";

// Colores de la marca (marca.tsx): azul eléctrico, turquesa y azul profundo.
const AZUL = [36, 89, 232] as const;
const TURQUESA = [0, 183, 173] as const;

type Ajuste = { velocidad: number; amplitud: number; brillo: number; pulso: number; giro: number };
const AJUSTES: Record<EstadoEsfera, Ajuste> = {
  reposo: { velocidad: 0.22, amplitud: 0.07, brillo: 0.85, pulso: 0.35, giro: 0.12 },
  escuchando: { velocidad: 0.5, amplitud: 0.15, brillo: 1.05, pulso: 2.4, giro: 0.18 },
  procesando: { velocidad: 0.9, amplitud: 0.11, brillo: 1.1, pulso: 1.2, giro: 0.75 },
  respondiendo: { velocidad: 0.45, amplitud: 0.13, brillo: 1.05, pulso: 1.6, giro: 0.28 },
  listo: { velocidad: 0.3, amplitud: 0.09, brillo: 1.25, pulso: 0.6, giro: 0.16 },
};

type Filamento = { ax: number; ay: number; fase: number; onda: number; tono: number; grosor: number };

function crearFilamentos(n: number): Filamento[] {
  // Semilla fija: la esfera se ve igual cada vez (es una marca, no ruido).
  let s = 7;
  const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: n }, (_, i) => ({
    ax: azar() * Math.PI * 2,
    ay: (i / n) * Math.PI + azar() * 0.4,
    fase: azar() * Math.PI * 2,
    onda: 2 + Math.floor(azar() * 2),
    tono: azar(),
    grosor: 0.9 + azar() * 1.1,
  }));
}

const mezcla = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export default function EsferaLymbika({ estado = "reposo", tam = 300, className = "" }: { estado?: EstadoEsfera; tam?: number; className?: string }) {
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const estadoRef = useRef<EstadoEsfera>(estado);
  estadoRef.current = estado;

  useEffect(() => {
    const cv = lienzo.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const lado = tam;
    cv.width = lado * dpr;
    cv.height = lado * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const filamentos = crearFilamentos(lado < 160 ? 8 : 12);
    const PASOS = lado < 160 ? 56 : 96;
    const c = lado / 2;
    const R = lado * 0.36;
    // El ajuste actual se acerca suavemente al del estado: sin saltos entre estados.
    const actual: Ajuste = { ...AJUSTES[estadoRef.current] };
    let t = 0;
    let ultimo = performance.now();
    let cuadro = 0;
    let visible = true;

    const pintar = () => {
      const meta = AJUSTES[estadoRef.current];
      (Object.keys(actual) as (keyof Ajuste)[]).forEach((k) => (actual[k] += (meta[k] - actual[k]) * 0.05));
      const latido = 1 + Math.sin(t * actual.pulso * 2) * 0.018 * (actual.pulso > 1 ? 1.6 : 1);
      const r = R * latido;

      ctx.clearRect(0, 0, lado, lado);

      // Halo ambiental.
      const halo = ctx.createRadialGradient(c, c, r * 0.6, c, c, lado * 0.5);
      halo.addColorStop(0, `rgba(${AZUL.join(",")},${0.16 * actual.brillo})`);
      halo.addColorStop(0.55, `rgba(${TURQUESA.join(",")},${0.07 * actual.brillo})`);
      halo.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, lado, lado);

      // Cuerpo de cristal.
      const cuerpo = ctx.createRadialGradient(c - r * 0.35, c - r * 0.45, r * 0.1, c, c, r);
      cuerpo.addColorStop(0, "rgba(255,255,255,0.95)");
      cuerpo.addColorStop(0.5, "rgba(226,240,255,0.6)");
      cuerpo.addColorStop(0.82, `rgba(${TURQUESA.join(",")},0.08)`);
      cuerpo.addColorStop(1, `rgba(${AZUL.join(",")},0.22)`);
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fillStyle = cuerpo;
      ctx.fill();

      // Núcleo luminoso.
      const nucleo = ctx.createRadialGradient(c, c + r * 0.05, 0, c, c, r * 0.62);
      nucleo.addColorStop(0, `rgba(${TURQUESA.join(",")},${0.2 * actual.brillo})`);
      nucleo.addColorStop(0.5, `rgba(${AZUL.join(",")},${0.14 * actual.brillo})`);
      nucleo.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = nucleo;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fill();

      // Filamentos: curvas onduladas sobre la esfera, giradas en 3D y proyectadas.
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, r * 1.04, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const rot = t * actual.giro;
      const cy = Math.cos(rot), sy = Math.sin(rot);
      for (const f of filamentos) {
        const ca = Math.cos(f.ax + t * 0.05), sa = Math.sin(f.ax + t * 0.05);
        const cb = Math.cos(f.ay), sb = Math.sin(f.ay);
        let px = 0, py = 0, pz = 0;
        for (let i = 0; i <= PASOS; i++) {
          const u = (i / PASOS) * Math.PI * 2;
          const ondula = 1 + actual.amplitud * Math.sin(u * f.onda + f.fase + t * actual.velocidad * 2);
          // Círculo máximo inclinado, con el radio ondulando.
          let x = Math.cos(u) * ondula;
          let y = Math.sin(u) * ondula * 0.35;
          let z = Math.sin(u * 2 + f.fase) * 0.08;
          // Inclinación propia del filamento.
          const y1 = y * cb - z * sb, z1 = y * sb + z * cb;
          y = y1; z = z1;
          const x2 = x * ca - y * sa, y2 = x * sa + y * ca;
          x = x2; y = y2;
          // Giro de toda la esfera.
          const x3 = x * cy + z * sy, z3 = -x * sy + z * cy;
          x = x3; z = z3;
          const sx = c + x * r * 0.94, syy = c + y * r * 0.94;
          if (i > 0) {
            const prof = (z + pz + 2) / 4; // 0 atrás, 1 adelante
            const color = mezcla(AZUL, TURQUESA, Math.min(1, f.tono * 0.6 + prof * 0.55)).join(",");
            const escala = lado / 300;
            // Velo ancho y tenue (la «seda») y encima la hebra fina y brillante.
            ctx.strokeStyle = `rgba(${color},${(0.008 + prof * 0.03) * actual.brillo})`;
            ctx.lineWidth = (4 + prof * 7) * escala * f.grosor;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(sx, syy);
            ctx.stroke();
            ctx.strokeStyle = `rgba(${color},${(0.04 + prof * 0.34) * actual.brillo})`;
            ctx.lineWidth = f.grosor * (0.4 + prof * 1.2) * escala;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(sx, syy);
            ctx.stroke();
          }
          px = sx; py = syy; pz = z;
        }
      }
      ctx.restore();

      // Borde de cristal y reflejo.
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      const borde = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
      borde.addColorStop(0, "rgba(255,255,255,0.9)");
      borde.addColorStop(0.5, `rgba(${AZUL.join(",")},0.18)`);
      borde.addColorStop(1, `rgba(${TURQUESA.join(",")},0.35)`);
      ctx.strokeStyle = borde;
      ctx.lineWidth = Math.max(1, lado / 220);
      ctx.stroke();
      const brillo = ctx.createRadialGradient(c - r * 0.42, c - r * 0.5, 0, c - r * 0.42, c - r * 0.5, r * 0.42);
      brillo.addColorStop(0, "rgba(255,255,255,0.75)");
      brillo.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = brillo;
      ctx.beginPath();
      ctx.ellipse(c - r * 0.38, c - r * 0.48, r * 0.36, r * 0.22, -0.6, 0, Math.PI * 2);
      ctx.fill();
    };

    const bucle = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      t += dt;
      pintar();
      cuadro = requestAnimationFrame(bucle);
    };

    if (quieto) {
      t = 2;
      pintar();
      return;
    }

    const arrancar = () => {
      if (cuadro || !visible || document.hidden) return;
      ultimo = performance.now();
      cuadro = requestAnimationFrame(bucle);
    };
    const parar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = 0;
    };
    const vista = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) arrancar();
      else parar();
    });
    vista.observe(cv);
    const pestana = () => (document.hidden ? parar() : arrancar());
    document.addEventListener("visibilitychange", pestana);
    pintar(); // primer cuadro de inmediato: la esfera se ve aunque la animación tarde en arrancar
    arrancar();
    return () => {
      parar();
      vista.disconnect();
      document.removeEventListener("visibilitychange", pestana);
    };
  }, [tam]);

  const etiqueta: Record<EstadoEsfera, string> = {
    reposo: "Lymbika AI",
    escuchando: "Lymbika AI escuchando",
    procesando: "Lymbika AI preparando la consulta",
    respondiendo: "Lymbika AI respondiendo",
    listo: "Lymbika AI listo",
  };
  return <canvas ref={lienzo} role="img" aria-label={etiqueta[estado]} className={className} style={{ width: tam, height: tam }} />;
}
