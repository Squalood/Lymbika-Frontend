"use client";
import Link from "next/link";
import { CheckIcon, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { formatPrice } from "@/lib/format-price";
import { kitCompleto, repiteSustancia, type ProductoRecomendado } from "@/lib/recomendador";
import type { ProductType } from "@/types/product";

/** Total del kit y un solo botón para llevarlo. No sale si `kitCompleto` ve productos que no van juntos. */
export function AgregarKit({ productos }: { productos: ProductoRecomendado[] }) {
  const { addItem, isInCart, items } = useCart();
  if (!kitCompleto(productos)) return null;

  const faltan = productos.filter((p) => !isInCart(p.id));
  // Lo que ya llevaba en el carrito también cuenta: Tempra + un kit con paracetamol.
  const choca = items.find((i) => !productos.some((p) => p.id === i.id) && repiteSustancia([...productos, i]));
  const total = productos.reduce((n, p) => n + p.price, 0);
  const miembro = productos.reduce((n, p) => n + (p.priceMember > 0 ? Math.min(p.priceMember, p.price) : p.price), 0);

  return (
    <div className="rounded-2xl bg-navy p-4 text-white">
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">Tu kit · {productos.length} productos</span>
        <span className="text-lg font-bold">{formatPrice(total)}</span>
      </p>
      {miembro < total && <p className="text-right text-xs text-[#c8f031]">{formatPrice(miembro)} con membresía</p>}
      {choca && (
        <p className="mt-2 rounded-xl bg-amber-100 px-3 py-2 text-xs text-amber-900">
          Tu carrito ya tiene {choca.productName.trim()}, con una sustancia parecida a la de este kit. No los tomes juntos sin preguntar a tu médico o farmacéutico.
        </p>
      )}
      <Button asChild={faltan.length === 0} className="mt-3 h-11 w-full gap-2 rounded-full bg-[#c8f031] font-semibold text-navy hover:bg-[#c8f031]/90" onClick={() => faltan.forEach((p) => addItem(p as unknown as ProductType))}>
        {faltan.length === 0 ? (
          <Link href="/cart"><CheckIcon className="h-4 w-4" /> Kit en tu carrito, ir a pagar</Link>
        ) : (
          <><ShoppingCart className="h-4 w-4" /> {faltan.length === productos.length ? "Agregar kit completo" : "Agregar lo que falta"}</>
        )}
      </Button>
    </div>
  );
}
