import { cache } from "react";
import { getAuthToken } from "./get-token";
import { getUserMeLoader } from "./get-user-me-loader";
import { AdminCaseType, MiembroEquipo, OpcionCatalogo } from "@/types/case";
import { ESTADOS_CERRADOS, ETAPAS, VISTAS, type Etapa, type Vista } from "@/lib/case/labels";
import { hoyEnJuarez, sumarDias } from "@/lib/case/operations";

/**
 * Lectura de casos para /dashboard/operations.
 *
 * Usa la sesión del usuario (cookie `jwt`) contra el core REST de `case`. Quién
 * puede entrar lo decide Strapi: cualquier rol con permisos find/findOne/
 * create/update sobre `case`. Aquí no se revisa ningún nombre de rol a mano.
 * Si el usuario tiene un doctor ligado, Strapi solo le devuelve sus casos.
 */

const BASE = process.env.NEXT_PUBLIC_BACKEND_URL;
export const CASOS_POR_PAGINA = 25;

async function getStrapi(path: string) {
  const token = await getAuthToken();
  if (!token) return { status: 401, json: null };
  // Sin respuesta (Strapi caído o dormido) = status 0: es un error, no «sin permiso».
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).catch((e) => {
    console.error(`[case-admin] sin respuesta de Strapi en ${path.split("?")[0]}:`, e);
    return null;
  });
  if (!res) return { status: 0, json: null };
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

/** Estado del contacto de WhatsApp de un caso (agendado, esperando_respuesta, declino, escalado) o null. */
export async function estadoContactoDe(documentId: string): Promise<string | null> {
  const { status, json } = await getStrapi(`/api/cases/${encodeURIComponent(documentId)}?fields[0]=estadoContacto`);
  return status === 200 ? (json?.data?.estadoContacto ?? null) : null;
}

export type Acceso = "ok" | "sin-sesion" | "sin-permiso" | "error";

export type DoctorAsignado = { documentId: string; doctorName: string };

/** Cuenta de la sesión en una sola lectura (`GET /operacion/mi-entorno`, 28-dic-2026). */
export type Entorno = {
  acceso: "ok" | "sin-permiso";
  doctorAsignado: (DoctorAsignado & { asistente?: boolean }) | null;
  doctor: { documentId: string; doctorName: string | null; slug: string | null } | null;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  nivelEquipo: string | null;
  areasTrabajo: string[];
  /** Solo dirección con ficha de doctor (igual que `meta.vista` de `/cases`); null = los demás. */
  vista: { ficha: DoctorAsignado; actual: "direccion" | "medico" } | null;
};

/**
 * Si entra, su doctor, nombre, nivel y áreas: lo que el layout del asistente pedía en tres lecturas
 * (`/cases` y `/users/me` dos veces; Dr. Parra: «lenta la entrada»). `cache` es por petición: nunca
 * se comparte entre usuarios. null = no se pudo leer (Strapi viejo sin la ruta, caído o sesión
 * vencida); entonces cada función cae a su lectura de siempre, que decide.
 */
export const miEntorno = cache(async (): Promise<Entorno | null> => {
  const { status, json } = await getStrapi("/api/operacion/mi-entorno");
  const d = json?.data;
  // Sin `vista` es un Strapi anterior al cruce con «Atender como médico»: se cae a `/cases`, que sí la trae.
  if (status !== 200 || (d?.acceso !== "ok" && d?.acceso !== "sin-permiso") || !("vista" in d)) return null;
  return d as Entorno;
});

/** Una sola consulta por render: la piden el layout, el dashboard y las páginas. */
const consultarAcceso = cache(async () => {
  const e = await miEntorno();
  // Mismo resultado que `GET /cases` (status, `meta.doctorAsignado` y `meta.vista`), sin leer casos.
  if (e) return { status: e.acceso === "ok" ? 200 : 403, json: { meta: { doctorAsignado: e.doctorAsignado ?? undefined, vista: e.vista ?? undefined } } };
  return getStrapi("/api/cases?pagination[pageSize]=1&fields[0]=caseNumber");
});

/**
 * 200 = equipo (coordinación o especialista), 401 = sesión vencida, 403 = usuario sin el rol.
 * Lo demás (500, Strapi sin responder) es «error»: antes caía en «sin permiso» y un médico o
 * alguien del equipo veía el panel de paciente cuando Strapi fallaba (26-dic-2026).
 */
