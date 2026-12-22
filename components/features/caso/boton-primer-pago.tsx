"use client";
import { useState } from "react";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { iniciarPrimerPago } from "@/app/data/actions/case-actions";
import { MONTO_PRIMER_PAGO, POLITICA_PRIMER_PAGO } from "@/lib/case/primer-pago";
import { formatPrice } from "@/lib/format-price";

/** «Pagar $899 y apartar mi valoración»: abre Stripe Checkout para el caso del token. Lo usan el pase y «Mi caso». */
export function BotonPrimerPago({ token }: { token: string }) {
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pagar() {
    setAbriendo(true);
    setError(null);
    const r = await iniciarPrimerPago(token);
    if (r.ok) {
      window.location.href = r.url;
      return;
    }
    setError(r.error);
    setAbriendo(false);
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={pagar}
        disabled={abriendo}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#c8f031] px-6 text-lg font-bold text-navy transition hover:brightness-95 disabled:opacity-70"
      >
        {abriendo ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <CreditCard className="h-5 w-5" aria-hidden />}
        Pagar {formatPrice(MONTO_PRIMER_PAGO, 0)} y apartar mi valoración
      </button>
      <p className="flex gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden />
        {POLITICA_PRIMER_PAGO} Pago seguro con Stripe.
      </p>
      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
