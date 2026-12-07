"use client";

import { useEffect } from "react";
import type { AvisoNuevo, Avisos } from "@/types/agente";
import { useAvisos } from "./avisos-store";
import { limpiarDatosLocales, sufijoUsuario } from "@/lib/datos-locales";
import { avisosSoportados, mostrarNotificacion, prepararAudio, registrarServiceWorker, sonar, vibrar } from "./notificar";

/**
 * Consulta los avisos del equipo (GET /api/agente/avisos) al montar y cada
 * 2 min, también con la pestaña oculta: es justo cuando sirve la notificación.
 * Los navegadores espacian los timers de pestañas ocultas (≥ 1 min), que basta.
 * Al volver a la pestaña se consulta de inmediato si pasó más de un minuto.
 *
 * Se monta una sola vez (navbar). Sin sesión no consulta; si el servidor
 * responde 204 (cliente de la tienda, sin permisos de equipo) deja de consultar
 * durante la sesión de la pestaña.
 *
 * Solo lo urgente (alertas y escalamientos) suena y notifica; lo demás solo
 * sube el contador. Fuera de su jornada el servidor no manda nuevos.
 */

const CADA_MS = 2 * 60_000;
const AL_VOLVER_MS = 60_000;
/** Solo se notifica lo reciente: al abrir la página tras horas fuera no suena lo viejo. */
const NOTIFICAR_HASTA_MS = 2 * 3600_000;
const MAX_NOTIFICADOS = 200;

// C12: por id del usuario autenticado (`avisos:desde:u<id>`); otra cuenta en el mismo navegador empieza de cero.
const claves = (sufijo: string) => ({ desde: `avisos:desde:${sufijo}`, notificados: `avisos:notificados:${sufijo}`, noDisponible: `avisos:no:${sufijo}` });
const URL_PANEL = "/dashboard/asistente";

// Almacenamiento: solo marca de tiempo e ids (sin títulos ni folios). Puede no existir (modo privado).
function leer(almacen: "local" | "session", clave: string): string | null {
  try {
    return (almacen === "local" ? window.localStorage : window.sessionStorage).getItem(clave);
  } catch {
    return null;
  }
}
function escribir(almacen: "local" | "session", clave: string, valor: string | null) {
  try {
    const s = almacen === "local" ? window.localStorage : window.sessionStorage;
    if (valor === null) s.removeItem(clave);
    else s.setItem(clave, valor);
  } catch {
    /* sin almacenamiento: se consulta igual */
  }
}

function leerNotificados(clave: string): string[] {
  try {
    const v = JSON.parse(leer("local", clave) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-MAX_NOTIFICADOS) : [];
  } catch {
    return [];
  }
}

const ETIQUETA: Record<AvisoNuevo["tipo"], string> = { alerta: "Alerta urgente", escalamiento: "Escalamiento", tarea: "Tarea urgente" };

/**
 * Lo que se ve en la notificación del sistema (también en la pantalla
 * bloqueada): solo el tipo de aviso, sin paciente ni folio (C7). El título de
 * la tarea ("Llamar a María López por sangrado") y el caso se ven dentro de la
 * app; el folio es interno y no se muestra en ningún lado.
 */
export function textoNotificacion(urgentes: Pick<AvisoNuevo, "tipo">[]): { titulo: string; cuerpo: string } {
  const [primero] = urgentes;
  if (urgentes.length === 1) return { titulo: ETIQUETA[primero.tipo], cuerpo: "Ábrelo en el asistente para ver el detalle." };
  const porTipo = new Map<AvisoNuevo["tipo"], number>();
  for (const a of urgentes) porTipo.set(a.tipo, (porTipo.get(a.tipo) ?? 0) + 1);
  const cuerpo = [...porTipo]
    .map(([tipo, n]) => `${n} × ${ETIQUETA[tipo]}`)
    .join(", ")
    .slice(0, 120);
  return { titulo: `${urgentes.length} avisos urgentes`, cuerpo };
}

async function notificar(urgentes: AvisoNuevo[]) {
  const [primero] = urgentes;
  const { titulo, cuerpo } = textoNotificacion(urgentes);
  sonar();
  vibrar();
  await mostrarNotificacion({ titulo, cuerpo, url: URL_PANEL, tag: urgentes.length === 1 ? `aviso-${primero.id}` : "avisos-urgentes" });
}

export function SondeoAvisos({ activo, usuarioId }: { activo: boolean; usuarioId: number | null }) {
  useEffect(() => {
    const sufijo = sufijoUsuario(usuarioId);
    if (!activo || !sufijo) {
      // Sin sesión (o sin id): se borra todo lo guardado del asistente y de los avisos; otra persona puede entrar en esta pestaña.
      limpiarDatosLocales();
      useAvisos.getState().noDisponible();
      return;
    }
    // Solo quedan los datos de quien está dentro (y se van las claves viejas sin id).
    limpiarDatosLocales(sufijo);
    const { desde: CLAVE_DESDE, notificados: CLAVE_NOTIFICADOS, noDisponible: CLAVE_NO_DISPONIBLE } = claves(sufijo);
    if (leer("session", CLAVE_NO_DISPONIBLE)) return;

    prepararAudio();
    if (avisosSoportados() && Notification.permission === "granted") void registrarServiceWorker();

    let vivo = true;
    let enCurso = false;
    let ultima = 0;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function consultar() {
      if (enCurso || !vivo) return;
      enCurso = true;
      ultima = Date.now();
      try {
        const desde = leer("local", CLAVE_DESDE);
        const res = await fetch(`/api/agente/avisos${desde ? `?desde=${encodeURIComponent(desde)}` : ""}`, { cache: "no-store" });
        if (!vivo) return;
        if (res.status === 204) {
          escribir("session", CLAVE_NO_DISPONIBLE, "1");
          useAvisos.getState().noDisponible();
          if (timer) clearInterval(timer);
          timer = null;
          return;
        }
        if (!res.ok) return; // Falla pasajera: se reintenta en la siguiente vuelta.
        const datos = (await res.json()) as Avisos;
        if (!vivo || typeof datos?.ahora !== "string") return;
        useAvisos.getState().actualizar({ pendientes: datos.pendientes, enJornada: datos.enJornada, nuevos: datos.nuevos ?? [] });
        escribir("local", CLAVE_DESDE, datos.ahora);

        // Primera vez en este navegador: solo cuenta (no suena por lo que ya había).
        if (!desde) return;
        const notificados = leerNotificados(CLAVE_NOTIFICADOS);
        const ya = new Set(notificados);
        const limite = Date.parse(datos.ahora) - NOTIFICAR_HASTA_MS;
        const urgentes = (datos.nuevos ?? []).filter((a) => a.urgente && !ya.has(a.id) && Date.parse(a.en) >= limite);
        if (!urgentes.length) return;
        escribir("local", CLAVE_NOTIFICADOS, JSON.stringify([...notificados, ...urgentes.map((a) => a.id)].slice(-MAX_NOTIFICADOS)));
        await notificar(urgentes);
      } catch {
        /* sin red: se reintenta en la siguiente vuelta */
      } finally {
        enCurso = false;
      }
    }

    function alCambiarVisibilidad() {
      if (document.visibilityState === "visible" && Date.now() - ultima > AL_VOLVER_MS) void consultar();
    }

    void consultar();
    timer = setInterval(() => void consultar(), CADA_MS);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      vivo = false;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    };
  }, [activo, usuarioId]);

  return null;
}
