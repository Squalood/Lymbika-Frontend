import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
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
