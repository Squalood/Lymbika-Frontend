import type { Metadata } from "next";
import { CuentaNoCargo } from "@/components/features/cuenta/pantallas-entrada";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, ShieldAlert } from "lucide-react";
import { doctorAsignado, esSoloDoctor, verificarAcceso } from "@/app/data/services/case-admin-service";

export const metadata: Metadata = {
  title: "Operación | Lymbika",
  robots: { index: false, follow: false },
};

/**
 * Admin de coordinación. El proxy ya exige sesión; aquí se confirma con
 * Strapi que el rol del usuario tenga permiso sobre `case`.
 */
export default async function OperacionLayout({ children }: { children: React.ReactNode }) {
  const [acceso, doctor, soloDoctor] = await Promise.all([verificarAcceso(), doctorAsignado(), esSoloDoctor()]);

  if (acceso === "sin-sesion") redirect("/signin?callbackUrl=/dashboard/operations");
  // Strapi falló: «No pudimos cargar tu cuenta», no «no tienes acceso».
  if (acceso === "error") return <CuentaNoCargo />;

  if (acceso === "sin-permiso") {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold">No tienes acceso a Operación</h1>
        <p className="text-muted-foreground">
          Esta sección es solo para el equipo de Lymbika. Si deberías tener acceso, pide que
          le den a tu usuario un rol con permiso para ver casos.
        </p>
        <Link href="/" className="text-primary underline underline-offset-4">
          Volver al inicio
        </Link>
      </main>
    );
  }

  // Doctor de la red: solo el expediente de sus pacientes, sin la navegación del equipo.
  if (soloDoctor) {
    return (
      <div className="min-h-screen bg-muted/30">
        <div className="border-b bg-background">
          <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 text-sm">
            <Link href="/dashboard/asistente/consulta" className="font-semibold">Consultorio</Link>
            <Link href="/dashboard/asistente/pacientes" className="text-primary underline-offset-4 hover:underline">Mis pacientes</Link>
          </nav>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/dashboard/operations" className="font-semibold">
            Operación{" "}
            <span className="font-normal text-muted-foreground">
              · {doctor ? `Casos de ${doctor.doctorName.trim()}` : "Casos"}
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/dashboard/asistente"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10"
            >
              <Bot className="h-4 w-4" aria-hidden />
              Mi trabajo
            </Link>
            <Link
              href="/dashboard/operations/new"
              className="whitespace-nowrap rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              + Nuevo caso
            </Link>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
