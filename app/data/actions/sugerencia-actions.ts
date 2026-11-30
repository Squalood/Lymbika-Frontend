"use server";

import { z } from "zod";
import { mutateData } from "@/app/data/services/mutate-data";

/**
 * Botón "Sugerir mejora" del asistente. Strapi (POST /sugerencias) pone el
 * autor a partir del JWT y descarta cualquier otro campo; aquí solo se valida
 * lo mismo que allá para dar un error claro sin ir al servidor.
 */

const schemaSugerencia = z
  .object({
    tipo: z.enum(["idea", "error", "otro"]),
    texto: z.string().trim().min(1, "Escribe tu sugerencia.").max(2000, "Máximo 2000 caracteres."),
    // Ruta interna donde se escribió ("/dashboard/asistente"), sin query.
    pagina: z
      .string()
      .max(200)
      .regex(/^\/(?!\/)[^?#]*$/)
      .optional(),
  })
  .strict();

export type EntradaSugerencia = z.input<typeof schemaSugerencia>;

export async function enviarSugerencia(entrada: EntradaSugerencia): Promise<{ ok: true } | { ok: false; error: string }> {
  const datos = schemaSugerencia.safeParse(entrada);
  if (!datos.success) return { ok: false, error: datos.error.issues[0]?.message ?? "Revisa tu sugerencia." };
  try {
    const r = await mutateData("POST", "/api/sugerencias", { data: datos.data });
    if (r?.error) {
      if (r.error.status === 401) return { ok: false, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
      return { ok: false, error: "No se pudo enviar la sugerencia. Intenta de nuevo." };
    }
    return { ok: true };
  } catch (e) {
    console.error("[sugerencia] enviarSugerencia falló", e);
    return { ok: false, error: "No se pudo enviar la sugerencia. Intenta de nuevo." };
  }
}
