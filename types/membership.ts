export type MembershipType = {
  id: number;
  /** Identificador estable de Strapi v5. El `id` numerico cambia al republicar. */
  documentId: string;
  name: string;
  icon: string;
  order?: number;
  featured?: boolean;
  priceP: number;
  priceF: number;
  /** La barata, solo precio de miembro en farmacia: es la que se ofrece en el carrito. */
  soloFarmacia?: boolean | null;
  /** Pago por año; sin él, el plan solo se cobra por mes. */
  priceAnualP?: number | null;
  priceAnualF?: number | null;
  diasPrueba?: number | null;
  description: string;
  button?: {
    label: string;
    icon: string; 
    variant: "default" | "outline";
    linkP?: string;
    linkF?: string;
    link?: string;
  };
  features: {
    title: string;
  }[];
  secondaryButton?: {
    label: string;
    icon?: string;
    linkP?: string;
    linkF?: string;
  };
};