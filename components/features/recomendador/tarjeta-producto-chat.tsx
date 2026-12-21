"use client";

import Image from "next/image";
import Link from "next/link";
import { CheckIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/format-price";
import type { ProductType } from "@/types/product";
import type { ProductoRecomendado } from "@/lib/recomendador";

/**
 * Tarjeta compacta para el chat. ProductCard está pensada para la cuadrícula de la tienda
 * (hasta 256 px de ancho y alto fijo) y no cabe en un panel de 380 px; esta usa el mismo
 * carrito (`useCart`) y el mismo formato de precio, con la etiqueta de ficha en revisión.
 */
export function TarjetaProductoChat({ producto }: { producto: ProductoRecomendado }) {
  const { addItem, isInCart } = useCart();
  const enCarrito = isInCart(producto.id);
  const imagen = producto.images?.[0]?.url ?? "/placeholder-image.webp";
  const tieneMiembro = producto.priceMember > 0 && producto.priceMember < producto.price;

  return (
    <div className="flex gap-3 rounded-lg border bg-background p-2">
      <Link href={`/product/${producto.slug}`} className="shrink-0">
        <Image
          src={imagen}
          alt={producto.productName}
          width={64}
          height={64}
          className="aspect-square h-16 w-16 rounded-md object-cover"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/product/${producto.slug}`} className="line-clamp-2 text-sm font-medium hover:underline">
          {producto.productName}
        </Link>
        {!producto.fichaRevisada && (
          <span className="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800 dark:bg-amber-950 dark:text-amber-200">
            Ficha en revisión
          </span>
        )}
        <div className="mt-1 flex items-center justify-between gap-2">
          {tieneMiembro ? (
            <p className="text-sm">
              <span className="font-semibold">{formatPrice(producto.price)}</span>
              <span className="block text-xs text-primary">{formatPrice(producto.priceMember)} con membresía</span>
            </p>
          ) : (
            <p className="text-sm font-semibold">{producto.price > 0 ? formatPrice(producto.price) : "Pregunta el precio"}</p>
          )}
          <Button
            size="sm"
            variant={enCarrito ? "secondary" : "default"}
            className="h-7 gap-1 px-2 text-xs"
            disabled={enCarrito || !(producto.price > 0)}
            // El carrito guarda el objeto tal cual; para el checkout basta el id (el precio
            // lo resuelve el backend).
            onClick={() => addItem(producto as unknown as ProductType)}
          >
            {enCarrito ? <CheckIcon className="h-3 w-3" /> : <PlusIcon className="h-3 w-3" />}
            {enCarrito ? "En carrito" : "Agregar"}
          </Button>
        </div>
      </div>
    </div>
  );
}
