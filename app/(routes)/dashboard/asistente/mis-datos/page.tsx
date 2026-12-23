import type { Metadata } from "next";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { getDoctorBySlug } from "@/lib/strapi/doctors";
import { datosDelMedico } from "../medico/datos-medico";
import MisDatos from "../medico/mis-datos";

export const metadata: Metadata = { title: "Mis datos | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Mis datos (Lymbika OS, 23-dic-2026): la configuración profesional del médico en un solo lugar y en
 * español. Datos de receta (se guardan en su usuario y valen en todas sus consultas), su cuenta
 * (nombre y contraseña) y cómo lo ven los pacientes (solo lectura: lo publica su coordinador).
 */
export default async function MisDatosPage() {
  const [m, yo] = await Promise.all([datosDelMedico(), getUserMeLoader()]);
  const ficha = m.slug ? await getDoctorBySlug(m.slug) : null;
  return (
    <MisDatos
      membrete={m.datos?.membrete ?? {}}
      errorMembrete={m.errorDatos}
      cuenta={yo.data ? { nombre: yo.data.firstName ?? "", apellido: yo.data.lastName ?? "", correo: yo.data.email ?? "", conGoogle: yo.data.provider === "google" } : null}
      perfil={
        m.slug
          ? {
              slug: m.slug,
              foto: m.foto,
              nombre: ficha?.doctorName ?? m.nombre,
              especialidad: ficha?.credentials ?? null,
              ubicacion: ficha?.location ?? null,
              precio: typeof ficha?.priceCon === "number" ? ficha.priceCon : ficha?.priceCon ? Number(ficha.priceCon) : null,
            }
          : null
      }
    />
  );
}
