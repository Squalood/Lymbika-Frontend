import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { cargarAprendizajes, cargarConfiguracion, cargarContexto, cargarSemana } from "@/app/data/services/configuracion-service";
import Configuracion from "./components/configuracion";

export const metadata: Metadata = {
  title: "Configuración del equipo | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/configuracion" },
};

// Datos del equipo que cambian con cada guardado: nunca de caché.
export const dynamic = "force-dynamic";

/**
 * Configuración de la operación para dirección (Dr. Parra y Dra. Calleros):
 * contexto de empresa, semana (reparto y propuestas del planeador), equipo, agenda de médicos, triage de WhatsApp, rutinas y aprendizajes del
 * asistente, sin entrar al admin
 * de Strapi. Quién entra lo decide Strapi (403 a cualquier otro nivel); la
 * página solo traduce la respuesta.
 */
export default async function ConfiguracionPage() {
  const [r, aprendizajes, contexto, semana] = await Promise.all([cargarConfiguracion(), cargarAprendizajes(), cargarContexto(), cargarSemana()]);

  if (r.estado === "sin-sesion") redirect("/signin?callbackUrl=/dashboard/configuracion");

  if (r.estado === "sin-permiso") {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground" aria-hidden />
        <h1 className="text-2xl font-bold">Configuración del equipo</h1>
        <p className="text-muted-foreground">Solo dirección (Dr. Parra y Dra. Calleros) puede ver esta página.</p>
        <Link href="/dashboard" className="text-primary underline underline-offset-4">
          Volver al panel
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-muted/30">
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-4 sm:py-8">
        <header className="space-y-1">
          <Link href="/dashboard" className="text-sm text-primary underline-offset-4 hover:underline">
            ← Panel
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Configuración del equipo</h1>
          <p className="text-sm text-muted-foreground">Cada cambio queda en la bitácora con quién lo hizo.</p>
        </header>
        {r.estado === "error" ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            No pude cargar la configuración en este momento. Recarga la página en un minuto; si sigue, revisa que el backend esté arriba.
          </p>
        ) : (
          <Configuracion datos={r.data} aprendizajes={aprendizajes} contexto={contexto} semana={semana} />
        )}
      </div>
    </main>
  );
}
