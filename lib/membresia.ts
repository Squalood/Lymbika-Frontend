import type { MembershipType } from "@/types/membership";

export type PeriodoPlan = "mes" | "anio";

/** Precio del plan por mes o por año; null = ese plan no se vende por año. */
export function precioPlan(plan: MembershipType, periodo: PeriodoPlan, familiar: boolean): number | null {
  if (periodo === "mes") return familiar ? plan.priceF : plan.priceP;
  return (familiar ? plan.priceAnualF : plan.priceAnualP) || null;
}

/** «2 meses gratis» al pagar por año, calculado de los precios para no anunciar algo que no se cobra. */
export function regaloAnual(plan: MembershipType, familiar: boolean): string | null {
  const anual = precioPlan(plan, "anio", familiar);
  const mensual = precioPlan(plan, "mes", familiar);
  const meses = anual && mensual ? Math.floor(12 - anual / mensual) : 0;
  return meses > 0 ? `${meses} ${meses === 1 ? "mes" : "meses"} gratis` : null;
}

/** «Primer mes gratis», «15 días gratis» o null. Solo al pagar por mes y una vez por usuario. */
export function textoPrueba(plan: Pick<MembershipType, "diasPrueba"> | null): string | null {
  const dias = plan?.diasPrueba ?? 0;
  if (dias <= 0) return null;
  return dias >= 28 && dias <= 31 ? "Primer mes gratis" : `${dias} días gratis`;
}
