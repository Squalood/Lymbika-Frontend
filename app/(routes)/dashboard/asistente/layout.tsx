import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { esSoloDoctor, verificarAcceso } from "@/app/data/services/case-admin-service";
import { getAuthToken } from "@/app/data/services/get-token";
import SugerirMejora from "./components/sugerir-mejora";
import TamanoTexto from "./components/tamano-texto";
import IsotipoLymbika from "./components/isotipo-lymbika";

/**
 * Tipografía propia del asistente (dic-2026, Dr. Parra: «la tipografía está muy
 * genérica»): Figtree para leer (redonda y cálida, se lee bien en chico) y
 * Bricolage Grotesque en los títulos (con carácter). Solo aquí: el sitio
 * público sigue con Urbanist.
 */
const cuerpo = Figtree({ subsets: ["latin"], display: "swap", variable: "--font-cuerpo" });
const titulo = Bricolage_Grotesque({ subsets: ["latin"], display: "swap", variable: "--font-titulo" });
const TITULOS = "[&_h1]:font-[family-name:var(--font-titulo)] [&_h2]:font-[family-name:var(--font-titulo)] [&_h3]:font-[family-name:var(--font-titulo)] [&_h1]:tracking-tight [&_h2]:tracking-tight [&_h3]:tracking-tight";

const LIDERES = ["direccion", "direccion_medica", "control"];

/**
 * ¿El panel de Prácticas es para este usuario? El doctor de la red (usuario ligado
 * a un `doctor` sin nivel de dirección o control) no: su registro está en su
 * consultorio y Strapi le niega `/practicas/equipo`. Si no se puede saber, se
 * muestra el enlace, como antes.
 */
async function veePracticas(): Promise<boolean> {
  const token = await getAuthToken();
  if (!token) return true;
  try {
    const url = new URL("/api/users/me", process.env.NEXT_PUBLIC_BACKEND_URL);
    url.searchParams.set("populate[doctor][fields][0]", "documentId");
    const r = await fetch(url.href, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!r.ok) return true;
    const u = (await r.json()) as { doctor?: { documentId?: string } | null; nivelEquipo?: string | null };
    return !u?.doctor?.documentId || LIDERES.includes(u.nivelEquipo ?? "");
  } catch {
    return true;
  }
}

/**
 * El asistente lee y propone cambios a casos, así que entra quien entra a
 * Operación: Strapi decide por los permisos sobre `case`. Al especialista el
 * backend ya le filtra los casos a los suyos (también dentro del asistente).
 */
export default async function AsistenteLayout({ children }: { children: React.ReactNode }) {
  const [acceso, conPracticas, soloDoctor] = await Promise.all([verificarAcceso(), veePracticas(), esSoloDoctor()]);

  if (acceso === "sin-sesion") redirect("/signin?callbackUrl=/dashboard/asistente");

  if (acceso === "sin-permiso") {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold">No tienes acceso al asistente</h1>
        <p className="text-muted-foreground">
          El asistente es solo para el equipo de Lymbika. Si deberías tener acceso, pide que
          le den a tu usuario un rol con permiso para ver casos.
        </p>
        <Link href="/dashboard" className="text-primary underline underline-offset-4">
          Volver al panel
        </Link>
      </main>
    );
  }

  return (
    <div className={`min-h-screen bg-slate-50 ${cuerpo.variable} ${titulo.variable} ${cuerpo.className} ${TITULOS}`}>
      <div className="border-b bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link href="/dashboard" className="shrink-0 text-sm text-primary underline-offset-4 hover:underline" aria-label="Volver al panel">
              ← Panel
            </Link>
            <Link href={soloDoctor ? "/dashboard/asistente/consulta" : "/dashboard/asistente"} className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
              <IsotipoLymbika className="h-5 w-5 shrink-0 text-primary" />
              {soloDoctor ? "Consultorio" : "Mi trabajo"} <span className="hidden font-normal text-muted-foreground sm:inline">Lymbika</span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {/* Al doctor el título ya lo lleva a su Consultorio; aquí van sus pacientes. */}
            <Link
              href={soloDoctor ? "/dashboard/asistente/pacientes" : "/dashboard/asistente/consulta"}
              className="whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline"
            >
              {soloDoctor ? "Mis pacientes" : "Consultorio"}
            </Link>
            {conPracticas && !soloDoctor && (
              <Link
                href="/dashboard/asistente/practicas"
                className="hidden whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline sm:inline"
              >
                Prácticas
              </Link>
            )}
            {!soloDoctor && (
              <>
                <Link
                  href="/dashboard/asistente/paginas"
                  className="hidden whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline sm:inline"
                >
                  Páginas
                </Link>
                <Link
                  href="/dashboard/operations"
                  className="whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline"
                >
                  <span className="hidden sm:inline">Ir a </span>Operación
                </Link>
                <SugerirMejora />
              </>
            )}
            <TamanoTexto />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-2 py-3 sm:px-4 sm:py-6">{children}</div>
    </div>
  );
}
