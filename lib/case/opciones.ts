import { getPackageItems } from "@/lib/package-items";
import type { PackageItemType } from "@/types/medical-service";

/** Una forma de hacer el procedimiento: un hospital (o médico) con su precio. Como un vuelo en la lista. */
export type OpcionCaso = {
  id: string;
  lugar: string;
  /** Hospital de la red ligado por nombre: foto y nivel. null = no tiene ficha en Strapi. */
  foto: string | null;
  /** null = el hospital sí, pero sin tarifa capturada: «Precio por confirmar». */
  precio: number | null;
  incluye: string[];
};

export type ProcedimientoCaso = { slug: string; nombre: string; especialidad: string | null; popular: boolean; opciones: OpcionCaso[] };

export type TarifaCaso = {
  documentId: string;
  price: number | null;
  destacado: boolean | null;
  items?: PackageItemType[] | null;
  doctor?: { doctorName?: string | null } | null;
  medical_service?: {
    name?: string | null;
    slug?: string | null;
    type?: string | null;
    hospitals?: { hospitalName?: string | null }[] | null;
    specialty?: { serviceName?: string | null } | null;
  } | null;
};

/** Debajo de esto es un error de captura (33 en vez de 33,000) o un servicio que no se coordina. */
const PRECIO_MINIMO = 1000;

export const sinAcentos = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

/** Cómo viene escrito el hospital en el concepto «Paciente X» de la tarifa → su nombre. */
const ALIAS: Record<string, string> = { ce: "Cirugía Especializada", ema: "Hospital EMA", "star medica": "Star Médica" };
/** Se ofrece en toda cirugía de hospital aunque no tenga tarifa (Dr. Parra, 21-dic-2026). */
const SIEMPRE = ["Hospital Ángeles"];
const ES_HOSPITAL = /^\s*paciente\s+/i;

/** El hospital de una tarifa, por su concepto «Paciente Star Médica» (con alias); null si no lo trae. */
export function hospitalDeConceptos(conceptos: string[]): string | null {
  const crudo = conceptos.find((c) => ES_HOSPITAL.test(c))?.replace(ES_HOSPITAL, "").trim();
  return crudo ? ALIAS[sinAcentos(crudo)] ?? crudo : null;
}

/**
 * Procedimientos con sus opciones. El hospital sale del concepto «Paciente Star Médica» de cada
 * tarifa (misma convención que `lib/strapi/catalogo-cirugias.ts`); si no lo trae, del médico.
 * De cada lugar queda la tarifa más barata, y las opciones van de menor a mayor precio. Al final,
 * sin precio, los hospitales ligados al servicio que no tienen tarifa y los de SIEMPRE.
 */
export function agruparOpciones(tarifas: TarifaCaso[], fotos: Map<string, string | null>): ProcedimientoCaso[] {
  const mapa = new Map<string, ProcedimientoCaso>();
  const hospitales = new Map<string, Set<string>>();
  for (const t of tarifas) {
    const ms = t.medical_service;
    const nombre = (ms?.name ?? "").trim();
    if (!ms?.slug || !nombre || ms.type === "consultation" || ms.type === "study" || /^consulta\b/i.test(nombre)) continue;

    const proc = mapa.get(ms.slug) ?? {
      slug: ms.slug,
      nombre,
      especialidad: ms.specialty?.serviceName?.trim() || null,
      popular: false,
      opciones: [],
    };
    mapa.set(ms.slug, proc);
    if (t.destacado) proc.popular = true;

    const sedes = hospitales.get(ms.slug) ?? new Set<string>();
    hospitales.set(ms.slug, sedes);
    ms.hospitals?.forEach((h) => h.hospitalName?.trim() && sedes.add(h.hospitalName.trim()));

    const precio = Number(t.price) || 0;
    const conceptos = getPackageItems(t);
    const deHospital = hospitalDeConceptos(conceptos);
    const lugar = deHospital ?? t.doctor?.doctorName?.replace(/\s+/g, " ").trim();
    if (deHospital && lugar) sedes.add(lugar);
    if (precio < PRECIO_MINIMO || !lugar) continue;

    const opcion: OpcionCaso = {
      id: t.documentId,
      lugar,
      foto: fotos.get(sinAcentos(lugar)) ?? null,
      precio,
      incluye: conceptos.filter((c) => !ES_HOSPITAL.test(c)),
    };
    const i = proc.opciones.findIndex((o) => o.lugar === lugar);
    if (i < 0) proc.opciones.push(opcion);
    else if (precio < (proc.opciones[i].precio ?? Infinity)) proc.opciones[i] = opcion;
  }
  const lista = [...mapa.values()];
  for (const p of lista) {
    p.opciones.sort((a, b) => (a.precio ?? 0) - (b.precio ?? 0));
    const sedes = hospitales.get(p.slug);
    if (!sedes?.size) continue;
    for (const lugar of new Set([...sedes, ...SIEMPRE])) {
      if (p.opciones.some((o) => sinAcentos(o.lugar) === sinAcentos(lugar))) continue;
      p.opciones.push({ id: `${p.slug}-${sinAcentos(lugar)}`, lugar, foto: fotos.get(sinAcentos(lugar)) ?? null, precio: null, incluye: [] });
    }
  }
  return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
