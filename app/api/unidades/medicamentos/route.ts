import { NextResponse } from "next/server";
import { strapiLista } from "@/lib/strapi/client";
import type { ProductoDeFarmacia } from "@/lib/strapi/products";
import { camposDeProducto } from "@/lib/product-fields";
import { urlImagen } from "@/lib/media";
import { sinAcentos } from "@/lib/utils";
import { anunciable, precioNodo } from "@/lib/unidades/pagina-farmacia";
import { FARMACIAS } from "@/lib/unidades/farmacias";

/**
 * Buscador de medicamentos de los nodos de farmacia (`buscador` en `lib/unidades/farmacias.ts`).
 * Busca en el catálogo de Lymbika por nombre o sal y aplica aquí, en el servidor, la misma regla
 * sanitaria que la página: con precio solo lo que `anunciable` deja (venta libre, sin
 * antibiótico, fuera de "especiales"); lo demás sale sin precio, como "con receta", para pedirlo
 * por WhatsApp. El navegador nunca recibe el precio de un producto que no se puede anunciar.
 *
 * Además, como `conReceta` y la categoría de Strapi no son confiables (dic-2026: losartán 50 mg
 * marcado sin receta; Tempra en "crónicos"), un medicamento solo sale con precio si está en la
 * lista curada de alguna farmacia (`productos`). Sin lista, solo lo que no es medicamento
 * (`CATEGORIAS_SIN_MEDICAMENTO`). Lo demás: "Pregunta el precio".
 *
 * GET ?q=<texto> (3 a 40 caracteres). Cada búsqueda se guarda una hora en el Data Cache.
 */
const MAXIMO = 12;
const CATEGORIAS_SIN_MEDICAMENTO = new Set(["minisuper", "cuidado-belleza", "suplementos", "insumo-medico"]);
const CURADOS = new Set(Object.values(FARMACIAS).flatMap((f) => f.productos));

/** Se muestra con precio: anunciable y, además, curado o que no sea medicamento. */
const conPrecio = (p: ProductoDeFarmacia) =>
  anunciable(p) && (CURADOS.has(p.slug) || CATEGORIAS_SIN_MEDICAMENTO.has(p.category?.slug ?? ""));

export type ResultadoMedicamento = {
  nombre: string;
  /** null = con receta o no anunciable: se pregunta por WhatsApp. */
  precio: number | null;
  /**
   * Precio de la tienda en línea (`price`) cuando es mayor que el de la farmacia: el "te
   * ahorras" del simulador de presupuesto. Solo con `precio`; null si no hay diferencia.
   */
  normal: number | null;
  foto: string | null;
};

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  if (q.length < 3) return NextResponse.json({ resultados: [] });
  const t = encodeURIComponent(q);
  const campos = `&${camposDeProducto(["tipo"])}&populate[composicion][populate][principioActivo][fields][0]=esAntibiotico&sort[0]=productName:asc`;
  // Dos consultas: los que EMPIEZAN con lo buscado y los que lo traen en el nombre o la sal. Con
  // una sola, el orden alfabético llenaba la lista con marcas que lo llevan en la sal
  // («paracetamol» daba Acciogen, Adinol…) y el genérico quedaba fuera (20-dic-2026).
  const [empiezan, contienen] = await Promise.all([
    strapiLista<ProductoDeFarmacia>(
      `products?filters[active][$eq]=true&filters[productName][$startsWithi]=${t}${campos}&pagination[pageSize]=${MAXIMO}`,
      "buscador-farmacia"
    ),
    strapiLista<ProductoDeFarmacia>(
      `products?filters[active][$eq]=true&filters[$or][0][productName][$containsi]=${t}&filters[$or][1][sal][$containsi]=${t}${campos}&pagination[pageSize]=${MAXIMO * 2}`,
      "buscador-farmacia"
    ),
  ]);
  const vistos = new Set<string>();
  const productos = [...empiezan, ...contienen].filter((p) => !vistos.has(p.slug) && vistos.add(p.slug));
  const resultados: ResultadoMedicamento[] = productos.map((p) => {
    const precio = conPrecio(p) ? precioNodo(p) : 0;
    const foto = p.images?.[0]?.url;
    const normal = precio > 0 && p.price > precio ? p.price : null;
    return { nombre: p.productName.trim(), precio: precio > 0 ? precio : null, normal, foto: foto ? urlImagen(foto, { width: 128 }) : null };
  });
  // Primero los que traen lo buscado en el nombre (no solo en la sal); luego los que tienen precio.
  const buscado = sinAcentos(q);
  const enNombre = (r: ResultadoMedicamento) => Number(sinAcentos(r.nombre).includes(buscado));
  resultados.sort((a, b) => enNombre(b) - enNombre(a) || Number(b.precio !== null) - Number(a.precio !== null));
  return NextResponse.json({ resultados: resultados.slice(0, MAXIMO) }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" } });
}
