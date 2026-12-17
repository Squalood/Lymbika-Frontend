import type { MetadataRoute } from "next";

/**
 * Manifest web para "Agregar a pantalla de inicio" en el teléfono del equipo:
 * abre directo el asistente (/asistente redirige a /dashboard/asistente y
 * proxy.ts pide sesión si hace falta). No toca títulos, descripciones ni
 * canónicas: el SEO público sigue en cada page.tsx.
 *
 * Íconos: apple-touch-icon (180 px, iPhone) y el logo cuadrado en PNG de 192 y
 * 512 px, los tamaños que Chrome pide para ofrecer «Instalar app» en Android.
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
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
