"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { doctorAsignado } from "@/app/data/services/case-admin-service";
import { COOKIE_VISTA } from "./vista";

/** Dirección con ficha de doctor: pasar a la pantalla del médico (Inicio) y regresar. */
export async function atenderComoMedico() {
  if (!(await doctorAsignado())) redirect("/dashboard/asistente");
  (await cookies()).set(COOKIE_VISTA, "medico", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
  redirect("/dashboard/asistente/inicio");
}

export async function volverADireccion() {
  (await cookies()).delete(COOKIE_VISTA);
  redirect("/dashboard/asistente");
}
