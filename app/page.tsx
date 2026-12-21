import HomeV3 from "@/components/features/home-v3/home-v3";
import HomeClasica from "@/components/home-clasica";
import { getHomePage } from "@/lib/strapi/pages";

export async function generateMetadata() {
  const homePage = await getHomePage();
  const canonical = { alternates: { canonical: "/" } };
  if (!homePage?.seoTitle) return canonical;
  return {
    title: homePage.seoTitle,
    description: homePage.seoDescription,
    ...canonical,
  };
}

/**
 * Home v3 por omisión. `HOME_V3=0` en el entorno vuelve a la home anterior (misma consulta a
 * Strapi, mismos bloques) sin revertir código.
 */
export default async function Home() {
  const homePage = await getHomePage();
  if (process.env.HOME_V3 === "0") return <HomeClasica homePage={homePage} />;
  return <HomeV3 homePage={homePage} />;
}
