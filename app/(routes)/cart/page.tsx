import { Suspense } from "react";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { getPlanFarmacia } from "@/lib/strapi/pages";
import CartClientPage from "./components/cart-client";
import CartSkeleton from "@/components/skeleton/cart-skeleton";

// Componente asíncrono que carga los datos del usuario
async function CartWithData({ searchParams }: { searchParams: Promise<{ membresia?: string }> }) {
  const [userData, planFarmacia, { membresia }] = await Promise.all([getUserMeLoader(), getPlanFarmacia(), searchParams]);
  const user = userData.ok ? userData.data : null;

  return <CartClientPage user={user} planFarmacia={planFarmacia} vuelveDeStripe={membresia === "activada"} />;
}

// Page principal con Suspense
export default function CartPage({ searchParams }: { searchParams: Promise<{ membresia?: string }> }) {
  return (
    <div className="w-full overflow-x-hidden">
      <Suspense fallback={<CartSkeleton />}>
        <CartWithData searchParams={searchParams} />
      </Suspense>
    </div>
  );
}