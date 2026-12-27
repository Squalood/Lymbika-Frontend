"use server";

import { z } from "zod";
import { buscarCasosPorTelefono, crearCasoManual, guardarPanel } from "@/app/data/actions/case-admin-actions";
import { listarEquipo, resumenContactos, type CasoConTelefono, type ResumenContactos } from "@/app/data/services/case-admin-service";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { mutateData } from "@/app/data/services/mutate-data";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import { INTERESES, nombreProvisional, procedenciaDe, relatoCaptura, type CanalCaptura, type InteresCaptura } from "@/lib/contactos";
import type { MiembroEquipo } from "@/types/case";

/**
 * Captura rápida de contactos (Fase 1). No hay API nueva: compone lo que /dashboard/operations
 * ya usa (`buscarCasosPorTelefono`, `crearCasoManual`, `guardarPanel`) y la lectura de casos.
 * Nada sale al paciente ni a analítica. Hoy no existe un «contacto» sin caso en el backend: aquí
 * solo se registra a quien tiene un interés que seguir, y siempre como caso.
 */

/** Sedes desde la configuración de las unidades (la misma que pinta sus páginas), no una lista fija. */
function sedesDeUnidades(): string[] {
  return Object.values(FARMACIAS).map((f) => `${f.nombre} · ${f.ciudad}`);
}

export async function datosCaptura(): Promise<{ equipo: MiembroEquipo[]; yo: string | null; sedes: string[] }> {
  const [equipo, me] = await Promise.all([listarEquipo(), getUserMeLoader().catch(() => null)]);
  return { equipo, yo: (me as { data?: { documentId?: string } } | null)?.data?.documentId ?? null, sedes: sedesDeUnidades() };
}

export async function recargarResumenContactos(): Promise<ResumenContactos | null> {
  return resumenContactos().catch(() => null);
}

export async function coincidenciasTelefonos(telefonos: string[]): Promise<Record<string, CasoConTelefono[]>> {
  const lista = telefonos.slice(0, 20);
  const pares = await Promise.all(lista.map(async (t) => [t, await buscarCasosPorTelefono(t)] as const));
  return Object.fromEntries(pares);
}

const telefonoSchema = z.object({
  telefono: z.string().regex(/^\d{10}$/),
  /** nuevo: sin casos previos · episodio: misma persona, vuelve por otra cosa · otro: otra persona con ese teléfono. */
  modo: z.enum(["nuevo", "episodio", "otro"]),
  /** Folio del caso anterior que se eligió como referencia (episodio u otro paciente). */
  referencia: z.string().trim().max(40).nullable(),
});

const schema = z.object({
  telefonos: z.array(telefonoSchema).min(1).max(20),
  nombre: z.string().trim().max(120),
  canal: z.enum(["whatsapp", "llamada", "mostrador", "consultorio", "referencia", "web", "otro"]),
  sede: z.string().trim().max(80),
  intereses: z.array(z.enum(INTERESES.map((n) => n.clave) as [InteresCaptura, ...InteresCaptura[]])).min(1).max(8),
  responsable: z.string().regex(/^[a-z0-9]{10,40}$/i).nullable(),
  proximaAccion: z.string().trim().min(3).max(500),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  nota: z.string().trim().max(500),
});

export type ResultadoCaptura =
  | { telefono: string; ok: true; documentId: string; caseNumber?: string; falta?: string }
  | { telefono: string; ok: false; error: string; existentes?: CasoConTelefono[] };

