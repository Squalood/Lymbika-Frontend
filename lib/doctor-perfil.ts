import type { DestinoCaso, DoctorHistoriaType, DoctorPerfilType, DoctorType } from "@/types/doctor";
import type { ServiceRateType } from "@/types/medical-service";
import { clean } from "@/lib/utils";

/**
 * Lógica del perfil público del doctor (/doctor/[doctorSlug]): del registro de Strapi a lo que
 * pinta cada sección. Regla de la página: lo que el doctor no tiene capturado no se muestra;
 * aquí no hay textos de respaldo de otro médico.
 */

// ─── Cita ────────────────────────────────────────────────────────────────────

export type ContactoDoctor = { tipo: "calendario"; url: string } | { tipo: "whatsapp"; numero: string };

/**
 * `contactButton` guarda un teléfono o un enlace. Los enlaces de WhatsApp (wa.me, api.whatsapp.com)
 * se tratan como WhatsApp: dentro del iframe del calendario no cargan.
 */
export function contactoDoctor(contactButton: string | null | undefined, whatsappSitio: string): ContactoDoctor {
  const valor = clean(contactButton);
  if (!valor) return { tipo: "whatsapp", numero: whatsappSitio };
  if (!valor.startsWith("http")) return { tipo: "whatsapp", numero: valor.replace(/\D/g, "") || whatsappSitio };
  if (/wa\.me|whatsapp\.com/i.test(valor)) {
    return { tipo: "whatsapp", numero: valor.match(/(?:wa\.me\/|phone=)\+?(\d+)/i)?.[1] ?? whatsappSitio };
  }
  return { tipo: "calendario", url: `${valor}${valor.includes("?") ? "&" : "?"}embed=1` };
}

export function mensajeCita(nombre: string, motivo?: string | null) {
  return `Hola, quiero una cita con ${nombre.trim()}.${motivo ? ` ${motivo.trim()}` : ""}`;
}

/** "Lunes | Martes | Viernes" → "Lunes, Martes, Viernes". */
export const sinBarras = (texto?: string | null) =>
  clean(texto?.split("|").map((t) => t.trim()).filter(Boolean).join(", "));

