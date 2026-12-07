import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { pacienteDeFolio, recordarPaciente, sinFolio } from "./sin-folio";

/**
 * Texto del asistente con formato seguro: párrafos, títulos (###), listas
 * (- * • 1.), tablas cortas (| a | b |), avisos (líneas que empiezan con ⚠️ 🚨
 * ✅ 💡), **negritas** y la línea "Fuente:". Nada de HTML ni markdown completo:
 * se arman nodos de React a partir del texto, así que un `<script>` del modelo
 * se ve como texto. Cada folio (LYM-…) se vuelve enlace al caso en Operación,
 * pero se pinta con el nombre del paciente si se conoce (o «el caso»): el folio
 * es interno y no se muestra. Solo
 * se enlazan URLs de lymbika.com y de Google Drive/Docs (lo que devuelven
 * el catálogo y Drive); cualquier otra se queda como texto.
 *
 * Colores (derivados del azul de Lymbika; semánticos solo en avisos y montos):
 * títulos azul, viñetas cian, casos en ficha azul, montos en verde, avisos en
 * ámbar/rojo/verde/índigo según el emoji.
 */

const LISTA = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(.*)$/;
const TITULO = /^\s*#{1,4}\s+(.+?)\s*#*\s*$/;
/** Una línea que solo es una negrita ("**Para hoy:**") también es título. */
const TITULO_NEGRITA = /^\s*\*\*([^*\n]{1,60}?):?\*\*:?\s*$/;
const FILA_TABLA = /^\s*\|.*\|\s*$/;
const SEPARADOR_TABLA = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const FUENTE = /^\s*(?:\*\*)?fuentes?:(?:\*\*)?\s*(.*)$/i;
/** Folio | URL | monto ($45,900, $1,200.50 MXN). */
const EN_LINEA = /(\bLYM-[A-Z0-9]+-[A-Z0-9]+\b)|(https?:\/\/[^\s<>()[\]]+)|(\$\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?(?:MXN|USD|pesos|d[oó]lares))?)/g;
const HOSTS_ENLAZABLES = /^(?:www\.)?(?:lymbika\.com|drive\.google\.com|docs\.google\.com)$/i;

/** Avisos por el emoji con que empieza la línea. */
const AVISOS: Array<{ emoji: RegExp; clase: string }> = [
  { emoji: /^\s*🚨/u, clase: "bg-red-50 text-red-900 ring-red-200" },
  { emoji: /^\s*⚠️?/u, clase: "bg-amber-50 text-amber-950 ring-amber-200" },
  { emoji: /^\s*✅/u, clase: "bg-blue-50 text-blue-900 ring-blue-200" },
  { emoji: /^\s*(?:💡|📌)/u, clase: "bg-indigo-50 text-indigo-950 ring-indigo-200" },
];
const avisoDe = (linea: string) => AVISOS.find((a) => a.emoji.test(linea))?.clase ?? null;

/**
 * Color de una sección según el emoji de su título, para que las listas no se
 * vean todas iguales: viñetas y barra del título del mismo color.
 */
type Seccion = { barra: string; titulo: string; vineta: string; borde: string };
const SECCIONES: Array<{ emoji: RegExp } & Seccion> = [
  { emoji: /🚨|⚠️?/u, barra: "from-amber-300 to-amber-500", titulo: "text-amber-800", vineta: "marker:text-amber-500", borde: "border-amber-200" },
  { emoji: /💡|📌/u, barra: "from-indigo-300 to-indigo-600", titulo: "text-indigo-800", vineta: "marker:text-indigo-500", borde: "border-indigo-200" },
  { emoji: /📅|⏰|🗓️?/u, barra: "from-violet-300 to-violet-600", titulo: "text-violet-800", vineta: "marker:text-violet-500", borde: "border-violet-200" },
  { emoji: /✅/u, barra: "from-blue-300 to-blue-600", titulo: "text-blue-800", vineta: "marker:text-blue-500", borde: "border-blue-200" },
];
const SECCION_BASE: Seccion = { barra: "from-sky-400 to-blue-600", titulo: "text-blue-800", vineta: "marker:text-sky-500", borde: "border-sky-200" };
const seccionDe = (titulo: string): Seccion => SECCIONES.find((x) => x.emoji.test(titulo)) ?? SECCION_BASE;

/** Enlace al caso: por documentId si se conoce; si no, búsqueda por folio en la bandeja. */
export function hrefCaso(folio: string | null, documentId?: string | null): string {
  if (documentId) return `/dashboard/operations/${encodeURIComponent(documentId)}`;
  const sp = new URLSearchParams({ q: folio ?? "" });
  // Los casos de prueba solo aparecen en la vista "pruebas".
  if (folio?.includes("-TEST-")) sp.set("vista", "pruebas");
  return `/dashboard/operations?${sp.toString()}`;
}

