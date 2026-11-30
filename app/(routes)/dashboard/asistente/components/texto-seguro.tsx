import { Fragment, type ReactNode } from "react";
import Link from "next/link";

/**
 * Texto del asistente con formato mínimo y seguro: párrafos, listas (- * • 1.)
 * y **negritas**. Nada de HTML ni markdown completo: se arman nodos de React a
 * partir del texto, así que un `<script>` o un enlace del modelo se ven como
 * texto. Cada folio (LYM-…) se vuelve enlace al caso en Operación.
 */

const FOLIO = /\bLYM-[A-Z0-9]+-[A-Z0-9]+\b/g;
const LISTA = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(.*)$/;

/** Enlace al caso: por documentId si se conoce; si no, búsqueda por folio en la bandeja. */
export function hrefCaso(folio: string | null, documentId?: string | null): string {
  if (documentId) return `/dashboard/operations/${encodeURIComponent(documentId)}`;
  const sp = new URLSearchParams({ q: folio ?? "" });
  // Los casos de prueba solo aparecen en la vista "pruebas".
  if (folio?.includes("-TEST-")) sp.set("vista", "pruebas");
  return `/dashboard/operations?${sp.toString()}`;
}

function conFolios(texto: string, clave: string): ReactNode[] {
  const partes: ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(FOLIO)) {
    const i = m.index ?? 0;
    if (i > ultimo) partes.push(texto.slice(ultimo, i));
    partes.push(
      <Link key={`${clave}-${i}`} href={hrefCaso(m[0])} className="font-medium text-primary underline underline-offset-2">
        {m[0]}
      </Link>
    );
    ultimo = i + m[0].length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

/** **negrita** + folios. Un `**` sin cerrar se deja tal cual. */
export function enLinea(texto: string, clave = "l"): ReactNode[] {
  const trozos = texto.split(/(\*\*[^*\n]+\*\*)/g);
  return trozos.map((t, i) =>
    t.startsWith("**") && t.endsWith("**") && t.length > 4 ? (
      <strong key={`${clave}-${i}`}>{conFolios(t.slice(2, -2), `${clave}-${i}`)}</strong>
    ) : (
      <Fragment key={`${clave}-${i}`}>{conFolios(t, `${clave}-${i}`)}</Fragment>
    )
  );
}

export default function TextoSeguro({ texto }: { texto: string }) {
  const bloques: ReactNode[] = [];
  let lista: { ordenada: boolean; items: string[] } | null = null;
  let parrafo: string[] = [];

  const cerrarParrafo = () => {
    if (parrafo.length) {
      const k = `p${bloques.length}`;
      bloques.push(
        <p key={k} className="whitespace-pre-wrap">
          {enLinea(parrafo.join("\n"), k)}
        </p>
      );
      parrafo = [];
    }
  };
  const cerrarLista = () => {
    if (lista) {
      const k = `u${bloques.length}`;
      const items = lista.items.map((it, i) => <li key={`${k}-${i}`}>{enLinea(it, `${k}-${i}`)}</li>);
      bloques.push(
        lista.ordenada ? (
          <ol key={k} className="list-decimal space-y-1 pl-5">
            {items}
          </ol>
        ) : (
          <ul key={k} className="list-disc space-y-1 pl-5">
            {items}
          </ul>
        )
      );
      lista = null;
    }
  };

  for (const linea of texto.split("\n")) {
    const m = LISTA.exec(linea);
    if (m) {
      cerrarParrafo();
      const ordenada = /^\s*\d/.test(linea);
      if (!lista || lista.ordenada !== ordenada) {
        cerrarLista();
        lista = { ordenada, items: [] };
      }
      lista.items.push(m[1]);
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
  cerrarParrafo();
  cerrarLista();
  return <div className="space-y-2">{bloques}</div>;
}
