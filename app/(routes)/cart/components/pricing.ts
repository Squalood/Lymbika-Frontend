/**
 * Costo de envío que se muestra en el carrito.
 *
 * Es solo una previsualización: quien cobra es el backend, que usa su propia
 * DELIVERY_COST_MXN. Si las dos variables divergen, manda la del backend — hay
 * que moverlas juntas.
 */
export const DELIVERY_COST = Number(
  process.env.NEXT_PUBLIC_DELIVERY_COST ?? 200
);
