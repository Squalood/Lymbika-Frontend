/** Cuenta personal del médico general (Strapi `/api/cuenta-medico`). Solo la ve él. */
export type Bloque = { dia: string; inicio: string; fin: string };
export type Procedimiento = { nombre: string; precio: number | null };
export type TipoLugar = "ajeno" | "privada" | "lymbika";
export type Lugar = {
  clave: string;
  tipo: TipoLugar;
  nombre: string;
  zona: string;
  horario: Bloque[];
  precio: number | null;
  comision: number | null;
  comisionTipo: "porcentaje" | "fijo";
  comisionValor: number | null;
  gana: number | null;
  procedimientos: Procedimiento[];
  farmacia: string | null;
};
export type Renglon = {
  dia: string;
  lugar: string;
  nombre: string;
  tipo: TipoLugar;
  consultas: number;
  procedimientos: number;
  efectivo: number;
  tarjeta: number;
  otros: number;
  neta: number | null;
  /** Solo Lymbika: lo que la caja cobró a su nombre. */
  caja: { consultas: number; procedimientos: number } | null;
  sinPrecio: number;
};
export type Totales = Pick<Renglon, "consultas" | "procedimientos" | "efectivo" | "tarjeta" | "otros" | "neta" | "sinPrecio">;
export type MovimientoHoy = { opKey: string; tipo: "consulta" | "procedimiento"; lugar: string; nombre: string | null; precio: number | null; metodo: "efectivo" | "tarjeta"; consulta: string | null };
export type Cuenta = { usuario: number; hoy: string; desde: string; hasta: string; lugares: Lugar[]; tocaAhora: string | null; renglones: Renglon[]; total: Totales; movimientosHoy: MovimientoHoy[] };
export type NuevoMovimiento = { opKey: string; tipo: "consulta" | "procedimiento"; lugar: string; nombre?: string; precio?: number | null; metodo: "efectivo" | "tarjeta"; fecha: string; minutos?: number; consulta?: string | null };

export const DIAS = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"] as const;
export const DIA_CORTO: Record<string, string> = { lunes: "Lun", martes: "Mar", miercoles: "Mié", jueves: "Jue", viernes: "Vie", sabado: "Sáb", domingo: "Dom" };
export const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 0, maximumFractionDigits: Number.isInteger(n) ? 0 : 2 });

/** Su turno de hoy en ese lugar («9:00–14:00»), o los días que va. */
export function horarioCorto(l: Lugar, ahora = new Date()): string {
  if (!l.horario.length) return l.tipo === "privada" ? "Cuando quieras" : "Sin horario";
  const semana = new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: l.zona }).format(ahora).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const h = (x: string) => x.replace(/^0/, "");
  const hoy = l.horario.filter((b) => b.dia === semana);
  if (hoy.length) return `Hoy ${hoy.map((b) => `${h(b.inicio)}–${h(b.fin)}`).join(" y ")}`;
  return DIAS.filter((d) => l.horario.some((b) => b.dia === d)).map((d) => DIA_CORTO[d]).join(", ");
}
