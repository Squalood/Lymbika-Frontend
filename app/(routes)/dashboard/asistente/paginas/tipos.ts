/** Respuesta de `GET /api/conteos/resumen` (ver `src/api/conteo/utils/conteo.ts` del backend). */
export type ResumenPagina = {
  pagina: string;
  unidad: string;
  vistas: number;
  toques: number;
  tasa: number | null;
  eventos: { evento: string; total: number }[];
  porDia: { dia: string; vistas: number; toques: number }[];
};

export type ResumenConteos = { desde: string; hasta: string; paginas: ResumenPagina[] };
