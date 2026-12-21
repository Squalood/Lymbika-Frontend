"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { getItemPrice } from "@/app/(routes)/cart/components/pricing";
import type { AuthUserProps } from "@/app/(routes)/cart/components/types";
import { useCart } from "@/hooks/use-cart";
import { useMontado } from "@/hooks/use-montado";
import { formatPrice } from "@/lib/format-price";

const RUTAS = ["/shop", "/category/", "/product/", "/search"];

/** Total del carrito siempre a la vista mientras se compra. Deja libre la esquina de WhatsApp y el asistente. */
export default function BarraCarrito({ user }: { user: AuthUserProps | null }) {
  const pathname = usePathname();
  const montado = useMontado();
  const items = useCart((s) => s.items);
  if (!montado || items.length === 0 || !RUTAS.some((r) => pathname.startsWith(r))) return null;

  const piezas = items.reduce((n, i) => n + i.quantity, 0);
  const total = items.reduce((n, i) => n + getItemPrice(i, user) * i.quantity, 0);
  const ahorro = items.reduce(
    (n, i) => n + (i.priceMember > 0 ? Math.max(i.price - i.priceMember, 0) : 0) * i.quantity,
    0
  );

  return (
    <Link
      href="/cart"
      className="fixed bottom-5 left-3 right-[4.5rem] z-40 flex min-h-14 items-center gap-3 rounded-full bg-navy py-2 pl-5 pr-2 text-white shadow-xl sm:left-1/2 sm:right-auto sm:w-[26rem] sm:-translate-x-1/2"
    >
      <ShoppingCart className="h-5 w-5 shrink-0 text-[#c8f031]" aria-hidden />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-bold">
          {formatPrice(total)} <span className="text-sm font-normal text-blue-100">· {piezas} {piezas === 1 ? "pieza" : "piezas"}</span>
        </span>
        {ahorro > 0 && (
          <span className="block truncate text-xs text-[#c8f031]">
            {user?.membershipActive ? `Ahorras ${formatPrice(ahorro)}` : `Miembros ahorran ${formatPrice(ahorro)}`}
          </span>
        )}
      </span>
      <span className="flex min-h-10 items-center gap-1 rounded-full bg-[#c8f031] px-4 text-sm font-semibold text-navy">
        Pagar <ArrowRight className="h-4 w-4" aria-hidden />
      </span>
    </Link>
  );
}
