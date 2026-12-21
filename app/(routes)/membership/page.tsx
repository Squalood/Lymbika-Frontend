import Link from "next/link";
import { getMembershipPage, getMemberships } from "@/lib/strapi/pages";
import PlansMemberPage from "@/components/features/membership/plans";
import { clean } from "@/lib/utils";
import Faq from "@/components/faq";

export async function generateMetadata() {
  const membershipPage = await getMembershipPage();
  const title = clean(membershipPage?.seoTitle);
  const canonical = { alternates: { canonical: "/membership" } };
  if (!title) return canonical;
  return {
    title,
    description: clean(membershipPage?.seoDescription),
    ...canonical,
  };
}

export default async function Page() {
  const [membershipPage, plans] = await Promise.all([
    getMembershipPage(),
    getMemberships(),
  ]);

  // Si Strapi falla, la página sigue mostrando las cards con los textos por
  // defecto en lugar de romperse.
  const { title, description, badge, texts, faq_group } = membershipPage ?? {};

  // Los planes elegidos a mano en el admin mandan, en el orden en que estén ahí.
  // Sin relación configurada se usan todos los publicados, por campo `order`.
  const selected = membershipPage?.memberships ?? [];
  const elegidos = selected.length > 0 ? selected : plans;
  // La de farmacia sale siempre: es a donde manda la tienda, aunque no la hayan elegido en el admin.
  const deFarmacia = plans.filter((p) => p.soloFarmacia && !elegidos.some((e) => e.documentId === p.documentId));
  const plansToRender = [...deFarmacia, ...elegidos];

  return (
    <div>
      {/* Esta membresía es para pacientes; médicos y hospitales tienen su propia landing. */}
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <Link
          href="/for-doctors"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm hover:bg-primary/10"
        >
          <span>
            <b>¿Eres médico u hospital?</b> Tus planes y beneficios están en otra página.
          </span>
          <span className="font-semibold text-primary">Ver planes para médicos y hospitales →</span>
        </Link>
      </div>
      <PlansMemberPage
        plans={plansToRender}
        title={clean(title)}
        description={clean(description)}
        badge={
          badge
            ? {
                boldText: clean(badge.boldText) ?? "",
                text: clean(badge.text) ?? "",
                tag: clean(badge.tag),
              }
            : undefined
        }
        togglePersonalLabel={clean(texts?.toggle_personal)}
        toggleFamilyLabel={clean(texts?.toggle_family)}
        featuredLabel={clean(texts?.featured_label)}
        pricePeriod={clean(texts?.price_period)}
      />
      {faq_group && <Faq faqGroup={faq_group} />}
    </div>
  );
}