const seguimientoSchema = z.object({
  proximaAccion: z.string().trim().min(3).max(500),
  responsable: z.string().regex(/^[a-z0-9]{10,40}$/i).nullable(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/**
 * Lo que vuelve trabajable un caso recién creado: la próxima acción en el panel del caso (la ve
 * la bandeja) y una tarea de seguimiento con responsable y fecha (la ve «Mi trabajo»). La tarea
 * lleva un `opKey` fijo por caso: repetir esto (reintento, doble envío) no la duplica. Devuelve
 * qué faltó, si algo, para poder reintentar sin crear otro caso.
 */
async function completarSeguimiento(documentId: string, s: z.infer<typeof seguimientoSchema>): Promise<string | null> {
  const faltas: string[] = [];
  const panel = await guardarPanel(documentId, {
    estado: "new",
    priority: "normal",
    closeReason: null,
    nextAction: s.proximaAccion,
    nextActionOwner: s.responsable,
    nextActionDue: s.fecha,
    blocker: "",
    coordinator: s.responsable,
    nextReviewDate: null,
    estadoContacto: null,
  });
  if (!panel.ok) faltas.push(`próxima acción del caso (${panel.error})`);
  try {
    const r = await mutateData("POST", "/api/tareas", {
      data: {
        titulo: s.proximaAccion.slice(0, 200),
        caso: documentId,
        responsable: s.responsable,
        vencimiento: s.fecha,
        tipoTrabajo: "seguimiento",
        origen: "manual",
        opKey: `contacto:${documentId}:seguimiento`,
      },
    });
    if (r?.error) faltas.push(`tarea de seguimiento (${r.error.message ?? "error"})`);
  } catch {
    faltas.push("tarea de seguimiento (sin conexión)");
  }
  return faltas.length ? `Falta: ${faltas.join(" y ")}.` : null;
}

/** Reintento después de un guardado parcial: el caso ya existe, solo se completa su seguimiento. */
export async function reintentarSeguimiento(documentId: string, datos: z.input<typeof seguimientoSchema>): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = seguimientoSchema.safeParse(datos);
  if (!v.success || !/^[a-z0-9]{10,40}$/i.test(documentId)) return { ok: false, error: "Datos inválidos." };
  const falta = await completarSeguimiento(documentId, v.data);
  return falta ? { ok: false, error: falta } : { ok: true };
}

/**
 * Un caso en etapa «Nuevo» por teléfono elegido, con su seguimiento. Antes de crear vuelve a
 * buscar el teléfono en el servidor: si apareció un caso desde que se revisó en pantalla y el
 * operador no eligió «vuelve por otra cosa» u «otro paciente», no lo crea. Ojo: esa revisión
 * reduce los duplicados pero NO los impide del todo; dos altas simultáneas del mismo número
 * pueden pasar las dos (el alta de casos no tiene clave idempotente ni restricción única).
 */
export async function registrarContactos(entrada: z.input<typeof schema>): Promise<{ ok: true; resultados: ResultadoCaptura[] } | { ok: false; error: string }> {
  const v = schema.safeParse(entrada);
  if (!v.success) return { ok: false, error: "Revisa teléfono, interés y próxima acción." };
  const d = v.data;
  const { channel, originType } = procedenciaDe(d.canal as CanalCaptura);
  const resultados: ResultadoCaptura[] = [];
  for (const t of d.telefonos) {
    const existentes = await buscarCasosPorTelefono(t.telefono);
    if (t.modo === "nuevo" && existentes.length) {
      resultados.push({ telefono: t.telefono, ok: false, error: "Mientras capturabas, alguien registró ese teléfono: ábrelo o elige «vuelve por otra cosa» / «otro paciente».", existentes });
      continue;
    }
    const previo = t.referencia ? existentes.find((c) => c.caseNumber === t.referencia) ?? null : existentes[0] ?? null;
    // Nombre: el escrito solo vale con un teléfono; un nuevo episodio conserva el del caso anterior.
    const escrito = d.telefonos.length === 1 && d.nombre.length >= 2 ? d.nombre : null;
    const fullName = escrito ?? (t.modo === "episodio" && previo ? previo.fullName : nombreProvisional(t.telefono));
    const alta = await crearCasoManual({
      fullName,
      phone: t.telefono,
      city: "",
      narrative: relatoCaptura({
        intereses: d.intereses,
        canal: d.canal as CanalCaptura,
        sede: d.sede,
        nota: d.nota,
        episodioDe: t.modo === "episodio" ? previo?.caseNumber ?? null : null,
        mismoTelefonoQue: t.modo === "otro" ? previo?.caseNumber ?? null : null,
      }),
      medicalService: null,
      coordinator: d.responsable,
      originType,
      originDetail: d.sede,
      channel,
      referredBy: null,
    });
    if (!alta.ok) {
      resultados.push({ telefono: t.telefono, ok: false, error: alta.error });
      continue;
    }
    const falta = await completarSeguimiento(alta.documentId, { proximaAccion: d.proximaAccion, responsable: d.responsable, fecha: d.fecha });
    resultados.push({ telefono: t.telefono, ok: true, documentId: alta.documentId, ...(falta ? { falta } : {}) });
  }
  return { ok: true, resultados };
}
