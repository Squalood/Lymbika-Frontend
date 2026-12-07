import type { GraficaAgente } from "@/types/agente";

/**
 * Gráfica del chat, con CSS (sin librería de gráficas). Los números vienen del
 * servicio, que la armó con lo que devolvió la herramienta; aquí solo se
 * dibuja. Cada barra lleva su etiqueta y su número escritos, así que también
 * se lee como tabla (y así la lee un lector de pantalla).
 */
export default function GraficaChat({ grafica }: { grafica: GraficaAgente }) {
  if (grafica.tipo === "avance" && grafica.meta) {
    const hechas = grafica.total;
    const pct = Math.min(100, Math.round((hechas / grafica.meta) * 100));
    return (
      <figure className="my-2 rounded-xl bg-white/80 p-3 ring-1 ring-sky-100">
        <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-slate-800">{grafica.titulo}</span>
          <span className="tabular-nums font-semibold text-slate-900">
            {hechas} de {grafica.meta}
          </span>
        </figcaption>
        <div
          className="h-3 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={grafica.meta}
          aria-valuenow={hechas}
          aria-label={grafica.titulo}
        >
          <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Fuente: {grafica.fuente}</p>
      </figure>
    );
  }

  const max = Math.max(1, ...grafica.filas.map((f) => f.valor));
  return (
    <figure className="my-2 rounded-xl bg-white/80 p-3 ring-1 ring-sky-100">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-slate-800">{grafica.titulo}</span>
        <span className="tabular-nums text-xs text-slate-500">Total {grafica.total}</span>
      </figcaption>
      <table className="w-full border-separate border-spacing-y-1 text-sm">
        <caption className="sr-only">{grafica.titulo}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Concepto</th>
            <th scope="col">Cantidad</th>
          </tr>
        </thead>
        <tbody>
          {grafica.filas.map((f) => (
            <tr key={f.etiqueta}>
              <th scope="row" className="w-[38%] max-w-0 truncate pr-2 text-left font-normal text-slate-700" title={f.etiqueta}>
                {f.etiqueta}
              </th>
              <td className="p-0">
                <div className="flex items-center gap-2">
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600"
                      style={{ width: `${Math.max(4, Math.round((f.valor / max) * 100))}%` }}
                    />
                  </div>
                  <span className="w-8 text-right tabular-nums font-semibold text-slate-900">{f.valor}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-slate-500">Fuente: {grafica.fuente}</p>
    </figure>
  );
}

/** La gráfica en texto, para copiarla o mandarla por WhatsApp. */
export function graficaEnTexto(g: GraficaAgente): string {
  if (g.tipo === "avance" && g.meta) return `${g.titulo}: ${g.total} de ${g.meta}`;
  return `${g.titulo}: ${g.filas.map((f) => `${f.etiqueta} ${f.valor}`).join(" · ")}`;
}

const MARCADOR = /\[\[grafica:(G\d{1,2})\]\]/g;

/**
 * Parte el texto en trozos de texto y gráficas, según los marcadores. Un
 * marcador sin gráfica (respuesta vieja o recortada) se quita.
 */
export function partirConGraficas(texto: string, graficas: GraficaAgente[] = []): Array<{ texto: string } | { grafica: GraficaAgente }> {
  const porId = new Map(graficas.map((g) => [g.id, g]));
  const partes: Array<{ texto: string } | { grafica: GraficaAgente }> = [];
  let desde = 0;
  for (const m of texto.matchAll(MARCADOR)) {
    const antes = texto.slice(desde, m.index).trim();
    if (antes) partes.push({ texto: antes });
    const g = porId.get(m[1]);
    if (g) partes.push({ grafica: g });
    desde = (m.index ?? 0) + m[0].length;
  }
  const resto = texto.slice(desde).trim();
  if (resto) partes.push({ texto: resto });
  return partes;
}

/** El texto con cada marcador cambiado por la gráfica en una línea (copiar / WhatsApp). */
export function textoConGraficas(texto: string, graficas: GraficaAgente[] = []): string {
  const porId = new Map(graficas.map((g) => [g.id, g]));
  return texto.replace(MARCADOR, (_m, id: string) => (porId.has(id) ? graficaEnTexto(porId.get(id)!) : "")).replace(/\n{3,}/g, "\n\n").trim();
}
