import { SITE_URL } from "@/lib/seo";
import type { SiteConfig } from "@/lib/site-config";

/** JSON-LD de la organización para la home (antes no tenía). `<` escapado para no cerrar el script. */
export default function DatosEstructurados({ config, descripcion }: { config: SiteConfig; descripcion?: string }) {
  const datos = {
    "@context": "https://schema.org",
    "@type": "MedicalOrganization",
    name: "Lymbika Health",
    url: SITE_URL,
    logo: `${SITE_URL}/logo-lymbika.jpg`,
    description: descripcion,
    telephone: `+${config.whatsappNumber}`,
    address: { "@type": "PostalAddress", streetAddress: config.address, addressLocality: "Ciudad Juárez", addressRegion: "Chihuahua", addressCountry: "MX" },
    areaServed: ["Ciudad Juárez", "Delicias", "Chihuahua"],
    sameAs: [config.instagramUrl, config.facebookUrl, config.tiktokUrl].filter(Boolean),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(datos).replace(/</g, "\\u003c") }}
    />
  );
}