/** URL permitida (https y host de la lista) o null. Quita la puntuación final de la frase. */
function urlEnlazable(crudo: string): { url: URL; resto: string } | null {
  const m = /^(.*?)([.,;:!?]*)$/.exec(crudo)!;
  try {
    const url = new URL(m[1]);
    if (url.protocol !== "https:" || !HOSTS_ENLAZABLES.test(url.hostname)) return null;
    return { url, resto: m[2] };
  } catch {
    return null;
  }
}

function etiquetaUrl(url: URL) {
  const ruta = url.pathname.replace(/\/$/, "");
  const corta = ruta.length > 32 ? `${ruta.slice(0, 30)}…` : ruta;
  return `${url.hostname.replace(/^www\./, "")}${corta}`;
}

type Estilo = "simple" | "chat";

function piezas(texto: string, clave: string, estilo: Estilo): ReactNode[] {
  const partes: ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(EN_LINEA)) {
    const i = m.index ?? 0;
    const [entero, folio, url, monto] = m;
    if (folio) {
      let antes = texto.slice(ultimo, i);
      const nombre = pacienteDeFolio(folio);
      // Sin nombre: "El caso LYM-…" → "El [caso]" (el enlace toma la palabra para no repetirla).
      const conCaso = nombre ? null : /\bcaso\s+$/i.exec(antes);
      if (conCaso) antes = antes.slice(0, conCaso.index);
      const etiqueta = nombre ?? (conCaso ? "caso" : antes.endsWith("(") ? "ver caso" : "el caso");
      if (antes) partes.push(antes);
      partes.push(
        <Link
          key={`${clave}-${i}`}
          href={hrefCaso(folio)}
          className={
            estilo === "chat"
              ? "whitespace-nowrap rounded-md bg-blue-100 px-1.5 py-0.5 font-semibold text-blue-800 transition-colors hover:bg-blue-200"
              : "font-medium text-primary underline underline-offset-2"
          }
          title="Abrir el caso"
        >
          {etiqueta}
        </Link>
      );
    } else if (url && estilo === "chat") {
      const ok = urlEnlazable(url);
      if (!ok) continue; // se queda como texto
      if (i > ultimo) partes.push(texto.slice(ultimo, i));
      partes.push(
        <a
          key={`${clave}-${i}`}
          href={ok.url.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 font-medium text-sky-700 underline decoration-sky-300 underline-offset-2 hover:text-sky-900"
        >
          {etiquetaUrl(ok.url)}
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>,
        ok.resto
      );
    } else if (monto && estilo === "chat") {
      if (i > ultimo) partes.push(texto.slice(ultimo, i));
      partes.push(
        <span key={`${clave}-${i}`} className="whitespace-nowrap font-semibold text-navy">
          {monto}
        </span>
      );
    } else {
      continue;
    }
    ultimo = i + entero.length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

/**
 * **negrita** + folios (y en el chat, montos y enlaces permitidos). Un `**` sin
 * cerrar se deja tal cual. `simple` es el estilo del panel del día (a veces
 * sobre fondo oscuro): sin colores nuevos.
 */
export function enLinea(texto: string, clave = "l", estilo: Estilo = "simple"): ReactNode[] {
  const trozos = texto.split(/(\*\*[^*\n]+\*\*)/g);
  return trozos.map((t, i) =>
    t.startsWith("**") && t.endsWith("**") && t.length > 4 ? (
      <strong key={`${clave}-${i}`} className={estilo === "chat" ? "font-semibold text-blue-950" : undefined}>
        {piezas(t.slice(2, -2), `${clave}-${i}`, estilo)}
      </strong>
    ) : (
      <Fragment key={`${clave}-${i}`}>{piezas(t, `${clave}-${i}`, estilo)}</Fragment>
    )
  );
}

const celdas = (fila: string) =>
  fila
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

export default function TextoSeguro({ texto }: { texto: string }) {
  const bloques: ReactNode[] = [];
  let lista: { ordenada: boolean; items: string[] } | null = null;
  let parrafo: string[] = [];
  let tabla: string[][] | null = null;
  let seccion: Seccion = SECCION_BASE;
  const en = (t: string, k: string) => enLinea(t, k, "chat");

  const cerrarParrafo = () => {
    if (parrafo.length) {
      const k = `p${bloques.length}`;
      bloques.push(
        <p key={k} className="whitespace-pre-wrap">
          {en(parrafo.join("\n"), k)}
        </p>
      );
      parrafo = [];
    }
  };
  const cerrarLista = () => {
    if (lista) {
      const k = `u${bloques.length}`;
      const items = lista.items.map((it, i) => {
        const aviso = avisoDe(it);
        return (
          <li key={`${k}-${i}`} className={cn(aviso && "-ml-1 rounded-lg px-1.5 py-0.5 ring-1", aviso)}>
            {en(it, `${k}-${i}`)}
          </li>
        );
      });
      bloques.push(
        lista.ordenada ? (
          <ol key={k} className="list-decimal space-y-1 pl-5 marker:font-semibold marker:text-blue-600">
            {items}
          </ol>
        ) : (
          <ul key={k} className={cn("list-disc space-y-1 border-l-2 pl-5", seccion.vineta, seccion.borde)}>
            {items}
          </ul>
        )
      );
      lista = null;
    }
  };
  const cerrarTabla = () => {
    if (tabla) {
      const k = `t${bloques.length}`;
      const [cabecera, ...filas] = tabla;
      bloques.push(
        <div key={k} className="my-1 overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200">
          <table className="w-full text-left text-[15px]">
            <thead className="bg-navy text-white">
              <tr>
                {cabecera.map((c, i) => (
                  <th key={i} scope="col" className="whitespace-nowrap px-3 py-2.5 font-semibold">
                    {en(c, `${k}-h${i}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f, r) => (
                <tr key={r} className="border-t border-slate-200 text-slate-900 even:bg-slate-50">
                  {cabecera.map((_, i) => (
                    <td key={i} className="px-3 py-2 align-top">
                      {en(f[i] ?? "", `${k}-${r}-${i}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      tabla = null;
    }
  };
  const cerrarTodo = () => {
    cerrarParrafo();
    cerrarLista();
    cerrarTabla();
  };

  for (const linea of texto.split("\n")) {
    if (FILA_TABLA.test(linea)) {
      cerrarParrafo();
      cerrarLista();
      if (!SEPARADOR_TABLA.test(linea)) (tabla ??= []).push(celdas(linea));
      continue;
    }
    cerrarTabla();

    const titulo = TITULO.exec(linea) ?? TITULO_NEGRITA.exec(linea);
    const fuente = FUENTE.exec(linea);
    const lista_ = LISTA.exec(linea);
    const aviso = lista_ ? null : avisoDe(linea);

    if (titulo) {
      cerrarTodo();
      seccion = seccionDe(titulo[1]);
      const k = `h${bloques.length}`;
      bloques.push(
        <p key={k} className={cn("flex items-center gap-2 pt-1 font-bold", seccion.titulo)}>
          <span className={cn("h-4 w-1 shrink-0 rounded-full bg-gradient-to-b", seccion.barra)} aria-hidden />
          <span>{en(titulo[1].replace(/\*\*/g, ""), k)}</span>
        </p>
      );
    } else if (fuente) {
      cerrarTodo();
      const k = `f${bloques.length}`;
      bloques.push(
        <p key={k} className="flex w-fit max-w-full items-start gap-1.5 rounded-xl bg-white/80 px-2.5 py-1 text-xs text-slate-600 ring-1 ring-sky-100">
          <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden />
          <span>
            <span className="font-semibold text-sky-800">Fuente:</span> {en(fuente[1], k)}
          </span>
        </p>
      );
    } else if (aviso) {
      cerrarTodo();
      const k = `a${bloques.length}`;
      bloques.push(
        <p key={k} className={cn("rounded-xl px-3 py-2 ring-1", aviso)}>
          {en(linea.trim(), k)}
        </p>
      );
    } else if (lista_) {
      cerrarParrafo();
      const ordenada = /^\s*\d/.test(linea);
      if (!lista || lista.ordenada !== ordenada) {
        cerrarLista();
        lista = { ordenada, items: [] };
      }
      lista.items.push(lista_[1]);
    } else if (!linea.trim()) {
      cerrarParrafo();
      cerrarLista();
    } else if (lista && /^\s{2,}\S/.test(linea)) {
      // Continuación de un punto de la lista (sangría).
      lista.items[lista.items.length - 1] += ` ${linea.trim()}`;
    } else {
      cerrarLista();
      parrafo.push(linea);
    }
  }
  cerrarTodo();
  return <div className="space-y-2.5">{bloques}</div>;
}

/**
 * Título de una tarea con el nombre del paciente (sin abreviar) en lugar del folio:
 * "Asignar responsable a LYM-2026-000141" → "Asignar responsable a María Rodríguez López".
 * Los títulos guardados llevan folio (los correos van solo con folio); en la
 * plataforma el folio nunca se ve: sin nombre, se quita con su preposición.
 */
export function conPaciente(titulo: string, folio?: string | null, paciente?: string | null) {
  recordarPaciente(folio, paciente);
  if (!paciente || !folio || !titulo.includes(folio)) return sinFolio(titulo);
  return sinFolio(titulo.replace(`(${folio})`, `(${paciente})`).replace(folio, paciente));
}
