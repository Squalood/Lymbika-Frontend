"use client";

import { ChevronRight, Baby, Brain, ClipboardPlus, Dumbbell, HeartPulse, Hospital, Laugh, Ribbon, ScanHeart, Shell, Sparkles, Stethoscope, Syringe, Venus, Bandage, Bone, BriefcaseMedical, Dna, PillBottle, Ambulance } from "lucide-react";
import Link from "next/link";
import { ClinicType } from "@/types/clinic";

type ClinicsListProps = {
  clinics: ClinicType[];
  featuredTitle?: string;
  othersTitle?: string;
};

const iconMap = {
  HeartPulse,
  Stethoscope,
  ScanHeart,
  Brain,
  Hospital,
  Ribbon,
  Venus,
  Baby,
  Sparkles,
  Shell,
  ClipboardPlus,
  Syringe,
  Dumbbell,
  Laugh,
  BriefcaseMedical,
  PillBottle,
  Bone,
  Bandage,
  Dna,
  Ambulance
};

export default function ClinicsList({ clinics, featuredTitle, othersTitle }: ClinicsListProps) {
  // Filtrar clínicas destacadas para el grid (máximo 6)
  const gridClinics = clinics.filter(clinic => clinic.featuredClinic === true).slice(0, 6);
  
  // Clínicas no destacadas para la lista lateral
  const sidebarClinics = clinics.filter(clinic => clinic.featuredClinic !== true);

  // Con 3 destacadas el grid principal es una sola fila de 3: se le da 65% y
  // la lista lateral se queda en 35% (≈315 px del menú de 900). Ahí caben
  // como mucho 2 columnas sin cortar los nombres ("Cirugía Plá…").
  const tresDestacadas = gridClinics.length === 3;

  // Si no, entre más clínicas haya en la lista lateral, más columnas y más
  // ancho le damos: con 6 se parte en 2 columnas de 3 en vez de una tira larga.
  const sidebarCols =
    sidebarClinics.length > 6 && !tresDestacadas ? "grid-cols-3"
    : sidebarClinics.length >= 6 ? "grid-cols-2"
    : "grid-cols-1";
  const [mainWidth, sidebarWidth] =
    tresDestacadas ? ["w-[65%]", "w-[35%]"]
    : sidebarClinics.length > 6 ? ["w-1/2", "w-1/2"]
    : sidebarClinics.length === 6 ? ["w-3/5", "w-2/5"]
    : ["w-3/4", "w-1/4"];

  return (
    <div className="w-[900px] p-4 flex gap-2">
      {/* Grid principal  */}
      {/* Con 3 destacadas, arriba en vez de centrado: así su título queda a la
          misma altura que el de la lista lateral. */}
      <div className={`${mainWidth} ${tresDestacadas ? "" : "my-auto"}`}>
        <h2 className="py-2 text-base text-muted-foreground">{featuredTitle ?? "Clinicas destacadas"}</h2>
        <div className={`grid gap-2 ${gridClinics.length === 1 ? "grid-cols-1" : gridClinics.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {gridClinics.map((clinic) => {
            const IconComponent = iconMap[clinic.icon as keyof typeof iconMap] || Laugh;
            return (
              <Link
                key={clinic.id}
                href={`/clinics/${clinic.slug}`}
                className="group flex items-center rounded-md px-2 py-2 hover:bg-accent transition-colors"
                
              >
                {IconComponent && (
                  <IconComponent
                    size={18}
                    className="text-primary mr-2 group-hover:text-blue-400 transition-colors flex-shrink-0"
                  />
                )}
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium text-foreground truncate">
                    {clinic.title}
                  </span>
                  <p className="text-xs text-muted-foreground line-clamp-3">
                    {clinic.heroSubtitle}
                  </p>
                </div>
                <ChevronRight
                  size={14}
                  className="ml-1 text-muted-foreground group-hover:translate-x-1 transition-transform flex-shrink-0"
                />
              </Link>
            );
          })}
        </div>
      </div>

      {/* Lista lateral  */}
      {sidebarClinics.length > 0 && (
        <div className={`${sidebarWidth} border-l border-border pl-3`}>
          <h2 className="py-2 text-base text-muted-foreground">{othersTitle ?? "Otras Clinicas"}</h2>
          <ul className={`grid gap-1 ${sidebarCols}`}>
            {sidebarClinics.map((clinic) => {
              const IconComponent = iconMap[clinic.icon as keyof typeof iconMap] || Laugh;
              return (
                <li key={clinic.id}>
                  <Link
                    href={`/clinics/${clinic.slug}`}
                    className="group flex items-center rounded-md px-2 py-1.5 hover:bg-accent transition-colors"
                  >
                    {IconComponent && (
                      <IconComponent
                        size={16}
                        className="text-primary mr-2 group-hover:text-blue-400 transition-colors flex-shrink-0"
                      />
                    )}
                    <span className="text-xs font-medium text-foreground flex-1 truncate">
                      {clinic.title}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}