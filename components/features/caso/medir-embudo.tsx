"use client";

import { useEffect } from "react";
import { medir, medirUnaVez, type ItemEmbudo } from "@/lib/embudo";

/** Vista de la landing de un procedimiento (server component): solo dispara el evento al montar. */
export function MedirVistaProcedimiento({ item }: { item: ItemEmbudo }) {
  useEffect(() => {
    medir({ tipo: "ver_procedimiento", item });
    // Una vez por visita a la página: el item no cambia sin cambiar de ruta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.slug]);
  return null;
}

/** «Mi caso» con el primer pago ya confirmado por el webhook: cuenta la compra una sola vez. */
export function MedirPagoConfirmado({ folio, monto, servicio }: { folio: string; monto: number; servicio: string | null }) {
  useEffect(() => {
    medirUnaVez(`pago-${folio}`, { tipo: "pago_confirmado", folio, monto, servicio });
  }, [folio, monto, servicio]);
  return null;
}
