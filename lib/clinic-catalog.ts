import type {
  ClinicaNuevaType, DoctorEquipoType, PaqueteType, ProcedimientoType, ServicioDeTarifaType,
} from "@/types/clinic";
import { mensualidadMinima } from "@/lib/financiamiento";
import { formatPrice } from "@/lib/format-price";

/**
 * Lógica del diseño nuevo, compartida por el catálogo de la clínica
 * (/clinics/[slug]) y la página de procedimiento
 * (/specialty/[especialidad]/[servicio] cuando el servicio no tiene landing).
 *
 * Modelo: cada tarifa (service_rate) es un paquete; las tarifas de un mismo
 * servicio médico forman un procedimiento. Un procedimiento tiene una sola
 * URL, la de /specialty: el catálogo de la clínica enlaza ahí.
 */

/** Postgres puede devolver el decimal como string. */
export function precioDe(paquete: PaqueteType): number {
  const n = Number(paquete.price);
  return Number.isFinite(n) ? n : 0;
}

/** price 0 = sin precio publicado ("Cotiza en minutos", "Conoce más"). */
export const tienePrecio = (paquete: PaqueteType) => precioDe(paquete) > 0;

/** Sin comercialidad va al final; empate → el más barato primero. */
function porComercialidad(a: PaqueteType, b: PaqueteType) {
  const ca = a.comercialidad ?? Number.MAX_SAFE_INTEGER;
  const cb = b.comercialidad ?? Number.MAX_SAFE_INTEGER;
  return ca - cb || precioDe(a) - precioDe(b);
}

// ─── Catálogo de la clínica ──────────────────────────────────────────────────

type GrupoDeServicio = { servicio: ServicioDeTarifaType; paquetes: PaqueteType[] };

/** Tarifas de la clínica agrupadas por servicio médico, en orden comercial. */
export function serviciosDe(clinica: ClinicaNuevaType): GrupoDeServicio[] {
  const grupos = new Map<string, GrupoDeServicio>();
  for (const paquete of clinica.service_rates ?? []) {
    const servicio = paquete.medical_service;
    if (!servicio?.slug) continue;
    const grupo = grupos.get(servicio.slug) ?? { servicio, paquetes: [] };
    grupo.paquetes.push(paquete);
    grupos.set(servicio.slug, grupo);
  }
  const lista = [...grupos.values()];
  for (const g of lista) g.paquetes.sort(porComercialidad);
  return lista.sort((a, b) => porComercialidad(a.paquetes[0], b.paquetes[0]));
}

/**
 * Tarjetas del catálogo: las tarifas marcadas `enCatalogo`. Si la clínica no
 * marcó ninguna (aún no se captura), una tarjeta por servicio con su primer
 * paquete, para que el catálogo nunca salga vacío.
 */
export function tarjetasDeCatalogo(clinica: ClinicaNuevaType): PaqueteType[] {
  const marcadas = (clinica.service_rates ?? [])
    .filter((p) => p.enCatalogo && p.medical_service?.slug)
    .sort(porComercialidad);
  if (marcadas.length > 0) return marcadas;
  return serviciosDe(clinica).map((g) => g.paquetes[0]);
}

/** Servicios sin ninguna tarjeta: salen como enlaces bajo el catálogo. */
export function serviciosSinTarjeta(clinica: ClinicaNuevaType, tarjetas: PaqueteType[]) {
  const conTarjeta = new Set(tarjetas.map((t) => t.medical_service?.slug));
  return serviciosDe(clinica).filter((g) => !conTarjeta.has(g.servicio.slug));
}

/**
 * URL del procedimiento: siempre /specialty (landing o página nueva, según el
 * servicio). Sin especialidad no hay página: devuelve null y no se enlaza.
 */
