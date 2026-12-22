import { getProcedimientosCaso } from "@/lib/strapi/opciones-caso";
import { CaseIntakeWizard } from "./components/case-intake-wizard";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function getMedicalServiceName(slug: string) {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/medical-services?filters[slug][$eq]=${encodeURIComponent(
        slug
      )}&fields[0]=name&fields[1]=slug`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const servicio = json?.data?.[0];
    return servicio ? { name: String(servicio.name).trim(), slug: servicio.slug } : null;
  } catch {
    return null;
  }
}

export default async function CaseStartPage({ searchParams }: Props) {
  const params = await searchParams;

  const slug = typeof params.servicio === "string" ? params.servicio : null;
  const procedimientos = await getProcedimientosCaso();
  let inicial = procedimientos.find((p) => p.slug === slug) ?? null;
  if (slug && !inicial) {
    // Servicio sin tarifas: se conserva en el caso, y el hospital lo propone el coordinador.
    const servicio = await getMedicalServiceName(slug);
    if (servicio) inicial = { slug: servicio.slug, nombre: servicio.name, especialidad: null, popular: false, opciones: [] };
  }

  // Hospital desde el que llegó (menú «Hospitales» o «Coordinar aquí»); texto libre acotado.
  const hospital = typeof params.hospital === "string" ? params.hospital.trim().slice(0, 80) || null : null;

  const utm: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(params)) {
    if (clave.startsWith("utm_") && typeof valor === "string") utm[clave] = valor;
  }

  return (
    <main className="min-h-screen bg-slate-100">
      <CaseIntakeWizard procedimientos={procedimientos} inicial={inicial} utm={utm} hospital={hospital} />
    </main>
  );
}
