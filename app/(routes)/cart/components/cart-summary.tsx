import { CartOrderSummary } from "./cart-order-summary";
import { CartSummaryProps } from "./types";
import { useCart } from "@/hooks/use-cart";
import { DELIVERY_COST } from "./pricing";
import { precioTienda } from "@/lib/precio-tienda";

export function CartSummary({ isDelivery, setIsDelivery, onCheckout, procesando }: CartSummaryProps) {
  const { items } = useCart();
  const deliveryCost = isDelivery ? DELIVERY_COST : 0;

  const subtotal = items.reduce((total, item) => {
    return total + precioTienda(item) * item.quantity;
  }, 0);

  const finalTotal = subtotal + deliveryCost;

  return (
    <div className="lg:col-span-1 w-full min-w-0">
      <div className="sticky top-6 space-y-3 sm:space-y-4 w-full">
        <CartOrderSummary
          items={items}
          isDelivery={isDelivery}
          setIsDelivery={setIsDelivery}
          deliveryCost={deliveryCost}
          subtotal={subtotal}
          finalTotal={finalTotal}
          onCheckout={onCheckout}
          procesando={procesando}
        />
      </div>
    </div>
  );
}