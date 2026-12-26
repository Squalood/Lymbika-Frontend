import { HOSPITAL_POR_CONFIRMAR, hospitalDeConceptos, sinAcentos } from "@/lib/case/opciones";
import { getPackageItems } from "@/lib/package-items";
import type { MedicalServiceType, ServiceRateWithDoctorType } from "@/types/medical-service";

type Opcion = {
  tarifa: ServiceRateWithDoctorType;
  incluye: string[];
  precio: number | null;
};
type Sede = {
  nombre: string | null;
  foto?: string;
  opciones: Opcion[];
};

/**
 * Si el servicio trae hospitales en Strapi (relación `hospitals` o una tarifa con «Paciente <hospital>»).
 * Solo entonces la página se arma por hospital: hemodiálisis, quimioterapia o infiltraciones sin
 * hospital capturado siguen con «Doctores disponibles» o el paquete, como antes. Dato, no lista de nombres.
 */
export function tieneSedes(servicio: MedicalServiceType) {
  return servicio.type === "procedure" && (
    (servicio.hospitals ?? []).some((h) => !!h.hospitalName?.trim()) ||
    (servicio.service_rates ?? []).some((t) => !!hospitalDeConceptos(getPackageItems(t))));
}

// Una relación del servicio con un hospital no vincula a todos sus cirujanos.
export function sedesDelServicio(servicio: MedicalServiceType, medico?: string) {
  const mapa = new Map<string, Sede>();
  function sede(nombre: string | null) {
    const clave = sinAcentos(nombre || HOSPITAL_POR_CONFIRMAR);
    const actual = mapa.get(clave);
    if (actual) return actual;
    const nueva: Sede = { nombre, opciones: [] };
    mapa.set(clave, nueva);
    return nueva;
  }
  for (const h of servicio.hospitals ?? []) {
    const nombre = h.hospitalName?.trim();
    if (nombre) sede(nombre).foto ??= h.imagen?.url;
  }
  for (const tarifa of servicio.service_rates ?? []) {
    const conceptos = getPackageItems(tarifa);
    const nombre = hospitalDeConceptos(conceptos);
    const precio = Number(tarifa.price);
    const incluye = conceptos.filter(c => !/^paciente\s/i.test(c));
    if (!nombre && !tarifa.doctor && !incluye.length && !(precio >= 1000)) continue;
    sede(typeof nombre === "string" ? nombre : null).opciones.push({
      tarifa, incluye, precio: Number.isFinite(precio) && precio >= 1000 ? precio : null,
    });
  }
  const preferido = (o: Opcion) => !!medico && o.tarifa.doctor?.slug === medico;
  const sedes = [...mapa.values()].map(s => {
    s.opciones.sort((a,b) => Number(preferido(b)) - Number(preferido(a)) || (a.precio ?? Infinity) - (b.precio ?? Infinity));
    const precios = s.opciones.flatMap(o => o.precio === null ? [] : [o.precio]);
    return { ...s, conMedico: s.opciones.some(preferido), minimo: precios.length ? Math.min(...precios) : null };
  });
  return sedes.sort((a,b) => Number(b.conMedico) - Number(a.conMedico) || Number(!a.nombre) - Number(!b.nombre) ||
    (a.minimo ?? Infinity) - (b.minimo ?? Infinity));
}
