import {
  Activity,
  CalendarPlus,
  Check,
  ClipboardCheck,
  Globe,
  HeartHandshake,
  Home,
  Hospital,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import type { DoctorLandingType } from "@/types/doctor";
import Seccion from "./seccion";

/** Íconos del enum `feature.features` de Strapi que usa el perfil; otro valor cae a la palomita. */
const ICONOS: Record<string, LucideIcon> = {
  Activity, CalendarPlus, ClipboardCheck, Globe, HeartHandshake, Home, Hospital, Pill, PillBottle: Pill, ShieldCheck, Stethoscope, UserCheck,
};

export default function DoctorBeneficios({ beneficios }: { beneficios: DoctorLandingType["beneficios"] }) {
  const lista = (beneficios ?? []).filter((b) => b.title?.trim());
  if (lista.length === 0) return null;
  return (
    <Seccion id="beneficios" kicker="Acompañamiento" titulo="Al ser su paciente">
      <ul className="grid gap-4 md:grid-cols-3">
        {lista.map((b) => {
          const Icono = ICONOS[b.icon ?? ""] ?? Check;
          return (
            <li key={b.id} className="rounded-3xl border bg-white p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#c8f031] text-navy">
                <Icono className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-bold text-navy">{b.title}</h3>
              {b.description && <p className="mt-1 text-sm text-muted-foreground">{b.description}</p>}
            </li>
          );
        })}
      </ul>
    </Seccion>
  );
}
