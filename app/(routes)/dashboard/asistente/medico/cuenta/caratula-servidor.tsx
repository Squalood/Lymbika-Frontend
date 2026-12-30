import { FARMACIAS } from "@/lib/unidades/farmacias";
import { miCuenta } from "./acciones";
import CaratulaGeneral from "./caratula-general";
import type { Cuenta } from "./tipos";
import SinCuenta from "./sin-cuenta";

/** Sin tarifa en Strapi, el precio que ya publica la página de esa farmacia para este médico. */
export function conPrecioPublicado(c: Cuenta, slug: string | null): Cuenta {
  const sin = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "");
  return {
    ...c,
    lugares: c.lugares.map((l) => {
      if (l.tipo !== "lymbika" || l.precio != null || !slug) return l;
      const f = Object.values(FARMACIAS).find((x) => sin(l.nombre).includes(sin(x.nombre)) && x.agenda?.some((d) => d.slug === slug));
      const precio = f?.agenda?.find((d) => d.slug === slug)?.precio ?? null;
      return precio == null ? l : { ...l, precio, gana: l.comision == null ? null : precio - l.comision };
    }),
  };
}

export default async function CaratulaServidor({ nombre, slug, practicaAbierta }: { nombre: string; slug: string | null; practicaAbierta: boolean }) {
  const r = await miCuenta();
  if (!r.ok) return <SinCuenta error={r.error} />;
  return <CaratulaGeneral inicial={conPrecioPublicado(r.data, slug)} nombre={nombre} practicaAbierta={practicaAbierta} />;
}
