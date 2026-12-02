import { Fragment } from "react";

/**
 * Pinta la respuesta del asistente: párrafos, viñetas "- " y **negritas**. Nada más, y sin
 * dangerouslySetInnerHTML: el texto viene de un modelo y se trata como texto.
 */
export function TextoChat({ texto }: { texto: string }) {
  const bloques = texto.split(/\n{2,}/).map((b) => b.split("\n").filter((l) => l.trim()));

  return (
    <div className="space-y-2">
      {bloques.map((lineas, i) =>
        lineas.every((l) => /^\s*[-•]\s+/.test(l)) ? (
          <ul key={i} className="list-disc space-y-1 pl-4">
            {lineas.map((l, j) => (
              <li key={j}>{conNegritas(l.replace(/^\s*[-•]\s+/, ""))}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {lineas.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {conNegritas(l.replace(/^\s*[-•]\s+/, "• "))}
              </Fragment>
            ))}
          </p>
        )
      )}
    </div>
  );
}

function conNegritas(linea: string) {
  return linea.split(/(\*\*[^*]+\*\*)/g).map((parte, i) =>
    parte.startsWith("**") && parte.endsWith("**") ? (
      <strong key={i} className="font-semibold">
        {parte.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{parte.replace(/\*\*/g, "")}</Fragment>
    )
  );
}