export async function verificarAcceso(): Promise<Acceso> {
  const { status } = await consultarAcceso();
  if (status === 200) return "ok";
  if (status === 401) return "sin-sesion";
  if (status === 403) return "sin-permiso";
  return "error";
}

/** A dónde entra una cuenta que `/cases` no deja pasar (`GET /operacion/mi-acceso` del backend). */
export type EstadoCuenta =
  | { estado: "medico_activo" | "equipo" | "cliente" }
  /** `datos`: lo que ya mandó (null = falta su registro corto; undefined = el backend aún no lo informa). */
  | { estado: "en_revision"; datos?: { nombre: string; cedula: string; especialidad: string | null } | null }
  | { estado: "medico_pendiente"; pendientes: string[] }
  | { estado: "sin-sesion" | "error" };

export const miAcceso = cache(async (): Promise<EstadoCuenta> => {
  const { status, json } = await getStrapi("/api/operacion/mi-acceso");
  if (status === 401) return { estado: "sin-sesion" };
  const e = json?.data?.estado;
  if (status !== 200 || typeof e !== "string") return { estado: "error" };
  if (e === "medico_pendiente") return { estado: e, pendientes: Array.isArray(json.data.pendientes) ? json.data.pendientes : [] };
  if (["medico_activo", "equipo", "cliente", "en_revision"].includes(e)) return { estado: e as "cliente" };
  return { estado: "error" };
});

/**
 * Solo dirección con ficha de doctor: en qué vista está (`meta.vista` de `/cases`, la guarda Strapi
 * en su usuario). null = cualquier otra cuenta.
 */
export async function vistaDeDireccion(): Promise<{ ficha: DoctorAsignado; actual: "direccion" | "medico" } | null> {
  const { json } = await consultarAcceso();
  const v = json?.meta?.vista;
  return v?.ficha?.documentId && (v.actual === "medico" || v.actual === "direccion") ? v : null;
}

/**
 * Doctor ligado al usuario (campo `doctor` del user en Strapi). Si existe,
 * Strapi ya le filtra los casos a los suyos y no le deja reasignarlos; aquí
 * solo sirve para ajustar la vista. null = coordinación, ve todo.
 */
export async function doctorAsignado(): Promise<DoctorAsignado | null> {
  const { json } = await consultarAcceso();
  return json?.meta?.doctorAsignado ?? null;
}

/**
 * ¿Es un doctor de la red y nada más? (dic-2026, Dr. Parra: «solo tiene que ver
 * su consultorio»). Comparte rol con el equipo, así que se reconoce por su ficha.
 * No cuenta quien además dirige, supervisa o lleva coordinación médica: ese
 * trabaja con el equipo y ve todo. Si no se puede saber, no se le quita nada.
 * Solo ajusta la vista; qué datos recibe lo decide Strapi (misma regla en
 * `esSoloDoctor` de `operacion/utils/equipo.ts`).
 */
export const esSoloDoctor = cache(async (): Promise<boolean> => {
  const e = await miEntorno();
  const [doctor, yo] = e ? [e.doctorAsignado, { ok: true as const, data: e }] : await Promise.all([doctorAsignado(), getUserMeLoader()]);
  if (!doctor || !yo.ok) return false;
  const { nivelEquipo, areasTrabajo } = yo.data as { nivelEquipo?: string | null; areasTrabajo?: unknown };
  if (["direccion", "direccion_medica", "control"].includes(nivelEquipo ?? "")) return false;
  return !(Array.isArray(areasTrabajo) && areasTrabajo.includes("coordinacion_medica"));
});

export type FiltrosBandeja = {
  etapa?: Etapa | "urgentes" | null;
  vista?: Vista | null;
  q?: string | null;
  page?: number;
};

/**
 * Query de la bandeja. Cada condición va en su propio `filters[$and][n]` para
 * que los `$or` (búsqueda, nulos) no se pisen entre sí. `coordinador` y
 * `responsable` no son filtros de Strapi: los resuelve el controller de case.
 */
