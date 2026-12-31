"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2, MessageCircle, RotateCw } from "lucide-react";
import { logoutAction } from "@/app/data/actions/auth-actions";
import { limpiarAlSalir } from "@/lib/datos-locales";
import MarcaLymbika, { COLOR } from "@/components/features/marca/marca";
import { TransicionDeFormulario } from "@/components/features/marca/pantalla-transicion";

/**
 * Pantallas de entrada que no son el panel de paciente (26-dic-2026, «activo a un doctor y al
 * entrar ve el panel de paciente»). Las usan `/dashboard` y `/dashboard/solicitud-medico`.
 * Solo muestran: no dan rol, ficha ni acceso a casos.
 */

export function Marco({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-10" style={{ background: COLOR.fondo }}>
      <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-[0_18px_50px_rgba(16,36,67,0.10)] ring-1 ring-slate-200/70 sm:p-8">
        <MarcaLymbika />
        <div className="mt-6 space-y-4">{children}</div>
      </section>
    </main>
  );
}

export function Salir() {
  return (
    <form action={logoutAction} onSubmit={() => limpiarAlSalir()}>
      <TransicionDeFormulario texto="Cerrando sesión…" />
      <button type="submit" className="text-sm font-semibold text-slate-500 underline underline-offset-4 hover:text-slate-700">
        Cerrar sesión
      </button>
    </form>
  );
}

/** Strapi falló o no respondió: nunca se muestra el panel de paciente en su lugar. */
export function CuentaNoCargo() {
  const router = useRouter();
  const [cargando, startTransition] = useTransition();
  return (
    <Marco>
      <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: COLOR.profundo }}>
        No pudimos cargar tu cuenta
      </h1>
      <p className="text-[15px] leading-relaxed text-slate-600">
        Nuestro servidor no respondió. Tu cuenta y tus datos están bien; vuelve a intentarlo en unos segundos.
      </p>
      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button
          type="button"
          onClick={() => startTransition(() => router.refresh())}
          disabled={cargando}
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-bold text-white disabled:opacity-70"
          style={{ background: COLOR.azul }}>
          {cargando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RotateCw className="h-4 w-4" aria-hidden />}
          Reintentar
        </button>
        <Salir />
      </div>
    </Marco>
  );
}

/**
 * El médico se registró desde la liga para médicos (o ya está ligado a su ficha pero le falta
 * algo que resuelve el equipo). El WhatsApp es el de Lymbika (site-config), sin datos suyos.
 */
export function MedicoEnRevision({ whatsapp, casiLista = false, faltaFoto = false, children }: { whatsapp: string | null; casiLista?: boolean; /** El correo con la foto de su cédula no salió. */ faltaFoto?: boolean; children?: React.ReactNode }) {
  const mensaje = faltaFoto ? "Hola, soy médico. Me registré en lymbika.com y te mando la foto de mi cédula." : "Hola, soy médico. Me registré en lymbika.com y mi cuenta de médico está en revisión.";
  return (
    <Marco>
      <p className="text-xs font-bold uppercase tracking-widest" style={{ color: COLOR.turquesa }}>
        Cuenta de médico
      </p>
      <h1 className="text-2xl font-extrabold leading-tight tracking-tight" style={{ color: COLOR.profundo }}>
        Tu cuenta de médico está en revisión
      </h1>
      <p className="text-[15px] leading-relaxed text-slate-600">
        {casiLista
          ? "Ya está ligada a tu perfil. El equipo de Lymbika está terminando de activarla; en cuanto quede lista, entrarás directo a tu espacio de trabajo."
          : faltaFoto
            ? "Tus datos quedaron guardados, pero la foto de tu cédula no llegó. Mándala por WhatsApp para poder activarte."
            : "Estamos verificando tu cédula. En cuanto quede activa, entrarás directo a tu consultorio."}
      </p>
      <p className="text-[15px] leading-relaxed text-slate-600">Mientras tanto, tu cuenta no tiene acceso a pacientes.</p>
      <div className="flex flex-wrap items-center gap-4 pt-2">
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-bold text-white"
            style={{ background: COLOR.azul }}>
            <MessageCircle className="h-4 w-4" aria-hidden />
            {faltaFoto ? "Mandar la foto" : "Escribir por WhatsApp"}
          </a>
        )}
        <Salir />
      </div>
      {children}
    </Marco>
  );
}
