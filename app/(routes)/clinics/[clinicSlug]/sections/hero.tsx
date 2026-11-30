import Image, { getImageProps } from "next/image";
import Link from "next/link";
import type { ClinicaNuevaType } from "@/types/clinic";
import { imgUrl } from "@/lib/media";
import { BOTON } from "@/components/features/clinics/clinic-buttons";

type Props = {
  clinica: ClinicaNuevaType;
  textos: { verPaquetes: string; whatsapp: string };
  whatsapp: string;
};

const CLASE_FOTO = "object-cover object-[50%_20%] md:object-[45%_30%]";

/**
 * Foto del hero. Con `heroImageMobile` se arma un <picture> (art direction):
 * cada pantalla descarga solo su versión. Sin ella, la misma foto en ambas.
 */
function Foto({ src, srcMovil, alt }: { src: string; srcMovil?: string; alt: string }) {
  const comun = { alt, fill: true, priority: true } as const;
  if (!srcMovil) {
    return <Image {...comun} alt={alt} src={src} sizes="(min-width: 768px) 64vw, 100vw" className={CLASE_FOTO} />;
  }
  const {
    props: { srcSet: escritorio },
  } = getImageProps({ ...comun, src, sizes: "64vw" });
  const {
    props: { srcSet: movil, ...resto },
  } = getImageProps({ ...comun, src: srcMovil, sizes: "100vw" });
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={escritorio} sizes="64vw" />
      <source srcSet={movil} sizes="100vw" />
      <img {...resto} alt={alt} className={CLASE_FOTO} />
    </picture>
  );
}

/**
 * Hero con foto: en móvil la foto arriba y el texto debajo sobre azul marino;
 * en escritorio la foto ocupa la derecha y se funde con el texto a la izquierda.
 */
export default function Hero({ clinica, textos, whatsapp }: Props) {
  const foto = clinica.heroImage?.url;
  const fotoMovil = clinica.heroImageMobile?.url;
  const titulo = clinica.heroTitle || clinica.title;
  const pills = (clinica.heroPills ?? []).filter((p) => p.text);

  return (
    <div className="relative overflow-hidden rounded-[28px] bg-navy text-white shadow-[0_18px_40px_rgba(14,24,64,.25)] md:flex md:min-h-[560px] md:items-center">
      {foto && (
        <div className="relative h-[340px] md:absolute md:inset-y-0 md:left-[36%] md:right-0 md:h-auto">
          <Foto src={imgUrl(foto)} srcMovil={fotoMovil ? imgUrl(fotoMovil) : undefined} alt={titulo} />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent from-55% to-navy md:bg-gradient-to-r md:from-navy md:from-[3%] md:via-navy/60 md:via-[19%] md:to-transparent md:to-[44%]" />
        </div>
      )}

      <div className={`relative z-10 px-6 pb-6 md:max-w-[600px] md:p-12 ${foto ? "pt-1" : "pt-8"}`}>
        {clinica.heroEyebrow && (
          <span className="text-xs font-extrabold tracking-[0.1em] text-[#8FB4FF]">{clinica.heroEyebrow}</span>
        )}
        <h1 className="mt-2 text-[29px] font-extrabold leading-[1.1] tracking-tight md:text-[46px] md:leading-[1.08]">
          {titulo}
        </h1>
        {clinica.heroSubtitle && (
          <p className="mt-2.5 text-base leading-relaxed text-[#DCE6FF] md:text-lg">{clinica.heroSubtitle}</p>
        )}
        {pills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {pills.map((p) => (
              <span
                key={p.id}
                className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-bold backdrop-blur-sm"
              >
                {p.text}
              </span>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="#paquetes" className={BOTON.blanco}>
            {textos.verPaquetes}
          </Link>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={BOTON.whatsapp}>
            {textos.whatsapp}
          </a>
        </div>
      </div>
    </div>
  );
}
