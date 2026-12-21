import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  // Solo en `npm run dev`: deja abrir el sitio desde el teléfono con la IP de la PC en la
  // red local (http://192.168.x.x:3000). Next 16 bloquea con 403 el JavaScript de /_next/*
  // pedido desde otro origen que no sea localhost, y en el teléfono la página cargaba sin
  // sus partes interactivas (dic-2026). El build y producción no usan esta opción.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  experimental: {
    // Sin caché persistente de Turbopack en dev (Next 16 la trae activa). En
    // esta máquina se corrompió dos veces al cerrarse el dev server a media
    // compilación (nov-2026): al volver a arrancar lanzaba cientos de workers
    // postcss.js y llenaba la RAM. Cuesta unos segundos más al arrancar; el
    // build y producción no la usan.
    turbopackFileSystemCacheForDev: false,
  },
  // Rutas viejas que se redirigen para no romper enlaces compartidos, anuncios
  // ni lo que Google ya tenía indexado.
  async redirects() {
    return [
      // /surgery se retiró (oct-2026): las cirugías viven en /specialty.
      { source: "/surgery", destination: "/specialty", permanent: true },
      { source: "/surgery/:path*", destination: "/specialty", permanent: true },
      // /healthHubs se renombró a /for-doctors (nov-2026).
      { source: "/healthHubs", destination: "/for-doctors", permanent: true },
      // La landing de la sucursal pasó al diseño de las farmacias (21-dic-2026). Solo la raíz:
      // las páginas de cada doctor (/schedules/<slug>) se quedan.
      { source: "/schedules", destination: "/farmacia-lymbika-juarez", permanent: true },
      // Atajo del equipo (y start_url del manifest). Temporal a propósito: si
      // el asistente cambia de lugar, el navegador no se queda con el destino.
      // La sesión la exige proxy.ts al llegar a /dashboard.
      { source: "/asistente", destination: "/dashboard/asistente", permanent: false },
    ];
  },
  images: {
    // El resize no lo hace el optimizador de Next: en CloudFront cada variante
    // ya existe subida. Ver lib/media.ts
    loader: "custom",
    loaderFile: "./lib/media-loader.ts",
    // Estos anchos son exactamente las variantes que hay en el bucket. Si se
    // agrega uno aqui hay que generarlo y subirlo, o esas imagenes daran 404.
    deviceSizes: [640, 1080, 1920],
    imageSizes: [128, 384],
    remotePatterns: [
      { protocol: "https", hostname: "*.cloudfront.net", port: "", pathname: "/**" },
    ],
  },
};

export default nextConfig;