export function rutaProcedimiento(servicio: ServicioDeTarifaType, paqueteId?: number) {
  if (!servicio.specialty?.slug) return null;
  const base = `/specialty/${servicio.specialty.slug}/${servicio.slug}`;
  return paqueteId ? `${base}?paquete=${paqueteId}` : base;
}

// ─── Página de procedimiento ─────────────────────────────────────────────────

export type Procedimiento = { servicio: ProcedimientoType; paquetes: PaqueteType[] };

/**
 * Paquetes que entran en la página nueva: solo los de clínicas con
 * `disenoNuevo` (así el diseño avanza clínica por clínica). Las tarifas de
 * clínicas sin migrar o sin clínica siguen en la vista anterior.
 */
export function paquetesDelProcedimiento(servicio: ProcedimientoType): PaqueteType[] {
  return (servicio.service_rates ?? []).filter((p) => p.clinic?.disenoNuevo).sort(porComercialidad);
}

/**
 * ¿La página de /specialty usa el diseño nuevo? Solo si el servicio no tiene
 * landing (la landing manda), tiene paquetes de una clínica migrada y, si son
 * varios, todos tienen nombre: sin `package_label` las pestañas saldrían
 * repetidas (la auditoría encontró 37 casos así).
 */
export function usaPaginaNueva(servicio: ProcedimientoType, paquetes: PaqueteType[]) {
  if (servicio.has_landing_page || paquetes.length === 0) return false;
  return paquetes.length === 1 || paquetes.every((p) => p.package_label?.trim());
}

// ─── Comunes ─────────────────────────────────────────────────────────────────

export const tituloDePaquete = (p: PaqueteType) =>
  p.package_label || p.medical_service?.name || "";

export const tituloDeTarjeta = (p: PaqueteType) =>
  p.tituloTarjeta || p.package_label || p.medical_service?.name || "";

/** Pesos sin centavos: "$18,588". */
export const pesos = (monto: number) => formatPrice(monto, 0);

/**
 * Mensualidad más baja a meses, o null si no aplica: sin precio, por debajo
 * del piso de lib/financiamiento.ts o con `periodo` (ya es un cobro mensual).
 */
export function mensualidadDe(p: PaqueteType) {
  if (p.periodo || !tienePrecio(p)) return null;
  return mensualidadMinima(precioDe(p));
}

/** Doctores sin repetir: los de las tarifas y, si no hay, el de respaldo. */
export function equipoDe(paquetes: PaqueteType[], respaldo: DoctorEquipoType | null | undefined) {
  const vistos = new Map<string, DoctorEquipoType>();
  for (const p of paquetes) if (p.doctor?.slug) vistos.set(p.doctor.slug, p.doctor);
  if (vistos.size === 0 && respaldo?.slug) vistos.set(respaldo.slug, respaldo);
  return [...vistos.values()];
}

/**
 * Número de WhatsApp de una clínica (solo dígitos): sale de
 * `contactWhatsappLink` (wa.me/<n> o ?phone=<n>); si no se puede leer, el
 * global de site-config.
 */
export function whatsappDe(clinica: { contactWhatsappLink: string | null } | null | undefined, global: string) {
  const link = clinica?.contactWhatsappLink ?? "";
  const m = link.match(/wa\.me\/(\d+)/) ?? link.match(/phone=(\d+)/);
  return m?.[1] ?? global;
}

export const enlaceWhatsapp = (numero: string, texto: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

/** tel: con lada 52 si el número viene a 10 dígitos. */
export function enlaceTelefono(telefono: string | null | undefined, respaldo: string) {
  const digitos = telefono?.replace(/\D/g, "") || respaldo;
  return `tel:+${digitos.length === 10 ? `52${digitos}` : digitos}`;
}

/** "Hola {nombre}" + { nombre: "Ana" } → "Hola Ana". Las llaves sin valor quedan vacías. */
export function plantilla(texto: string, valores: Record<string, string | number>) {
  return texto.replace(/\{(\w+)\}/g, (_, k) => String(valores[k] ?? ""));
}
