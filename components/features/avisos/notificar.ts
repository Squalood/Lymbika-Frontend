/**
 * Notificación del navegador, sonido y vibración para lo urgente (alertas y
 * escalamientos: síntomas, quejas, cirugía en riesgo). Reemplaza al WhatsApp
 * interno: si la página queda abierta, en el teléfono o la computadora, avisa.
 *
 * - En Android Chrome `new Notification()` lanza: solo funciona
 *   `registration.showNotification()` de un service worker. Por eso se registra
 *   /sw-avisos.js (no cachea nada; solo atiende el clic en la notificación).
 * - El audio del navegador queda bloqueado hasta un gesto del usuario: el
 *   AudioContext se crea o reanuda en el primer pointerdown/keydown.
 * - Nada de esto lanza: si el navegador no lo soporta, el contador del menú
 *   sigue funcionando.
 */

const SW = "/sw-avisos.js";
const ICONO = "/apple-touch-icon.png";

export const avisosSoportados = () => typeof window !== "undefined" && "Notification" in window;

export async function registrarServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
    return await navigator.serviceWorker.register(SW);
  } catch {
    return null;
  }
}

type Notificacion = { titulo: string; cuerpo: string; url: string; tag: string; urgente?: boolean };

export async function mostrarNotificacion({ titulo, cuerpo, url, tag, urgente = true }: Notificacion): Promise<boolean> {
  try {
    if (!avisosSoportados() || Notification.permission !== "granted") return false;
    const opciones: NotificationOptions & { requireInteraction?: boolean } = {
      body: cuerpo,
      tag,
      icon: ICONO,
      data: { url },
      // Lo urgente se queda en pantalla hasta que alguien lo toque.
      requireInteraction: urgente,
    };
    const reg = (await navigator.serviceWorker?.getRegistration(SW).catch(() => undefined)) ?? (await registrarServiceWorker());
    if (reg) {
      await reg.showNotification(titulo, opciones);
      return true;
    }
    // Respaldo (escritorio sin service worker).
    const n = new Notification(titulo, opciones);
    n.onclick = () => {
      try {
        window.focus();
        if (url && window.location.pathname !== url) window.location.assign(url);
        n.close();
      } catch {
        /* nada */
      }
    };
    return true;
  } catch {
    return false;
  }
}

// ── Sonido ──────────────────────────────────────────────────────────────────

let audio: AudioContext | null = null;
let escuchando = false;

function contexto(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audio ??= new Ctor();
    return audio;
  } catch {
    return null;
  }
}

/** Crea o reanuda el audio. Llamarlo dentro de un gesto (clic) para que el navegador lo permita. */
export function desbloquearAudio() {
  try {
    const c = contexto();
    if (c && c.state === "suspended") void c.resume().catch(() => undefined);
  } catch {
    /* nada */
  }
}

/** Desbloquea el audio en el primer gesto de la página (una sola vez). */
export function prepararAudio() {
  if (escuchando || typeof window === "undefined") return;
  escuchando = true;
  const alGesto = () => {
    desbloquearAudio();
    window.removeEventListener("pointerdown", alGesto);
    window.removeEventListener("keydown", alGesto);
  };
  window.addEventListener("pointerdown", alGesto, { passive: true });
  window.addEventListener("keydown", alGesto);
}

/** Dos pitidos cortos. Si el audio sigue bloqueado, no suena (la notificación sí sale). */
export function sonar() {
  try {
    const c = contexto();
    if (!c) return;
    if (c.state === "suspended") void c.resume().catch(() => undefined);
    const inicio = c.currentTime + 0.02;
    for (const [desfase, frecuencia] of [
      [0, 880],
      [0.25, 1175],
    ] as const) {
      const osc = c.createOscillator();
      const vol = c.createGain();
      osc.type = "sine";
      osc.frequency.value = frecuencia;
      vol.gain.setValueAtTime(0.0001, inicio + desfase);
      vol.gain.exponentialRampToValueAtTime(0.25, inicio + desfase + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, inicio + desfase + 0.18);
      osc.connect(vol).connect(c.destination);
      osc.start(inicio + desfase);
      osc.stop(inicio + desfase + 0.2);
    }
  } catch {
    /* nada */
  }
}

export function vibrar() {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* nada */
  }
}
