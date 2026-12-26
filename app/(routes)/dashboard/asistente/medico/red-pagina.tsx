"use client";

import { useRouter } from "next/navigation";
import type { DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import type { HospitalRed } from "./datos-medico";
import { rutaNuevaConsulta } from "./nueva-consulta";
import RedLymbika from "./red-lymbika";

/** La red en su propia sección: mismas ventanas que antes en Inicio; «Recetar» o «Referir» abren la consulta. */
export default function RedPagina({ red, farmacia, porCita }: { red: { especialistas: DoctorUnidad[]; hospitales: HospitalRed[] }; farmacia: { id: string; nombre: string } | null; porCita: boolean }) {
  const router = useRouter();
  return <RedLymbika especialistas={red.especialistas} hospitales={red.hospitales} farmacia={farmacia} porCita={porCita} onIr={(p) => router.push(rutaNuevaConsulta(p))} />;
}
