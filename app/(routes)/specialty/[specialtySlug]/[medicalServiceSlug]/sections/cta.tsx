import Link from "next/link";
import { MoveRight } from "lucide-react";
import { MedicalServiceType } from "@/types/medical-service";
import { FONDO_RED } from "@/components/features/home-v3/contenido";

/** Cierre de la landing: degradado de la marca y botón lima hacia la compra (`/case/start`). Textos de Strapi. */
export default function Cta({ service }: { service: MedicalServiceType }) {
  const t = service.landingTexts;

  return (
    <section id="contacto" className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <div className="flex flex-col items-center space-y-5 rounded-3xl px-6 py-12 text-center text-white sm:px-10" style={FONDO_RED}>
        <span className="block h-1 w-14 rounded-full bg-[#c8f031]" aria-hidden />
        <h2 className="text-2xl font-extrabold md:text-4xl">{t?.cta_title ?? "¿Listo para dar el siguiente paso?"}</h2>
        <p className="max-w-xl text-sm text-blue-100 md:text-base">
          {t?.cta_subtitle ?? "Agenda tu valoración sin compromiso. Un especialista te guiará en cada etapa del proceso."}
        </p>
        <Link
          href={`/case/start?servicio=${encodeURIComponent(service.slug)}`}
          className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-[#c8f031] px-6 text-base font-bold sm:px-8 sm:text-lg text-navy transition hover:brightness-95"
        >
          {t?.cta_button ?? "Quiero que coordinen mi caso"} <MoveRight className="h-5 w-5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
