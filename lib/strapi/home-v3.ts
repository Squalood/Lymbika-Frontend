import { strapiLista } from "./client";

/**
 * Lecturas propias de la home v3. Funciones nuevas a propósito: las de `pages.ts`,
 * `cirugias-destacadas.ts` y los hooks de cliente las comparten otras páginas (tienda,
 * /hospitals, R+C y Farmacia Lymbika) y no se tocan.
 */

export type HospitalRed = {
  id: number;
  nombre: string;
  slug: string | null;
  descripcion: string;
  precio: "economico" | "estandar" | "premium" | null;
  foto: string | null;
  direccion: string | null;
};

type HospitalCrudo = {
  id: number;
  hospitalName?: string | null;
  slug?: string | null;
  descripcion?: string | null;
  direccion?: string | null;
  precio?: HospitalRed["precio"];
  imagen?: { url?: string | null } | null;
};

/** Van al inicio: en celular la fila se desliza y desde la tercera tarjeta ya no se ven (Dr. Parra, 21-dic-2026). */
const PRIMERO = ["hospital-angeles", "star-medica"];
const lugar = (slug: string | null) => (PRIMERO.includes(slug ?? "") ? PRIMERO.indexOf(slug!) : PRIMERO.length);

/**
 * Hospitales de la red con campos explícitos (el hook de /hospitals usa `populate=*`, que
 * aquí sobraría). Se pide en el servidor para que Google vea las sedes en el HTML.
 * Sin nombre no se pinta; sin foto, la tarjeta cae a un fondo con el nombre.
 */
export async function getHospitalesRed(): Promise<HospitalRed[]> {
  const lista = await strapiLista<HospitalCrudo>(
    "hospitals?fields[0]=hospitalName&fields[1]=slug&fields[2]=descripcion&fields[3]=precio&fields[4]=direccion" +
      "&populate[imagen][fields][0]=url&pagination[pageSize]=50",
    "home-v3/hospitales"
  );
  return lista
    .filter((h) => (h.hospitalName ?? "").trim())
    .map((h) => ({
      id: h.id,
      nombre: (h.hospitalName ?? "").trim(),
      slug: h.slug ?? null,
      descripcion: (h.descripcion ?? "").trim(),
      precio: h.precio ?? null,
      foto: h.imagen?.url ?? null,
      direccion: h.direccion?.trim() || null,
    }))
    .sort((a, b) => lugar(a.slug) - lugar(b.slug));
}
