import { HOSPITAL_POR_CONFIRMAR, type ProcedimientoCaso } from "@/lib/case/opciones";
import { nombreSencillo } from "@/lib/case/buscar-procedimiento";
import { mismoHospital, NOMBRE_CIUDAD, unidadDigital, type CiudadRed } from "@/lib/hospitales-red";
import { getHospitalesRed } from "@/lib/strapi/home-v3";
import { getProcedimientosCaso } from "@/lib/strapi/opciones-caso";
import { FARMACIAS } from "@/lib/unidades/farmacias";

/** Hospitales de Delicias: los publica la página de su centro (R+C); Strapi solo trae los de Juárez. */
const DELICIAS = Object.values(FARMACIAS)
  .filter((f) => f.ciudad !== "Ciudad Juárez")
  .flatMap((f) => f.hospitales);

/** Para que el cotizador sepa, sin cargar FARMACIAS en el cliente, qué sedes no son de Juárez. */
export const HOSPITALES_DELICIAS = DELICIAS.map((h) => h.nombre);

export type FichaHospital = {
  clave: string;
  nombre: string;
  ciudad: CiudadRed;
  direccion: string | null;
  foto: string | null;
  /** Ruta de su unidad digital, si la tiene. */
  unidad: string | null;
  /** Cirugías con tarifa publicada en esa sede (dato de Strapi, no una calificación). */
  cirugias: { slug: string; nombre: string; precio: number; desde: boolean }[];
};

/** Tarifa publicada de cada cirugía en ese hospital, de menor a mayor; sin repetir el nombre sencillo. */
function cirugiasEn(nombre: string, procedimientos: ProcedimientoCaso[]) {
  const lista = procedimientos.flatMap((p) => {
    const o = p.opciones.find((x) => x.lugar !== HOSPITAL_POR_CONFIRMAR && mismoHospital(x.lugar, nombre));
    return o?.precio ? [{ slug: p.slug, nombre: nombreSencillo(p), precio: o.precio, desde: !!o.desde, popular: p.popular }] : [];
  });
  return lista
    .sort((a, b) => Number(b.popular) - Number(a.popular) || a.precio - b.precio)
    .map(({ slug, nombre: n, precio, desde }) => ({ slug, nombre: n, precio, desde }));
}

/**
 * Directorio de la red para la portada y `/hospitals`: primero los que tienen unidad digital. La
 * calificación, el nivel y la descripción de la ficha de Strapi no se publican: son opiniones sin
 * respaldo («ideal para…», estrellas). En su lugar va lo comprobable: sede, dirección y tarifas.
 */
export async function getDirectorioHospitales(): Promise<FichaHospital[]> {
  const [red, procedimientos] = await Promise.all([getHospitalesRed(), getProcedimientosCaso()]);
  const juarez = red.map(
    (h): FichaHospital => ({
      clave: h.slug ?? String(h.id),
      nombre: h.nombre,
      ciudad: "juarez",
      direccion: h.direccion,
      foto: h.foto,
      unidad: unidadDigital(h),
      cirugias: cirugiasEn(h.nombre, procedimientos),
    })
  );
  const delicias = DELICIAS.map(
    (h): FichaHospital => ({
      clave: `delicias-${h.nombre}`,
      nombre: h.nombre,
      ciudad: "delicias",
      direccion: h.direccion ?? null,
      foto: h.foto ? `${h.foto.base}-1080.webp` : null,
      unidad: null,
      cirugias: [],
    })
  );
  return [...juarez.sort((a, b) => Number(!!b.unidad) - Number(!!a.unidad)), ...delicias];
}

export const nombreCiudad = (h: Pick<FichaHospital, "ciudad">) => NOMBRE_CIUDAD[h.ciudad];
