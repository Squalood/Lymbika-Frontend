"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgePercent, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSiteConfig } from "@/components/site-config-provider";
import { useSubscribe } from "@/hooks/use-subscribe";
import { formatPrice } from "@/lib/format-price";
import { precioPlan, regaloAnual, textoPrueba, type PeriodoPlan } from "@/lib/membresia";
import type { MembershipType } from "@/types/membership";
import { AuthUserProps } from "./types";

interface CartMediClubCardProps {
  user: AuthUserProps | null;
  /** Lo que ahorraría (o ya ahorra) este carrito con precio de miembro. */
  ahorro: number;
  planFarmacia: MembershipType | null;
}

/** Membresía dentro del carrito: con el ahorro de esta compra y el alta en un toque. */
export function CartMediClubCard({ user, ahorro, planFarmacia }: CartMediClubCardProps) {
  const { membershipName } = useSiteConfig();
  const { subscribe, pending } = useSubscribe("carrito");
  const [periodo, setPeriodo] = useState<PeriodoPlan>("mes");

  if (user?.membershipActive) {
    return (
      <p className="flex items-center gap-2 rounded-3xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
        <CheckCircle className="h-5 w-5 shrink-0" aria-hidden />
        {ahorro > 0 ? `Con tu membresía ahorras ${formatPrice(ahorro)} hoy` : "Tu membresía está activa"}
      </p>
    );
  }
  if (ahorro <= 0) return null;

  const regalo = planFarmacia && regaloAnual(planFarmacia, false);
  const prueba = periodo === "mes" ? textoPrueba(planFarmacia) : null;
  return (
    <section className="w-full rounded-3xl bg-navy p-5 text-white">
      <BadgePercent className="h-8 w-8 text-[#c8f031]" aria-hidden />
      <h3 className="mt-2 text-xl font-bold">
        Ahorra <span className="text-[#c8f031]">{formatPrice(ahorro)}</span> en esta compra
      </h3>
      {planFarmacia ? (
        <>
          <p className="mt-1 text-sm text-blue-100">
            Con {planFarmacia.name.trim()} pagas el precio de miembro.{prueba && ` ${prueba} si es tu primera membresía.`}
          </p>
          {precioPlan(planFarmacia, "anio", false) && (
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-white/10 p-1" role="group" aria-label="Forma de pago">
              {(["mes", "anio"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={periodo === p}
                  onClick={() => setPeriodo(p)}
                  className={`min-h-11 rounded-full px-2 text-sm font-semibold transition ${periodo === p ? "bg-white text-navy" : "text-white"}`}
                >
                  {p === "mes" ? "Por mes" : `Por año${regalo ? `: ${regalo}` : ""}`}
                </button>
              ))}
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {([["Personal", false], ["Familiar", true]] as const).map(
              ([nombre, familiar]) => (
                <button
                  key={nombre}
                  type="button"
                  disabled={pending}
                  onClick={() => subscribe(planFarmacia.documentId, familiar, periodo)}
                  className={`rounded-2xl px-3 py-3 text-center text-navy transition disabled:opacity-60 ${familiar ? "bg-white hover:bg-blue-50" : "bg-[#c8f031] hover:brightness-95"}`}
                >
                  <span className="block text-sm font-semibold">{nombre}</span>
                  <span className="block text-2xl font-bold leading-tight">{formatPrice(precioPlan(planFarmacia, periodo, familiar) ?? 0, 0)}</span>
                  <span className="block text-xs">{periodo === "mes" ? "al mes" : "al año"}</span>
                </button>
              )
            )}
          </div>
          <p className="mt-3 text-xs text-blue-100">
            {pending
              ? "Un momento…"
              : `${prueba ? "Al terminar la prueba se cobra solo. " : ""}Se renueva automáticamente y la cancelas cuando quieras desde tu cuenta.`}
          </p>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-blue-100">Los miembros de {membershipName} pagan menos en farmacia.</p>
          <Button asChild className="mt-4 w-full rounded-full bg-[#c8f031] text-navy hover:bg-[#c8f031]/90">
            <Link href="/membership" className="gap-2">
              Ver planes <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </>
      )}
    </section>
  );
}
