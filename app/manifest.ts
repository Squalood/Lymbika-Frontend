import type { MetadataRoute } from "next";

/**
 * Manifest web para "Agregar a pantalla de inicio" en el teléfono del equipo:
 * abre directo el asistente (/asistente redirige a /dashboard/asistente y
 * proxy.ts pide sesión si hace falta). No toca títulos, descripciones ni
 * canónicas: el SEO público sigue en cada page.tsx.
 *
 * Íconos: los que ya usa el sitio (apple-touch-icon de 180 px y el logo
 * cuadrado de 1280 px).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/asistente",
    name: "Lymbika Asistente",
    short_name: "Asistente",
    description: "Pendientes del día, notas de casos y propuestas para aprobar.",
    start_url: "/asistente",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    // Primario del sitio (hsl(227.6 76% 42.5%) en app/globals.css).
    theme_color: "#1a3cbf",
    lang: "es-MX",
    icons: [
      { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/logo-lymbika.jpg", sizes: "1280x1280", type: "image/jpeg" },
    ],
  };
}
