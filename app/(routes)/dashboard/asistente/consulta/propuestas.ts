/**
 * «Hoy te propongo» del asistente del doctor (Dr. Parra, 21-dic-2026: «créeme que es el
 * asistente operativo comercial del doctor»). Reglas fijas, sin IA, con lo que ya está en
 * pantalla: recetas que esperan en farmacia (operativo), citas por su página y pacientes que
 * regresan (comercial). Tono de aliado: nada de puntualidad ni metas impuestas. Máximo 3.
 */

import type { ResumenConsulta, ResumenPractica } from "./tipos";

export type Accion = { tipo: "abrir"; id: string } | { tipo: "ancla"; id: string } | { tipo: "enlace"; href: string } | { tipo: "nueva" };
export type Propuesta = { clase: "operativo" | "comercial"; titulo: string; detalle: string; boton: string; accion: Accion };

export function propuestasDelDia(resumen: ResumenPractica | null, lista: ResumenConsulta[], paginaPublica: string | null): Propuesta[] {
  const out: Propuesta[] = [];
  const a = resumen?.actual;
  const b = resumen?.anterior;

  if (!resumen || resumen.total === 0) {
    out.push({ clase: "operativo", titulo: "Haz tu primera consulta", detalle: "Escribe o dicta revuelto: queda la nota, la receta con existencias y el seguimiento listo.", boton: "Empezar", accion: { tipo: "nueva" } });
  }

  const enFarmacia = lista.filter((c) => c.pedidoEstado === "pendiente");
  if (enFarmacia.length) {
    const n = enFarmacia.length;
    out.push({
      clase: "operativo",
      titulo: n === 1 ? `La receta de ${enFarmacia[0].pacienteNombre ?? "tu paciente"} espera en farmacia` : `${n} recetas esperan en farmacia`,
      detalle: "Aún no se surten. Un mensaje al paciente y la recoge cerca de casa.",
      boton: n === 1 ? "Ver consulta" : "Ver la primera",
      accion: { tipo: "abrir", id: enFarmacia[0].documentId },
    });
  }

  if (a && b && b.consultas > 0 && a.consultas < b.consultas) {
    out.push({ clase: "comercial", titulo: "Invita a regresar a tus pacientes", detalle: `El mes pasado viste a ${b.pacientes}. En Mis pacientes ves a quién toca su control.`, boton: "Mis pacientes", accion: { tipo: "enlace", href: "/dashboard/asistente/pacientes" } });
  }

  if (resumen && a && a.citasPagina === 0) {
    out.push({ clase: "comercial", titulo: "Recibe citas desde tu página", detalle: "Abre tu práctica: en la página te ven «Atendiendo ahora» y pueden apartar contigo.", boton: "Abrir práctica", accion: { tipo: "ancla", id: "modo-practica" } });
  } else if (a && b && a.consultas > b.consultas && paginaPublica) {
    out.push({ clase: "comercial", titulo: "Vas creciendo: comparte tu página", detalle: `${a.consultas} consultas este mes. Tu página trae citas nuevas; mándala a quien te pregunte.`, boton: "Ver mi página", accion: { tipo: "enlace", href: paginaPublica } });
  }

  return out.slice(0, 3);
}
