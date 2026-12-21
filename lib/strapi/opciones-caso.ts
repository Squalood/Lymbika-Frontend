import { agruparOpciones, sinAcentos, type ProcedimientoCaso, type TarifaCaso } from "@/lib/case/opciones";
import { strapiLista } from "./client";
import { getHospitalesRed } from "./home-v3";

const CONSULTA = [
  "service-rates?fields[0]=price",
  "fields[1]=destacado",
  "populate[items][fields][0]=text",
  "populate[doctor][fields][0]=doctorName",
  "populate[medical_service][fields][0]=name",
  "populate[medical_service][fields][1]=slug",
  "populate[medical_service][fields][2]=type",
  "populate[medical_service][populate][specialty][fields][0]=serviceName",
  "populate[medical_service][populate][hospitals][fields][0]=hospitalName",
  "pagination[pageSize]=500",
].join("&");

/** Procedimientos y hospitales con precio para /case/start. Si Strapi falla, [] y el paciente escribe lo que necesita. */
export async function getProcedimientosCaso(): Promise<ProcedimientoCaso[]> {
  const [tarifas, hospitales] = await Promise.all([
    strapiLista<TarifaCaso>(CONSULTA, "caso/opciones"),
    getHospitalesRed(),
  ]);
  return agruparOpciones(tarifas, new Map(hospitales.map((h) => [sinAcentos(h.nombre), h.foto])));
}
