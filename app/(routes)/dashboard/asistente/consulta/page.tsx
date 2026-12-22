import type { Metadata } from "next";
import Link from "next/link";
import { hoyEnJuarez } from "@/lib/case/operations";
import { getDoctorBySlug } from "@/lib/strapi/doctors";
import { urlImagen } from "@/lib/media";
import { FARMACIAS } from "@/lib/unidades/farmacias";
import { datosConsultorio, listarConsultas, miPractica, resumenPractica, verConsulta } from "./acciones";
import Consultorio from "./components/consultorio";
import ModoPractica from "./components/modo-practica";
import ConsultaPorCita from "./components/consulta-por-cita";
import { perfilDe } from "./especialidades";

export const metadata: Metadata = {
  title: "Consultorio | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente/consulta" },
};

export const dynamic = "force-dynamic";

/**
 * Consultorio del doctor: nota, receta conectada a la farmacia (POS),
 * documentos imprimibles con el logo de Lymbika, calculadoras y seguimiento.
 * Lo ve el doctor (sus consultas) y dirección médica; Strapi decide.
 */
export default async function ConsultaPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const [datos, lista, inicial, practica, resumen] = await Promise.all([
    datosConsultorio(),
    listarConsultas(),
    typeof id === "string" && /^[a-z0-9]{20,32}$/.test(id) ? verConsulta(id) : Promise.resolve(null),
    miPractica(),
    resumenPractica(),
  ]);

  if (!datos.ok) {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-2xl border bg-background p-6 text-center">
        <p className="text-lg font-semibold">El consultorio es para médicos</p>
        <p className="text-sm text-muted-foreground">{datos.error} Si eres médico de la red, pide que liguen tu usuario a tu ficha de doctor.</p>
        <Link href="/dashboard/asistente" className="text-sm text-primary underline underline-offset-4">Volver a Mi trabajo</Link>
      </div>
    );
  }

  // Modo práctica: solo para quien está ligado a un doctor (dirección médica sin ficha no abre práctica).
  const p = practica.ok ? practica.data : null;
  const slug = p?.doctor?.slug ?? null;
  const ficha = slug ? await getDoctorBySlug(slug) : null;
  const img = ficha?.image?.[0]?.url;
  const m = datos.data.membrete;
  // Solo los doctores de la agenda de una página (Juárez, R+C) salen «Atendiendo ahora» al público;
  // para los especialistas la práctica es el registro de su tiempo (Dr. Parra, 21-dic-2026).
  const enPagina = !!slug && Object.values(FARMACIAS).some((f) => f.agenda?.some((a) => a.slug === slug));

  // Dos perfiles (Dr. Parra, 21-dic-2026): el médico de la agenda de una página atiende al momento
  // («Activemos práctica»); el especialista o cirujano de la torre atiende por cita, y su carátula
  // es su agenda de valoraciones y su camino a la cirugía.
  const porCita = !enPagina && !!perfilDe(m.especialidad) && !!p?.porCita;
  const fotoDoc = img ? urlImagen(img, { width: 256 }) : null;
  const lugarDoc = datos.data.farmacias.find((f) => f.documentId === datos.data.farmaciaPorOmision)?.nombre ?? (m.especialidad || "Tu consultorio");
  const nombreDoc = m.nombre || p?.doctor?.nombre?.trim() || "Tu práctica";

  return (
    <div className="space-y-4">
      {practica.ok && porCita && p?.porCita && (
        <ConsultaPorCita nombre={nombreDoc} foto={fotoDoc} lugar={[m.especialidad, m.direccion].filter(Boolean).join(" · ") || lugarDoc} slug={slug} abiertaInicial={p.abierta} porCita={p.porCita} />
      )}
      {practica.ok && !porCita && (
        <ModoPractica
          inicial={p}
          nombre={m.nombre || p?.doctor?.nombre?.trim() || "Tu práctica"}
          foto={img ? urlImagen(img, { width: 256 }) : null}
          enPagina={enPagina}
          lugar={datos.data.farmacias.find((f) => f.documentId === datos.data.farmaciaPorOmision)?.nombre ?? (m.especialidad || "Tu consultorio")}
        />
      )}
      <Consultorio foto={fotoDoc} datos={datos.data} lista={lista.ok ? lista.data : []} inicial={inicial?.ok ? inicial.data : null} hoy={hoyEnJuarez()} resumen={resumen.ok ? resumen.data : null} paginaPublica={slug ? `/doctor/${slug}` : null} />
    </div>
  );
}
