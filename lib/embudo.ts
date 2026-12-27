/**
 * Medición del embudo de cirugía (Dr. Parra, 23-dic-2026): landing → cotizador → pago de $899.
 * Manda cada paso a GA4 (nombres estándar de comercio cuando existen) y al pixel de Meta
 * (eventos estándar, para que los anuncios optimicen hacia pagos y no solo visitas).
 *
 * Reglas: nunca lanza (adblock o scripts sin cargar no tumban la pantalla), nunca manda datos
 * del paciente (nombre, teléfono, relato): solo procedimiento, hospital, precio y el paso.
 * Los scripts de `app/layout.tsx` cargan `afterInteractive`: si aún no están, reintenta unos segundos.
 */

const MONEDA = "MXN";

type Item = { slug: string; nombre: string; precio?: number | null; hospital?: string | null };

type EventoEmbudo =
  | { tipo: "ver_procedimiento"; item: Item }
  | { tipo: "cotizador_abierto"; servicio: string | null; origen: string | null; directoAPaquete: boolean }
  | { tipo: "elige_procedimiento"; item: Item }
  | { tipo: "cotizador_paso"; paso: string }
  | { tipo: "elige_paquete"; item: Item }
  | { tipo: "accion"; accion: "valoracion" | "guardar" | "dudas" | "recuperar"; item: Item | null }
  | { tipo: "lead"; accion: "valoracion" | "guardar"; item: Item | null }
  | { tipo: "inicia_pago"; monto: number; item: Item | null }
  | { tipo: "error"; donde: "caso" | "pago"; motivo: string }
  | { tipo: "pago_confirmado"; folio: string; monto: number; servicio: string | null }
  /** Accesos de la home (23-dic-2026): a dónde fue, sin texto del paciente. */
  | { tipo: "acceso"; destino: "cirugias" | "especialistas" | "estudios" | "farmacia" | "receta" | "orientacion"; resultado?: string }
  /** Forma de pago elegida en «Revisa tu paquete» (contado, meses o seguro). */
  | { tipo: "elige_pago"; forma: string; servicio: string | null };

type Fbq = (accion: "track" | "trackCustom", evento: string, datos?: Record<string, unknown>, opciones?: { eventID?: string }) => void;

function itemGA(i: Item) {
  return {
    item_id: i.slug,
    item_name: i.nombre,
    item_category: "cirugia",
    ...(i.hospital && { item_variant: i.hospital }),
    ...(i.precio ? { price: i.precio } : {}),
  };
}

function datosMeta(i: Item | null, valor?: number | null) {
  return {
    content_type: "product",
    ...(i && { content_ids: [i.slug], content_name: i.nombre }),
    ...(valor ? { value: valor, currency: MONEDA } : {}),
  };
}