/** "15:00:00" → "3:00 p. m."; null si no es una hora. */
function hora12(hora?: string | null) {
  const m = hora?.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "p. m." : "a. m."}`;
}

/** Las horas solo salen si el cierre es posterior al inicio: hay fichas con "15:00 a 06:30". */
export function horarioDoctor(d: Pick<DoctorType, "dayAvailable" | "startAvailability" | "closedAvailability">) {
  const dias = sinBarras(d.dayAvailable) ?? null;
  const inicio = hora12(d.startAvailability);
  const fin = hora12(d.closedAvailability);
  const horas = inicio && fin && d.closedAvailability > d.startAvailability ? `${inicio} a ${fin}` : null;
  return dias || horas ? { dias, horas } : null;
}

// ─── Servicios ───────────────────────────────────────────────────────────────

export type ServicioPerfil = {
  id: number;
  nombre: string;
  tipo: string;
  descripcion?: string;
  imagen?: string;
  /** null = sin precio publicado. */
  precio: number | null;
  desde: boolean;
  duracion: number | null;
  /** Indicaciones de la tarifa ("Traer estudios previos"). */
  notas?: string;
  href?: string;
};

const ORDEN_TIPO = ["consultation", "procedure", "surgery", "study"];

const rutaServicio = (s: NonNullable<ServiceRateType["medical_service"]>) =>
  s.slug && s.specialty?.slug
    ? `/specialty/${encodeURIComponent(s.specialty.slug)}/${encodeURIComponent(s.slug)}`
    : undefined;

/**
 * Un servicio por tarjeta, con la más barata de sus tarifas. Las tarifas de consulta están
 * capturadas sin el IVA de 8 % ($1,111.11 = $1,200), así que su precio solo se publica cuando
 * coincide con `priceCon`, que es lo que paga el paciente (ver `lib/strapi/catalogo-cirugias.ts`).
 */
export function serviciosDoctor(d: Pick<DoctorPerfilType, "service_rates" | "priceCon">): ServicioPerfil[] {
  const grupos = new Map<number, ServiceRateType[]>();
  for (const t of d.service_rates ?? []) {
    if (!t.medical_service) continue;
    grupos.set(t.medical_service.id, [...(grupos.get(t.medical_service.id) ?? []), t]);
  }
  return [...grupos.values()]
    .map((tarifas) => {
      const s = tarifas[0].medical_service!;
      const precios = [...new Set(tarifas.map((t) => Number(t.price)).filter((p) => p > 0))].sort((a, b) => a - b);
      const esConsulta = s.type === "consultation";
      const priceCon = Number(d.priceCon) || 0;
      const precio = esConsulta
        ? precios.some((p) => Math.round(p * 1.08) === Math.round(priceCon)) ? priceCon : null
        : precios[0] ?? null;
      return {
        id: s.id,
        nombre: s.name.trim(),
        tipo: s.type,
        descripcion: clean(s.description),
        imagen: s.image?.url,
        precio,
        desde: !esConsulta && precios.length > 1,
        duracion: tarifas.find((t) => t.duration_min)?.duration_min ?? null,
        notas: tarifas.map((t) => clean(t.notes)).find(Boolean),
        href: rutaServicio(s),
      };
    })
    .sort((a, b) => ORDEN_TIPO.indexOf(a.tipo) - ORDEN_TIPO.indexOf(b.tipo));
}

/**
 * Los casos nacieron en la landing propia de la doctora, donde "creatinina" y "cateter" son
 * páginas. Aquí llevan a la página del mismo servicio médico, si el doctor lo tiene en sus tarifas.
 */
const SERVICIO_DE_DESTINO: Partial<Record<DestinoCaso, string>> = {
  creatinina: "consulta-nefrologica",
  cateter: "colocacion-de-cateter",
};

export type AccionCaso = { tipo: "cita" } | { tipo: "whatsapp" } | { tipo: "pagina"; href: string };

export function accionDeCaso(destino: DestinoCaso | null | undefined, tarifas: ServiceRateType[] | null): AccionCaso {
  if (!destino || destino === "agenda") return { tipo: "cita" };
  const slug = SERVICIO_DE_DESTINO[destino];
  const servicio = slug ? tarifas?.find((t) => t.medical_service?.slug === slug)?.medical_service : null;
  const href = servicio ? rutaServicio(servicio) : undefined;
  return href ? { tipo: "pagina", href } : { tipo: "whatsapp" };
}

// ─── Fotos e historias ───────────────────────────────────────────────────────

/** Fotos para mostrar: sin videos, sin miniaturas (200 px) y sin la portada de un video de historia. */
export function fotosDoctor(d: Pick<DoctorPerfilType, "gallery" | "landingHistorias">) {
  const portadasDeVideo = new Set(
    (d.landingHistorias ?? [])
      .filter((h) => h.cuadros?.some((c) => c.archivo?.mime?.startsWith("video/")))
      .map((h) => h.miniatura?.url)
  );
  return (d.gallery ?? []).filter(
    (f) =>
      f.url &&
      (!f.mime || f.mime.startsWith("image/")) &&
      (f.width == null || f.width > 240) &&
      !portadasDeVideo.has(f.url)
  );
}

export type CuadroHistoria = { video?: string; poster?: string; imagen?: string; texto?: string };
export type Historia = { id: number; titulo: string; miniatura?: string; cuadros: CuadroHistoria[]; boton: string; motivo?: string };

const MAX_RESENAS_EN_HISTORIA = 3;

export function historiasDoctor(d: DoctorPerfilType, resenas: string[]): Historia[] {
  const cuadro = (c: NonNullable<DoctorHistoriaType["cuadros"]>[number], poster?: string): CuadroHistoria | null => {
    const texto = clean(c.texto);
    const url = c.archivo?.url;
    if (url && c.archivo?.mime?.startsWith("video/")) return { video: url, poster, texto };
    if (url) return { imagen: url, texto };
    return texto ? { texto } : null;
  };
  return (d.landingHistorias ?? [])
    .map((h) => {
      const miniatura = h.miniatura?.url;
      const cuadros = (h.cuadros ?? []).map((c) => cuadro(c, miniatura)).filter((c): c is CuadroHistoria => !!c);
      if (h.agregarResenas) cuadros.push(...resenas.slice(0, MAX_RESENAS_EN_HISTORIA).map((r) => ({ texto: `“${r}”` })));
      return {
        id: h.id,
        titulo: h.titulo,
        miniatura,
        cuadros,
        boton: clean(h.boton) ?? "Solicitar cita",
        motivo: clean(d.landingCasos?.[(h.caso ?? 1) - 1]?.motivo),
      };
    })
    .filter((h) => h.titulo && h.cuadros.length > 0);
}
