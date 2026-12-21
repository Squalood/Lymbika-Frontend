export interface AuthUserProps {
  username: string;
  email: string;
  membershipActive: boolean;
}

export interface CartClientPageProps {
  user: AuthUserProps | null;
}

export interface CartSummaryProps {
  isDelivery: boolean;
  setIsDelivery: (value: boolean) => void;
  onCheckout: () => void;
  procesando?: boolean;
}
