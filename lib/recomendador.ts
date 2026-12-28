import type { ProductType } from "@/types/product";

/**
 * Cliente del recomendador de productos (`POST /api/recomendador/chat` de Strapi).
 *
 * El chat corre en el backend (Render), no en una ruta de Next: Amplify corta las peticiones
 * largas y un turno con herramientas tarda varios segundos. El navegador llama directo al
 * backend; no hay sesión ni API key de por medio. Reglas, límites y costos en
 * Lymbika-Backend/docs/recomendador.md.
 */

export type RolChat = "usuario" | "asistente";

/** Tarjeta que manda el backend: misma forma que un producto de la API REST. */
export type ProductoRecomendado = Pick<
  ProductType,
  "id" | "productName" | "slug" | "sal" | "price" | "priceMember" | "conReceta" | "images" | "category"
> & {
  documentId: string;
  /** false = ficha generada por IA, todavía sin revisar por el farmacéutico. */
  fichaRevisada: boolean;
};

export type MensajeChat = {
  rol: RolChat;
  texto: string;
  productos?: ProductoRecomendado[];
};

export type ErrorRecomendador = "APAGADO" | "LIMITE" | "NO_DISPONIBLE" | "INVALIDO" | "RED";

export class FalloRecomendador extends Error {
  constructor(public codigo: ErrorRecomendador) {
    super(codigo);
  }
}

/** El backend solo toma los últimos 12; se manda un poco más por si recorta el inicio. */
const MAX_HISTORIAL = 14;

export async function enviarAlRecomendador(
  historial: MensajeChat[]
): Promise<{ respuesta: string; productos: ProductoRecomendado[] }> {
  let res: Response;
  try {
    res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/recomendador/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Solo texto: las tarjetas de turnos anteriores no le sirven al modelo.
      body: JSON.stringify({
        mensajes: historial.slice(-MAX_HISTORIAL).map(({ rol, texto }) => ({ rol, texto })),
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new FalloRecomendador("RED");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const codigo = json?.error?.code;
    // 403 = falta habilitar el permiso público en Strapi: para el cliente es "no disponible".
    throw new FalloRecomendador(
      codigo === "LIMITE" || codigo === "APAGADO" || codigo === "INVALIDO" ? codigo : "NO_DISPONIBLE"
    );
  }
  return { respuesta: String(json?.respuesta ?? ""), productos: json?.productos ?? [] };
}

export const MENSAJE_DE_ERROR: Record<ErrorRecomendador, string> = {
  APAGADO: "El asistente no está disponible por ahora. Puedes escribirnos por WhatsApp y con gusto te ayudamos.",
  NO_DISPONIBLE: "No pude responder en este momento. Intenta de nuevo en un minuto o escríbenos por WhatsApp.",
  LIMITE: "Llegaste al límite de mensajes por ahora. Intenta más tarde o escríbenos por WhatsApp.",
  INVALIDO: "No pude leer tu mensaje. Intenta escribirlo de nuevo, un poco más corto.",
  RED: "Parece que no hay conexión. Revisa tu internet e intenta de nuevo.",
};

// Se lee como `process.env.X` simple, sin `?.`: es la forma que Next sustituye por el valor al
// compilar. Acepta "true" con mayúsculas o espacios, como se escribe a veces en Amplify.
const VALOR_ACTIVO: string = process.env.NEXT_PUBLIC_RECOMENDADOR ?? "";
export const ASISTENTE_ACTIVO = VALOR_ACTIVO.trim().toLowerCase() === "true";

export const EVENTO_ABRIR = "lymbika:abrir-asistente";

/** Abre el chat desde cualquier parte del sitio y manda `mensaje` como si lo escribiera el cliente. */
export function abrirAsistente(mensaje: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENTO_ABRIR, { detail: mensaje }));
}

/** El cliente pidió un kit en esta conversación (si no, las tarjetas pueden ser alternativas entre sí). */
export const pidioKit = (mensajes: MensajeChat[]) =>
  mensajes.some((m) => m.rol === "usuario" && /\bkits?\b|botiqu[ií]n/i.test(m.texto));

const sustancias = (sal: string | null | undefined) =>
  (sal ?? "")
    .split(/[,/+]/)
    .map((s) => s.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/^[a-z]{4,}/)?.[0])
    .filter((s): s is string => Boolean(s));

/** AINE: dos distintos tampoco van juntos aunque la sustancia no se repita. */
const AINES = ["ibuprofeno", "naproxeno", "acetilsalicilico", "aspirina", "ketoprofeno", "diclofenaco", "ketorolaco", "meloxicam"];

/**
 * ¿Hay sustancia repetida entre estos productos? Dos con paracetamol son sobredosis, y dos
 * antiinflamatorios distintos tampoco van juntos.
 */
export function repiteSustancia(productos: { sal?: string | null }[]): boolean {
  const todas = productos.flatMap((p) => [
    ...new Set(sustancias((p.sal ?? "").replace(/[áa]cido\s+/gi, "")).map((s) => (AINES.includes(s) ? "aine" : s))),
  ]);
  return new Set(todas).size !== todas.length;
}

/** ¿Se puede ofrecer «agregar todo»? Dos o más productos con precio, sin receta y sin repetir sustancia. */
export const kitCompleto = (productos: ProductoRecomendado[]) =>
  productos.length >= 2 && productos.every((p) => !p.conReceta && p.price > 0) && !repiteSustancia(productos);

/** Donde se compra: solo ahí sale la burbuja del asistente, encima del botón de WhatsApp. */
const RUTAS_FARMACIA = ["/shop", "/category/", "/product/", "/search", "/loved-products"];
export const esRutaDeFarmacia = (ruta: string | null) => RUTAS_FARMACIA.some((r) => ruta === r || ruta?.startsWith(r));
