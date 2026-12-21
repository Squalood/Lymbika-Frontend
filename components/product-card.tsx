"use client";
import Image from "next/image";
import Link from "next/link";
import { CheckIcon, Heart, PlusIcon } from "lucide-react";
import { ProductType } from "@/types/product";
import { useCart } from "@/hooks/use-cart";
import { useMontado } from "@/hooks/use-montado";
import { formatPrice } from "@/lib/format-price";
import { UseLovedProducts } from "@/hooks/use-loved-products";
import { useSiteConfig } from "@/components/site-config-provider";
import { whatsappLink } from "@/lib/site-config";

/**
 * Tarjeta de producto (tienda, categorías y búsqueda). El precio grande es el que paga cualquiera
 * (`price`, lo que cobra el carrito); el de miembro va aparte y con su nombre. Antes salía el de
 * miembro en verde con el otro tachado, sin decirlo, y en el carrito subía (21-dic-2026).
 */
const ProductCard = ({ product }: { product: ProductType }) => {
  const { addItem, isInCart } = useCart();
  const { addLoveItem, isLoved } = UseLovedProducts();
  const { whatsappNumber } = useSiteConfig();
  const montado = useMontado();
  const enCarrito = montado && isInCart(product.id);
  const favorito = montado && isLoved(product);
  const conMembresia = product.priceMember > 0 && product.priceMember < product.price;
  const ahorro = conMembresia ? Math.round((1 - product.priceMember / product.price) * 100) : 0;
  const sinPrecio = !(product.price > 0);
  const boton = "flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition";

  return (
    <article className="flex h-full w-full flex-col overflow-hidden rounded-3xl border bg-white p-3 transition hover:shadow-lg">
      <div className="relative">
        <Link href={`/product/${product.slug}`} className="block" tabIndex={-1} aria-hidden>
          <Image
            className="aspect-square w-full rounded-2xl object-contain"
            src={product.images?.[0]?.url ?? "/placeholder-image.webp"}
            width={300}
            height={300}
            alt=""
          />
        </Link>
        {product.conReceta && (
          <span className="absolute left-0 top-0 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">
            Con receta
          </span>
        )}
        {!product.conReceta && ahorro >= 10 && (
          <span className="absolute left-0 top-0 rounded-full bg-[#c8f031] px-2 py-0.5 text-xs font-bold text-navy">
            Miembros −{ahorro}%
          </span>
        )}
        <button
          type="button"
          onClick={() => addLoveItem(product)}
          aria-label={favorito ? "Está en favoritos" : "Guardar en favoritos"}
          className="absolute right-0 top-0 hidden h-9 w-9 items-center justify-center rounded-full border bg-white text-navy sm:flex"
        >
          <Heart className={`h-4 w-4 ${favorito ? "fill-primary text-primary" : ""}`} aria-hidden />
        </button>
      </div>

      <h3 className="mt-3 text-sm font-semibold leading-snug text-navy">
        <Link href={`/product/${product.slug}`} className="line-clamp-2 hover:underline" title={product.productName}>
          {product.productName}
        </Link>
      </h3>

      <div className="mt-auto pt-2">
        <p className="text-xl font-bold text-navy">{sinPrecio ? "Pregunta el precio" : formatPrice(product.price)}</p>
        {conMembresia && (
          <p className="text-xs font-medium text-primary">{formatPrice(product.priceMember)} con membresía</p>
        )}
        <div className="mt-3">
          {product.conReceta || sinPrecio ? (
            <a
              href={whatsappLink(whatsappNumber, `Hola, ${product.conReceta ? "tengo receta y " : ""}quiero pedir ${product.productName.trim()}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${boton} border border-primary text-primary hover:bg-primary/5`}
            >
              {product.conReceta ? "Pedir con receta" : "Pedir por WhatsApp"}
            </a>
          ) : enCarrito ? (
            <Link href="/cart" className={`${boton} bg-emerald-100 text-emerald-800`}>
              <CheckIcon className="h-4 w-4" aria-hidden /> Ver carrito
            </Link>
          ) : (
            <button type="button" onClick={() => addItem(product)} className={`${boton} bg-primary text-white hover:brightness-110`}>
              <PlusIcon className="h-4 w-4" aria-hidden /> Agregar
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
