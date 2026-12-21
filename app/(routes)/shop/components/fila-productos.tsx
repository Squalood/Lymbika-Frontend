import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ProductCard from "@/components/product-card";
import { CARRUSEL_CELULAR } from "@/components/features/home-v3/contenido";
import type { ProductType } from "@/types/product";

type Props = { titulo: string; detalle: string; categoria: string; productos: ProductType[] };

/** Fila de productos: se desliza en celular y es cuadrícula en escritorio. */
export default function FilaProductos({ titulo, detalle, categoria, productos }: Props) {
  if (productos.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 pt-9 sm:pt-14">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{titulo}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{detalle}</p>
        </div>
        <Link href={`/category/${categoria}`} className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Ver más <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <ul className={`mt-4 ${CARRUSEL_CELULAR} sm:grid-cols-3 lg:grid-cols-4`}>
        {productos.map((p) => (
          <li key={p.id} className="w-[46%] shrink-0 snap-start sm:w-auto">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
