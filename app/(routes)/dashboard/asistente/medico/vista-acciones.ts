"use server";

import { redirect } from "next/navigation";
import { mutateData } from "@/app/data/services/mutate-data";
import { olvidarCookieVieja } from "./vista";

/**
 * Dirección con ficha de doctor: pasar a la vista del médico (Inicio) y regresar. Lo guarda Strapi en
 * su usuario y ahí aplica el límite (solo sus pacientes); a cualquier otra cuenta le responde 403 y
 * aquí no cambia nada.
 */
async function cambiar(vista: "medico" | "direccion") {
  await olvidarCookieVieja();
  try {
    const r = await mutateData("PUT", "/api/operacion/mi-vista", { data: { vista } });
    return !r?.error;
  } catch {
    return false;
  }
}

/** `destino`: a qué espacio del médico entra (Inicio por omisión; el Consultorio de la barra del equipo). */
export async function atenderComoMedico(formulario?: FormData) {
  const destino = formulario?.get("destino") === "consulta" ? "/dashboard/asistente/consulta" : "/dashboard/asistente/inicio";
  if (!(await cambiar("medico"))) redirect("/dashboard/asistente");
  redirect(destino);
}

export async function volverADireccion() {
  await cambiar("direccion");
  redirect("/dashboard/asistente");
}
