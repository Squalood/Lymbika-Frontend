import type { Metadata } from "next";
import FormularioAlta from "./components/formulario-alta";

/**
 * Alta de médicos (25-dic-2026, Dr. Parra: «que el doctor llene sus datos, suba sus documentos y
 * que nos lleguen por correo»). Liga que el equipo manda a cada médico: no se indexa ni sale en el
 * menú. Lo envía directo del navegador a Strapi (`POST /api/alta-medico`): los archivos pasan de
 * los 6 MB que acepta Amplify. Strapi deja la ficha como borrador y manda el correo.
 */
export const metadata: Metadata = {
  title: "Alta de médicos | Lymbika",
  description: "Comparte tus datos y documentos para publicar tu perfil en la red Lymbika.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <FormularioAlta />;
}
