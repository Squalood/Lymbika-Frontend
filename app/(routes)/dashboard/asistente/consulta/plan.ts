/**
 * Aplica a la consulta abierta el plan del agente: paciente, signos, nota,
 * receta (quita y agrega), documentos (con la plantilla de siempre). Devuelve
 * los cambios, lo que había antes en esos campos (para deshacer) y qué se hizo,
 * en etiquetas cortas para la pantalla. Seguimiento y referencia no se
 * aplican aquí: el doctor los confirma con su botón.
 */

import { imc } from "./calculos";
import { DOCUMENTOS, textoDocumento } from "./plantillas";
import type { Consulta, Documento, LineaReceta, PlanAgente, Signos } from "./tipos";

export type Hecho = { tipo: "paciente" | "signos" | "nota" | "receta" | "documento"; texto: string };

const TITULO_CAMPO: Record<string, string> = {
  motivo: "motivo",
  antecedentes: "antecedentes",
  alergias: "alergias",
  exploracion: "exploración",
  diagnostico: "diagnóstico",
  plan: "plan",
  indicaciones: "indicaciones",
};

const base = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();

export function aplicarPlan(c: Consulta, plan: PlanAgente, hoy: string): { cambios: Partial<Consulta>; antes: Partial<Consulta>; hechos: Hecho[] } {
  const cambios: Partial<Consulta> = {};
  const hechos: Hecho[] = [];

  const p = plan.paciente;
  if (p.nombre && p.nombre !== c.pacienteNombre) cambios.pacienteNombre = p.nombre;
  if (p.edad && p.edad !== c.pacienteEdad) cambios.pacienteEdad = p.edad;
  if (p.sexo && p.sexo !== c.pacienteSexo) cambios.pacienteSexo = p.sexo;
  if (cambios.pacienteNombre || cambios.pacienteEdad || cambios.pacienteSexo) hechos.push({ tipo: "paciente", texto: "Datos del paciente" });

  if (plan.signos && Object.keys(plan.signos).length) {
    const signos: Signos = { ...(c.signos ?? {}), ...plan.signos };
    const i = imc(signos.peso, signos.talla);
    if (i) signos.imc = String(i.valor);
    cambios.signos = signos;
    hechos.push({ tipo: "signos", texto: `Signos: ${Object.keys(plan.signos).map((k) => k.toUpperCase()).join(", ")}` });
  }

  const campos = Object.entries(plan.campos).filter(([k, v]) => v && v !== c[k as keyof Consulta]);
  for (const [k, v] of campos) (cambios as Record<string, unknown>)[k] = v;
  if (campos.length) hechos.push({ tipo: "nota", texto: `Nota: ${campos.map(([k]) => TITULO_CAMPO[k] ?? k).join(", ")}` });

  const actual = c.receta ?? [];
  const quitar = plan.recetaQuitar.map(base).filter(Boolean);
  const quedan = actual.filter((l) => !quitar.some((q) => base(l.nombre).includes(q) || q.includes(base(l.nombre))));
  const nombres = new Set(quedan.map((l) => base(l.nombre)));
  const nuevas: LineaReceta[] = plan.recetaAgregar.filter((l) => !nombres.has(base(l.nombre)));
  if (nuevas.length || quedan.length !== actual.length) {
    cambios.receta = [...quedan, ...nuevas];
    const partes = [nuevas.length ? `+${nuevas.length}` : null, quedan.length !== actual.length ? `−${actual.length - quedan.length}` : null].filter(Boolean);
    hechos.push({ tipo: "receta", texto: `Receta ${partes.join(" ")}` });
  }

  if (plan.documentos.length) {
    const vista = { ...c, ...cambios } as Consulta;
    const nuevos: Documento[] = plan.documentos.map((d) => {
      const { tipo, ...param } = d;
      const titulo = DOCUMENTOS.find((x) => x.tipo === tipo)?.titulo ?? "Documento";
      return { tipo, titulo, texto: textoDocumento(tipo, vista, hoy, param), creadoEn: new Date().toISOString() };
    });
    cambios.documentos = [...(c.documentos ?? []), ...nuevos];
    for (const d of plan.documentos) {
      const titulo = DOCUMENTOS.find((x) => x.tipo === d.tipo)?.titulo ?? "Documento";
      hechos.push({ tipo: "documento", texto: d.dias ? `${titulo} · ${d.dias} día${d.dias === 1 ? "" : "s"}` : titulo });
    }
  }

  const antes: Partial<Consulta> = {};
  for (const k of Object.keys(cambios) as (keyof Consulta)[]) (antes as Record<string, unknown>)[k] = c[k] ?? null;
  return { cambios, antes, hechos };
}