function filtrosQuery({ etapa, vista, q }: FiltrosBandeja) {
  const params = new URLSearchParams();
  let n = 0;
  const y = (condicion: Record<string, string>) => {
    for (const [ruta, valor] of Object.entries(condicion)) {
      params.set(`filters[$and][${n}]${ruta}`, valor);
    }
    n++;
  };
  const enLista = (campo: string, valores: string[], operador = "$in") =>
    Object.fromEntries(valores.map((v, i) => [`[${campo}][${operador}][${i}]`, v]));
  const abiertos = () => y(enLista("estado", ESTADOS_CERRADOS, "$notIn"));

  // Los casos de prueba solo salen en su vista. Los anteriores al campo lo
  // tienen en null, por eso no basta con `$ne: true` (en SQL excluye los null).
  if (vista === "pruebas") y({ "[isTest][$eq]": "true" });
  else y({ "[$or][0][isTest][$null]": "true", "[$or][1][isTest][$eq]": "false" });

  if (etapa === "urgentes") {
    y({ "[emergencyFlag][$eq]": "true" });
    abiertos();
  } else if (etapa) {
    y(enLista("estado", ETAPAS.find((e) => e.clave === etapa)?.estados ?? []));
  }

  const hoy = hoyEnJuarez();
  switch (vista) {
    case "mios":
      params.set("coordinador", "yo");
      abiertos();
      break;
    case "vencidas":
      y({ "[nextActionDue][$lt]": hoy });
      abiertos();
      break;
    case "hoy":
      y({ "[nextActionDue][$eq]": hoy });
      abiertos();
      break;
    case "sin_responsable":
      params.set("responsable", "ninguno");
      abiertos();
      break;
    case "sin_accion":
      y({ "[$or][0][nextAction][$null]": "true", "[$or][1][nextAction][$eq]": "" });
      abiertos();
      break;
    case "origen_pendiente":
      y({ "[$or][0][originType][$null]": "true", "[$or][1][originType][$eq]": "pending" });
      break;
    case "seguimiento":
      y({ "[nextReviewDate][$gte]": hoy, "[nextReviewDate][$lte]": sumarDias(hoy, 7) });
      abiertos();
      break;
    // Triage de WhatsApp: lo que la persona de seguimiento retoma en su bloque.
    case "whatsapp_espera":
      y({ "[estadoContacto][$eq]": "esperando_respuesta" });
      abiertos();
      break;
    case "whatsapp_escalados":
      y({ "[estadoContacto][$eq]": "escalado" });
      abiertos();
      break;
  }

  const busqueda = q?.trim();
  if (busqueda) {
    y(
      Object.fromEntries(
        ["fullName", "caseNumber", "phone"].map((campo, i) => [
          `[$or][${i}][${campo}][$containsi]`,
          busqueda,
        ])
      )
    );
  }
  return params;
}

/** Las vistas con fecha se ordenan por esa fecha; el resto, lo más nuevo primero. */
const ORDEN_POR_VISTA: Partial<Record<Vista, string>> = {
  vencidas: "nextActionDue:asc",
  hoy: "nextActionDue:asc",
  seguimiento: "nextReviewDate:asc",
};

export type FilaBandeja = Pick<
  AdminCaseType,
  | "documentId"
  | "caseNumber"
  | "fullName"
  | "phone"
  | "estado"
  | "priority"
  | "emergencyFlag"
  | "nextAction"
  | "nextActionDue"
  | "nextActionOwner"
  | "blocker"
  | "coordinator"
  | "originType"
  | "originDetail"
  | "nextReviewDate"
  | "estadoContacto"
  | "citaConsulta"
  | "createdAt"
  | "updatedAt"
  | "medical_service"
>;

export async function listarCasos(filtros: FiltrosBandeja) {
  const params = filtrosQuery(filtros);
  params.set("sort[0]", (filtros.vista && ORDEN_POR_VISTA[filtros.vista]) || "createdAt:desc");
  params.set("pagination[page]", String(filtros.page ?? 1));
  params.set("pagination[pageSize]", String(CASOS_POR_PAGINA));
  [
    "caseNumber",
    "fullName",
    "phone",
    "estado",
    "priority",
    "emergencyFlag",
    "nextAction",
    "nextActionDue",
    "blocker",
    "originType",
    "originDetail",
    "nextReviewDate",
    "estadoContacto",
    "citaConsulta",
    "createdAt",
    "updatedAt",
  ].forEach((campo, i) => params.set(`fields[${i}]`, campo));
  params.set("populate[medical_service][fields][0]", "name");

  const { status, json } = await getStrapi(`/api/cases?${params}`);
  if (status !== 200 || !json) return { casos: [] as FilaBandeja[], total: 0, paginas: 1 };
  return {
    casos: (json.data ?? []) as FilaBandeja[],
    total: json.meta?.pagination?.total ?? 0,
    paginas: json.meta?.pagination?.pageCount ?? 1,
  };
}

