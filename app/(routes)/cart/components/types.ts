import type { MembershipType } from "@/types/membership";

export interface AuthUserProps {
  username: string;
  email: string;
  membershipActive: boolean;
}

export interface CartClientPageProps {
  user: AuthUserProps | null;
  planFarmacia: MembershipType | null;
  /** Acaba de contratar la membresía desde el carrito. */
  vuelveDeStripe: boolean;
}

export interface CartSummaryProps {
  planFarmacia: MembershipType | null;
  user: AuthUserProps | null;
  isDelivery: boolean;
  setIsDelivery: (value: boolean) => void;
  onCheckout: () => void;
  procesando?: boolean;
}