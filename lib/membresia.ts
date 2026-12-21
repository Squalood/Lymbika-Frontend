import type { MembershipType } from "@/types/membership";

/** «al año» o «al mes», como se cobra en Stripe. */
export const etiquetaPeriodo = (plan: Pick<MembershipType, "periodo">) => (plan.periodo === "anio" ? "al año" : "al mes");

/** «Primer mes gratis», «15 días gratis» o null. El backend la da una sola vez por usuario. */
export function textoPrueba(plan: Pick<MembershipType, "diasPrueba"> | null): string | null {
  const dias = plan?.diasPrueba ?? 0;
  if (dias <= 0) return null;
  return dias >= 28 && dias <= 31 ? "Primer mes gratis" : `${dias} días gratis`;
}