async function contar(filtros: FiltrosBandeja) {
  const params = filtrosQuery(filtros);
  params.set("pagination[pageSize]", "1");
  params.set("fields[0]", "caseNumber");
  const { json } = await getStrapi(`/api/cases?${params}`);
  return (json?.meta?.pagination?.total ?? 0) as number;
}

/**
 * Totales de los chips de la bandeja: por etapa (sin vista) y por vista (sin
 * etapa). Cada uno es independiente de la búsqueda y del otro filtro.
 */
export async function contarBandeja() {
  const etapas: (Etapa | "urgentes" | null)[] = [null, "urgentes", ...ETAPAS.map((e) => e.clave)];
  const [porEtapa, porVista] = await Promise.all([
    Promise.all(etapas.map(async (etapa) => [etapa ?? "todos", await contar({ etapa })] as const)),
    Promise.all(VISTAS.map(async ({ clave }) => [clave, await contar({ vista: clave })] as const)),
  ]);
  return {
    etapas: Object.fromEntries(porEtapa) as Record<string, number>,
    vistas: Object.fromEntries(porVista) as Record<Vista, number>,
  };
}

/** Coordinación y especialistas: opciones de coordinador y responsable. */
export async function listarEquipo(): Promise<MiembroEquipo[]> {
  const { status, json } = await getStrapi("/api/cases/equipo/miembros");
  return status === 200 ? ((json?.data ?? []) as MiembroEquipo[]) : [];
}

export type CasoConTelefono = Pick<AdminCaseType, "documentId" | "caseNumber" | "fullName" | "estado">;

/**
 * Casos con el mismo teléfono, para avisar al dar de alta uno nuevo. El
 * teléfono se guarda como lo escribieron ("656 123 4567", "+52…"): Strapi
 * busca por los últimos 4 dígitos y aquí se comparan los 10 últimos.
 */
export async function casosConTelefono(telefono: string): Promise<CasoConTelefono[]> {
  const digitos = telefono.replace(/\D/g, "").slice(-10);
  if (digitos.length < 10) return [];
  const params = new URLSearchParams({
    "filters[phone][$containsi]": digitos.slice(-4),
    "pagination[pageSize]": "50",
    "fields[0]": "caseNumber",
    "fields[1]": "fullName",
    "fields[2]": "estado",
    "fields[3]": "phone",
  });
  const { status, json } = await getStrapi(`/api/cases?${params}`);
  if (status !== 200) return [];
  return ((json?.data ?? []) as (CasoConTelefono & { phone: string })[])
    .filter((c) => c.phone.replace(/\D/g, "").slice(-10) === digitos)
    .map(({ documentId, caseNumber, fullName, estado }) => ({ documentId, caseNumber, fullName, estado }));
}

export async function obtenerCaso(documentId: string): Promise<AdminCaseType | null> {
  if (!/^[a-z0-9]{10,40}$/i.test(documentId)) return null;
  const params = new URLSearchParams({
    "populate[medical_service][fields][0]": "name",
    "populate[selected_doctor][fields][0]": "doctorName",
    "populate[doctorReferente][fields][0]": "doctorName",
    "populate[hospital][fields][0]": "hospitalName",
    "populate[documents]": "true",
    "populate[followUpTasks]": "true",
  });
  const { status, json } = await getStrapi(`/api/cases/${documentId}?${params}`);
  return status === 200 ? (json?.data as AdminCaseType) : null;
}

// ── Catálogos para los selectores (públicos, cambian poco) ──────────────────

