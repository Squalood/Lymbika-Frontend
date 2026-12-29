import Link from "next/link";
import { CuentaNoCargo } from "@/components/features/cuenta/pantallas-entrada";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Suspense } from "react";
import { esSoloDoctor, miEntorno, verificarAcceso } from "@/app/data/services/case-admin-service";
import { getAuthToken } from "@/app/data/services/get-token";
import SugerirMejora from "./components/sugerir-mejora";
import TamanoTexto from "./components/tamano-texto";
import MenuEquipo from "./components/menu-equipo";
import IsotipoLymbika from "./components/isotipo-lymbika";
import EntornoMedico from "./medico/entorno-medico";
import { TransicionDeFormulario } from "@/components/features/marca/pantalla-transicion";
import { vistaMedico } from "./medico/vista";
import { atenderComoMedico } from "./medico/vista-acciones";
import { listarCitas } from "./citas/acciones";
import { miPerfil } from "./paquetes/acciones";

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
async function usuarioYPracticas(): Promise<{ conPracticas: boolean; doctor: { nombre: string; slug: string | null } | null; nombre: string; nivel: string | null }> {
  const token = await getAuthToken();
  if (!token) return { conPracticas: true, doctor: null, nombre: "", nivel: null };
  // La misma lectura que decide si entra (sin pedir /users/me otra vez).
  const e = await miEntorno();
  if (e) {
    return {
      conPracticas: !e.doctor?.documentId || LIDERES.includes(e.nivelEquipo ?? ""),
      doctor: e.doctor?.documentId ? { nombre: e.doctor.doctorName?.trim() || e.username || "Doctor", slug: e.doctor.slug ?? null } : null,
      nombre: [e.firstName, e.lastName].filter(Boolean).join(" ").trim() || e.doctor?.doctorName?.trim() || e.username || "",
      nivel: e.nivelEquipo ?? null,
    };
  }
  try {
    const url = new URL("/api/users/me", process.env.NEXT_PUBLIC_BACKEND_URL);
    url.searchParams.set("populate[doctor][fields][0]", "documentId");
    url.searchParams.set("populate[doctor][fields][1]", "doctorName");
    url.searchParams.set("populate[doctor][fields][2]", "slug");
    const r = await fetch(url.href, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    if (!r.ok) return { conPracticas: true, doctor: null, nombre: "", nivel: null };
    const u = (await r.json()) as { username?: string; firstName?: string | null; lastName?: string | null; doctor?: { documentId?: string; doctorName?: string | null; slug?: string | null } | null; nivelEquipo?: string | null };
    return {
      conPracticas: !u?.doctor?.documentId || LIDERES.includes(u.nivelEquipo ?? ""),
      doctor: u?.doctor?.documentId ? { nombre: u.doctor.doctorName?.trim() || u.username || "Doctor", slug: u.doctor.slug ?? null } : null,
      nombre: [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim() || u?.doctor?.doctorName?.trim() || u?.username || "",
      nivel: u?.nivelEquipo ?? null,
    };
  } catch {
    return { conPracticas: true, doctor: null, nombre: "", nivel: null };
  }
}

/**
 * El asistente lee y propone cambios a casos, así que entra quien entra a
 * Operación: Strapi decide por los permisos sobre `case`. Al especialista el
 * backend ya le filtra los casos a los suyos (también dentro del asistente).
 */
export default function AsistenteLayout({ children }: { children: React.ReactNode }) {
  // La estructura sale de inmediato; la cuenta y los permisos llegan detrás. Ningún dato de
  // pacientes se pinta antes de que Strapi diga que la cuenta entra: las páginas viven dentro.
  return (
    <Suspense fallback={<EstructuraCargando />}>
      <AsistenteConCuenta>{children}</AsistenteConCuenta>
    </Suspense>
  );
}

/** Solo forma: sin nombre, sin conteos, sin pacientes. */
function EstructuraCargando() {
  return (
    <div className={`min-h-screen bg-[#F6F8FC] ${cuerpo.variable} ${titulo.variable} ${cuerpo.className}`} aria-busy="true">
      <div className="border-b border-slate-200/70 bg-white/90">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3 sm:px-4">
          <IsotipoLymbika className="h-6 w-6 text-[#2459E8]" />
          <span className="h-9 w-9 rounded-full bg-slate-100" />
        </div>
      </div>
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <p className="flex items-center gap-2 text-[13px] text-slate-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#2459E8] motion-reduce:animate-none" /> Abriendo Lymbika…
        </p>
        <div className="h-16 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200/70 motion-reduce:animate-none" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/50 motion-reduce:animate-none" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/50 motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/** Cuántas citas faltan por confirmar. Llega detrás: el panel no la espera para pintarse. */
async function CitasPorConfirmar() {
  const citas = await listarCitas({ vista: "por_confirmar" });
  const total = citas.ok ? citas.meta.porConfirmar : 0;
  if (!total) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white" aria-label={`${total} por confirmar`}>
      {total}
    </span>
  );
}

async function AsistenteConCuenta({ children }: { children: React.ReactNode }) {
  const [acceso, usuario, soloDoctor, vista] = await Promise.all([verificarAcceso(), usuarioYPracticas(), esSoloDoctor(), vistaMedico()]);
  const conPracticas = usuario.conPracticas;

  if (acceso === "sin-sesion") redirect("/signin?callbackUrl=/dashboard/asistente");
  // Strapi falló: «No pudimos cargar tu cuenta», no «no tienes acceso».
  if (acceso === "error") return <CuentaNoCargo />;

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

  // El médico de la red tiene su propio entorno profesional (Lymbika OS): Inicio, Pacientes,
  // Agenda y Mi práctica, sin la barra del equipo.
  if (vista.activa) {
    return (
      <div className={`${cuerpo.variable} ${titulo.variable} ${cuerpo.className} ${TITULOS}`}>
        <EntornoMedico
          nombre={usuario.doctor?.nombre ?? "Doctor"}
          slug={usuario.doctor?.slug ?? null}
          puedeVolver={vista.puedeCambiar}
          cirujano={miPerfil().then((r) => r.ok && r.data.perfil === "cirujano", () => false)}
        >
          {children}
        </EntornoMedico>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-slate-50 ${cuerpo.variable} ${titulo.variable} ${cuerpo.className} ${TITULOS}`}>
      <div className="border-b bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link href={soloDoctor ? "/dashboard/asistente/consulta" : "/dashboard/asistente"} className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
              <IsotipoLymbika className="h-5 w-5 shrink-0 text-primary" />
              {soloDoctor ? "Consultorio" : "Mi trabajo"} <span className="hidden font-normal text-muted-foreground sm:inline">Lymbika</span>
            </Link>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {/* Al doctor el título ya lo lleva a su Consultorio; aquí van sus pacientes. */}
            {vista.puedeCambiar ? (
              // Dirección que también atiende: su consultorio es el del médico (encabezado, menú y solo sus pacientes).
              <form action={atenderComoMedico}>
                <input type="hidden" name="destino" value="consulta" />
                <TransicionDeFormulario texto="Abriendo tu consultorio…" />
                <button type="submit" className="whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline">Consultorio</button>
              </form>
            ) : (
              <Link
                href={soloDoctor ? "/dashboard/asistente/pacientes" : "/dashboard/asistente/consulta"}
                className="whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline"
              >
                {soloDoctor ? "Mis pacientes" : "Consultorio"}
              </Link>
            )}
            <Link href="/dashboard/asistente/citas" className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-primary underline-offset-4 hover:underline">
              Citas
              <Suspense fallback={null}>
                <CitasPorConfirmar />
              </Suspense>
            </Link>
            {vista.puedeCambiar && (
              <form action={atenderComoMedico}>
                <TransicionDeFormulario texto="Cambiando de espacio…" />
                <button type="submit" className="whitespace-nowrap rounded-full bg-[#102443] px-3 py-1.5 text-xs font-bold text-white hover:brightness-110">
                  Atender como médico
                </button>
              </form>
            )}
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
            <MenuEquipo nombre={usuario.nombre || "Mi cuenta"} puedeConfigurar={usuario.nivel === "direccion" || usuario.nivel === "direccion_medica"} />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-2 py-3 sm:px-4 sm:py-6">{children}</div>
    </div>
  );
}