/** Traduce un evento del embudo a sus llamadas de GA4 y Meta. */
function traducir(e: EventoEmbudo): { ga?: [string, Record<string, unknown>]; meta?: [string, Record<string, unknown>, string?]; metaCustom?: boolean } {
  switch (e.tipo) {
    case "ver_procedimiento":
      return {
        ga: ["view_item", { currency: MONEDA, value: e.item.precio ?? 0, items: [itemGA(e.item)] }],
        meta: ["ViewContent", datosMeta(e.item, e.item.precio)],
      };
    case "cotizador_abierto":
      return { ga: ["cotizador_abierto", { servicio: e.servicio ?? "ninguno", origen: e.origen ?? "directo", directo_a_paquete: e.directoAPaquete }] };
    case "elige_procedimiento":
      return {
        ga: ["select_item", { item_list_name: "cotizador", items: [itemGA(e.item)] }],
        meta: ["Search", { search_string: e.item.nombre, content_ids: [e.item.slug] }],
      };
    case "cotizador_paso":
      return { ga: ["cotizador_paso", { paso: e.paso }] };
    case "elige_paquete":
      return {
        ga: ["add_to_cart", { currency: MONEDA, value: e.item.precio ?? 0, items: [itemGA(e.item)] }],
        meta: ["AddToCart", datosMeta(e.item, e.item.precio)],
      };
    case "accion":
      return {
        ga: ["cotizador_accion", { accion: e.accion, ...(e.item && { servicio: e.item.slug }) }],
        ...(e.accion === "dudas" && { meta: ["Contact", datosMeta(e.item)] as [string, Record<string, unknown>] }),
      };
    case "lead":
      return {
        ga: ["generate_lead", { currency: MONEDA, value: e.item?.precio ?? 0, accion: e.accion, ...(e.item && { servicio: e.item.slug }) }],
        meta: ["Lead", { ...datosMeta(e.item, e.item?.precio), accion: e.accion }],
      };
    case "inicia_pago":
      return {
        ga: ["begin_checkout", { currency: MONEDA, value: e.monto, items: e.item ? [{ ...itemGA(e.item), price: e.monto }] : [] }],
        meta: ["InitiateCheckout", datosMeta(e.item, e.monto)],
      };
    case "acceso":
      return { ga: ["acceso_inicio", { destino: e.destino, ...(e.resultado && { resultado: e.resultado }) }] };
    case "elige_pago":
      return { ga: ["elige_forma_pago", { forma: e.forma, servicio: e.servicio ?? "ninguno" }] };
    case "error":
      return { ga: ["cotizador_error", { donde: e.donde, motivo: e.motivo.slice(0, 90) }] };
    case "pago_confirmado":
      return {
        ga: [
          "purchase",
          {
            transaction_id: e.folio,
            currency: MONEDA,
            value: e.monto,
            items: [{ item_id: e.servicio ?? "valoracion", item_name: "Primer pago y valoración", price: e.monto, quantity: 1 }],
          },
        ],
        // eventID = folio: Meta descarta el duplicado si llega dos veces.
        meta: ["Purchase", { value: e.monto, currency: MONEDA, content_type: "product", content_ids: [e.servicio ?? "valoracion"] }, `pago-${e.folio}`],
      };
  }
}

function enviar(e: EventoEmbudo, intento: number) {
  const w = window as Window & { fbq?: Fbq };
  const listo = typeof w.gtag === "function" && typeof w.fbq === "function";
  // Hasta ~6 s esperando a que carguen los scripts; después se manda a lo que haya.
  if (!listo && intento < 12) {
    window.setTimeout(() => enviar(e, intento + 1), 500);
    return;
  }
  const { ga, meta } = traducir(e);
  try {
    if (ga && typeof w.gtag === "function") w.gtag("event", ga[0], ga[1]);
  } catch {
    /* GA bloqueado: no pasa nada. */
  }
  try {
    if (meta && typeof w.fbq === "function") w.fbq("track", meta[0], meta[1], meta[2] ? { eventID: meta[2] } : undefined);
  } catch {
    /* Pixel bloqueado: no pasa nada. */
  }
  if (process.env.NODE_ENV !== "production") console.info("[embudo]", e.tipo, ga?.[1] ?? "", meta?.[0] ?? "");
}

/** Registra un paso del embudo. Seguro de llamar desde cualquier handler de cliente. */
export function medir(e: EventoEmbudo) {
  if (typeof window === "undefined") return;
  try {
    enviar(e, 0);
  } catch {
    /* Nunca rompe la pantalla. */
  }
}

/** Igual que `medir`, pero una sola vez por clave en este navegador (p. ej. el pago de un folio). */
export function medirUnaVez(clave: string, e: EventoEmbudo) {
  if (typeof window === "undefined") return;
  const llave = `lymbika-embudo:${clave}`;
  try {
    if (window.localStorage.getItem(llave)) return;
    window.localStorage.setItem(llave, "1");
  } catch {
    /* Sin localStorage (modo privado estricto): se manda igual; GA y Meta deduplican por folio. */
  }
  medir(e);
}

export type { Item as ItemEmbudo };
