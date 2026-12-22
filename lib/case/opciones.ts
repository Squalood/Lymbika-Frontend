import { getPackageItems } from "@/lib/package-items";
import type { PackageItemType } from "@/types/medical-service";

/** Una forma de hacer el procedimiento: un hospital con su precio. El médico va aparte, nunca como lugar. */
export type OpcionCaso = {
  id: string;
  lugar: string;
  /** Hospital de la red ligado por nombre: foto y nivel. null = no tiene ficha en Strapi. */
  foto: string | null;
  /** null = el hospital sí, pero sin tarifa capturada: «Precio por confirmar». */
  precio: number | null;
  /** Hay tarifas de distinto precio en este lugar: `precio` es la menor. */
  desde?: boolean;
  /** Quién la realiza, según las tarifas de este lugar. */
  doctores?: string[];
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

/** Tarifa sin hospital capturado (solo médico): el paquete se ofrece igual y el hospital se confirma después. */
export const HOSPITAL_POR_CONFIRMAR = "Hospital por confirmar";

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
 * tarifa (misma convención que `lib/strapi/catalogo-cirugias.ts`). Si no lo trae, la tarifa va a
 * una sola opción «Hospital por confirmar»: antes salía el médico como si fuera el hospital
 * (hernias; Dr. Parra, 22-dic-2026). Los médicos de cada opción van en `doctores`.
 * De cada lugar queda la tarifa más barata, y las opciones van de menor a mayor precio. Al final,
 * si no hay ese paquete, van sin precio los hospitales ligados al servicio que no tienen tarifa y los de SIEMPRE.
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
    const lugar = deHospital ?? HOSPITAL_POR_CONFIRMAR;
    if (deHospital) sedes.add(deHospital);
    if (precio < PRECIO_MINIMO) continue;
    const doctor = t.doctor?.doctorName?.replace(/\s+/g, " ").trim();

    const opcion: OpcionCaso = {
      id: t.documentId,
      lugar,
      foto: fotos.get(sinAcentos(lugar)) ?? null,
      precio,
      incluye: conceptos.filter((c) => !ES_HOSPITAL.test(c)),
    };
    const i = proc.opciones.findIndex((o) => o.lugar === lugar);
    const previa = proc.opciones[i];
    const doctores = [...new Set([...(previa?.doctores ?? []), ...(doctor ? [doctor] : [])])];
    if (!previa) {
      proc.opciones.push({ ...opcion, doctores });
      continue;
    }
    const precioPrevio = previa.precio ?? Infinity;
    // A igual precio gana la que sí dice qué incluye.
    const mejor = precio < precioPrevio || (precio === precioPrevio && opcion.incluye.length > previa.incluye.length) ? opcion : previa;
    proc.opciones[i] = { ...mejor, doctores, desde: previa.desde || precio !== precioPrevio };
  }
  const lista = [...mapa.values()];
  for (const p of lista) {
    p.opciones.sort((a, b) => (a.precio ?? 0) - (b.precio ?? 0));
    const sedes = hospitales.get(p.slug);
    if (!sedes?.size || p.opciones.some((o) => o.lugar === HOSPITAL_POR_CONFIRMAR)) continue;
    for (const lugar of new Set([...sedes, ...SIEMPRE])) {
      if (p.opciones.some((o) => sinAcentos(o.lugar) === sinAcentos(lugar))) continue;
      p.opciones.push({ id: `${p.slug}-${sinAcentos(lugar)}`, lugar, foto: fotos.get(sinAcentos(lugar)) ?? null, precio: null, incluye: [] });
    }
  }
  return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
