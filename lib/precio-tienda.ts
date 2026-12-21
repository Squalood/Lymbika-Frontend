/**
 * Precio de la tienda en línea: el mismo para todos, sin membresía (Dr. Parra, 21-dic-2026).
 * Es `priceMember`, el que ya paga cualquier cliente en las farmacias; si falta, o en los pocos
 * productos donde `price` es menor, `price`. 0 = sin precio. Cobra el backend con la misma
 * regla (Lymbika-Backend `src/api/order/utils/precio.ts`): se cambian juntos.
 * No mostrar `price` tachado: ya nadie lo paga y sería un descuento falso.
 */
export function precioTienda(p: { price?: number | null; priceMember?: number | null }): number {
  const validos = [p.priceMember, p.price].filter((n): n is number => typeof n === "number" && n > 0);
  return validos.length ? Math.min(...validos) : 0;
}
