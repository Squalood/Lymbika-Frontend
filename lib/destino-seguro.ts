/**
 * Destino después del login (`callbackUrl`). Solo se aceptan rutas internas
 * ("/dashboard/asistente"): una URL completa o "//otro-sitio.com" convertiría
 * el login en un redireccionador abierto (phishing con nuestro dominio).
 */
export function destinoInterno(valor: unknown, respaldo = "/dashboard"): string {
  if (typeof valor !== "string" || valor.length > 300) return respaldo;
  if (!valor.startsWith("/") || valor.startsWith("//") || valor.startsWith("/\\")) return respaldo;
  // Sin caracteres de control (un salto de línea podría colarse en encabezados).
  if (/[\u0000-\u001f\u007f]/.test(valor)) return respaldo;
  return valor;
}

/**
 * Recién iniciada la sesión, el panel general lleva la marca `entrada`: así el
 * doctor cae directo en su Consultorio, pero puede volver a /dashboard (cuenta,
 * membresía, cerrar sesión) sin que lo regresen.
 */
export const conEntrada = (destino: string) => (destino === "/dashboard" ? "/dashboard?entrada=1" : destino);

/**
 * Cookie corta con el destino del login con Google: el viaje pasa por Google y
 * Strapi, que no conservan el `callbackUrl`, así que se guarda antes de salir
 * (/api/auth/google/iniciar) y se lee en el callback.
 */
export const COOKIE_VOLVER_A = "volver_a";
export const COOKIE_VOLVER_A_CONFIG = {
  maxAge: 10 * 60,
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production" && process.env.HOST !== "localhost",
};
