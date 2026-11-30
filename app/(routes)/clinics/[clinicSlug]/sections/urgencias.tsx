import Image from "next/image";
import type { ClinicaNuevaType } from "@/types/clinic";
import { imgUrl } from "@/lib/media";
import ClinicSection from "@/components/features/clinics/clinic-section";
import { BOTON } from "@/components/features/clinics/clinic-buttons";

type Props = {
  clinica: ClinicaNuevaType;
  textos: { escribenos: string; llamar: string };
  whatsapp: string;
  telefono: string;
};

/** Banda "Si algo pasa, estamos contigo": a qué hospitales te mandamos y cómo contactarnos. */
export default function Urgencias({ clinica, textos, whatsapp, telefono }: Props) {
  const u = clinica.urgencia;
  if (!u?.titulo) return null;
  const hospitales = clinica.hospitals ?? [];

  return (
    <ClinicSection>
      <div className="rounded-3xl border border-primary/15 bg-[#EAF1FF] p-[18px] md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-center md:gap-6 md:p-6">
        {u.imagen?.url && (
          <div className="relative -mx-1 -mt-1 mb-3.5 h-[190px] overflow-hidden rounded-2xl md:m-0 md:h-full md:min-h-[260px]">
            <Image
              src={imgUrl(u.imagen.url)}
              alt={u.pieImagen || u.titulo}
              fill
              sizes="(min-width: 768px) 45vw, 100vw"
              className="object-cover object-[50%_40%]"
            />
            {u.pieImagen && (
              <span className="absolute bottom-2.5 left-2.5 rounded-full bg-navy/80 px-2.5 py-1 text-[11.5px] font-bold text-white">
                {u.pieImagen}
              </span>
            )}
          </div>
        )}
        <div>
          {u.etiqueta && <span className="text-xs font-extrabold tracking-[0.1em] text-primary">{u.etiqueta}</span>}
          <b className="mt-1 block text-lg font-bold leading-snug text-navy md:text-xl">{u.titulo}</b>
          {u.texto && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{u.texto}</p>}
          {hospitales.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {hospitales.map((h) => (
                <li
                  key={h.id}
                  className="inline-flex min-h-[38px] items-center rounded-full border-[1.5px] bg-white px-3.5 text-sm font-bold text-navy"
                >
                  {h.hospitalName}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3.5 flex gap-2">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={`${BOTON.whatsapp} ${BOTON.chico} flex-1 md:flex-none`}
            >
              {textos.escribenos}
            </a>
            <a href={telefono} className={`${BOTON.fantasma} ${BOTON.chico}`}>
              {textos.llamar}
            </a>
          </div>
          {u.nota && <p className="mt-2.5 text-xs text-muted-foreground">{u.nota}</p>}
        </div>
      </div>
    </ClinicSection>
  );
}