async function catalogo(
  path: string,
  campo: string
): Promise<OpcionCatalogo[]> {
  try {
    const res = await fetch(
      `${BASE}${path}?fields[0]=${campo}&sort[0]=${campo}:asc&pagination[pageSize]=500`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const json = await res.json();
    return (json.data ?? [])
      .filter((r: Record<string, unknown>) => r[campo])
      .map((r: Record<string, string>) => ({
        documentId: r.documentId,
        label: String(r[campo]).trim(),
      }))
      // Strapi ordena con los espacios sobrantes de los nombres; se reordena ya limpio.
      .sort((a: OpcionCatalogo, b: OpcionCatalogo) => a.label.localeCompare(b.label, "es"));
  } catch {
    return [];
  }
}

export async function catalogosDelCaso() {
  const [doctores, hospitales, procedimientos] = await Promise.all([
    catalogo("/api/doctors", "doctorName"),
    catalogo("/api/hospitals", "hospitalName"),
    catalogo("/api/medical-services", "name"),
  ]);
  return { doctores, hospitales, procedimientos };
}

// ── Cierre de contactos del día (Fase 1, 25-dic-2026) ────────────────────────
// Solo lectura de GET /api/cases (el alcance lo aplica Strapi: cada quien ve lo
// que ya ve en la bandeja). Mensajes y conversaciones de WhatsApp no existen en
// el sistema todavía: no se inventan, la tarjeta los marca como «sin captura».

export type ResumenContactos = {
  hoy: string;
  nuevosHoy: number;
  nuevosPorCanal: Record<string, number>;
  abiertos: number;
  sinResponsable: number;
  sinSiguientePaso: number;
  seguimientosVencidos: number;
  /** Abiertos con la próxima acción para hoy. */
  paraHoy: number;
  /** true si la consulta de abiertos llegó al tope y las cifras pueden ser mayores. */
  incompleto: boolean;
};

const TOPE_ABIERTOS = 500;

export async function resumenContactos(): Promise<ResumenContactos | null> {
  const hoy = hoyEnJuarez();
  const base = (extra: Record<string, string>) =>
    new URLSearchParams({
      "pagination[pageSize]": String(TOPE_ABIERTOS),
      "fields[0]": "estado",
      "fields[1]": "channel",
      "fields[2]": "nextAction",
      "fields[3]": "nextActionDue",
      "fields[4]": "createdAt",
      "fields[5]": "isTest",
      "populate[coordinator][fields][0]": "id",
      "populate[nextActionOwner][fields][0]": "id",
      ...extra,
    });
  // Hoy en Juárez empieza a las 06:00 o 07:00 UTC; con un día de margen y el filtro fino aquí.
  const desde = `${sumarDias(hoy, -1)}T00:00:00.000Z`;
  const [nuevos, abiertos] = await Promise.all([
    getStrapi(`/api/cases?${base({ "filters[createdAt][$gte]": desde })}`),
    getStrapi(`/api/cases?${base(Object.fromEntries(ESTADOS_CERRADOS.map((e, i) => [`filters[estado][$notIn][${i}]`, e])))}`),
  ]);
  if (nuevos.status !== 200 || abiertos.status !== 200) return null;
  type Fila = { estado: string; channel: string | null; nextAction: string | null; nextActionDue: string | null; createdAt: string; isTest?: boolean; coordinator?: unknown; nextActionOwner?: unknown };
  const diaJuarez = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Ciudad_Juarez" }).format(new Date(iso));
  const reales = (l: Fila[]) => l.filter((c) => !c.isTest);
  const deHoy = reales((nuevos.json?.data ?? []) as Fila[]).filter((c) => diaJuarez(c.createdAt) === hoy);
  const ab = reales((abiertos.json?.data ?? []) as Fila[]);
  const porCanal: Record<string, number> = {};
  for (const c of deHoy) porCanal[c.channel ?? "sin_canal"] = (porCanal[c.channel ?? "sin_canal"] ?? 0) + 1;
  return {
    hoy,
    nuevosHoy: deHoy.length,
    nuevosPorCanal: porCanal,
    abiertos: ab.length,
    sinResponsable: ab.filter((c) => !c.coordinator && !c.nextActionOwner).length,
    sinSiguientePaso: ab.filter((c) => !c.nextAction?.trim()).length,
    seguimientosVencidos: ab.filter((c) => c.nextActionDue && c.nextActionDue < hoy).length,
    paraHoy: ab.filter((c) => c.nextActionDue === hoy).length,
    incompleto: (abiertos.json?.meta?.pagination?.total ?? 0) > TOPE_ABIERTOS,
  };
}

/**
 * El médico que se registró desde la liga para médicos pide su alta: el backend crea una tarea
 * para dirección (una por cuenta, idempotente) y no le da rol ni acceso a casos.
 */
export async function solicitarAltaMedico(): Promise<EstadoCuenta> {
  const token = await getAuthToken();
  if (!token) return { estado: "sin-sesion" };
  const res = await fetch(`${BASE}/api/operacion/solicitud-medico`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { estado: "error" };
  if (res.status === 401) return { estado: "sin-sesion" };
  const json = await res.json().catch(() => null);
  const e = json?.data?.estado;
  if (res.status !== 200 || typeof e !== "string") return { estado: "error" };
  if (e === "medico_pendiente") return { estado: e, pendientes: json.data.pendientes ?? [] };
  if (e === "en_revision") return { estado: e, datos: json.data.datos };
  return { estado: e as "medico_activo" };
}
