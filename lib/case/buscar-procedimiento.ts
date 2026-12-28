import { sinAcentos, type ProcedimientoCaso } from "@/lib/case/opciones";

/**
 * Búsqueda de cirugías como las dice el paciente (27-dic-2026). Mismo criterio que el buscador de
 * las unidades (`public/unidades/app.js`, que corre fuera de React): sinónimos de
 * `catalogo-cirugia` y `TERMINOS_COMUNES`, sin acentos. Es búsqueda por palabras, no IA.
 * [raíz del slug del servicio, nombre sencillo, otras formas de decirlo]; gana la primera que calza,
 * y el orden desempata: «hernia» abre con las de ingle y ombligo, no con la de cuello.
 */
const FORMAS: [RegExp, string, string][] = [
  [/^colecistectomia/, "Cirugía de vesícula", "vesicula biliar piedras calculos biliares hiel colecistitis"],
  [/^apendicectomia/, "Cirugía de apéndice", "apendice apendicitis"],
  [/^plastia-inguinal-bilateral/, "Cirugía de hernia inguinal, ambos lados", "hernia ingle inguinal"],
  [/^plastia-inguinal/, "Cirugía de hernia inguinal, un lado", "hernia ingle inguinal"],
  [/^plastia-umbilical/, "Cirugía de hernia umbilical", "hernia ombligo umbilical"],
  [/^(plastia-abdominal|reparacion-de-hernia)/, "Cirugía de hernia abdominal", "hernia abdomen ventral incisional"],
  [/^cirugia-de-hernias-lumbares/, "Cirugía de hernia de disco lumbar", "hernia disco columna espalda ciatica lumbar"],
  [/^cirugia-de-hernias-cervicales/, "Cirugía de hernia de disco en el cuello", "hernia disco columna cuello cervical"],
  [/^infiltracion-de-columna/, "Infiltración de columna", "columna espalda ciatica bloqueo lumbar"],
  [/^histerectomia/, "Cirugía de matriz", "matriz utero"],
  [/^miomectomia/, "Cirugía de miomas", "miomas fibromas matriz utero"],
  [/^(reseccion-de-quiste-de-ovario|quistectomia)/, "Cirugía de quiste de ovario", "quiste ovario"],
  [/^cesarea/, "Cesárea", "cesarea parto nacimiento bebe embarazo"],
  [/^parto/, "Parto", "nacimiento bebe embarazo epidural"],
  [/^embarazo-ectopico/, "Cirugía de embarazo ectópico", "embarazo trompa"],
  [/^legrado/, "Legrado", "utero matriz"],
  [/^rtu-prostata/, "Cirugía de próstata", "prostata crecida orinar"],
  [/^ureteroscopia/, "Cirugía de piedras en el riñón", "piedras calculos rinon ureter litiasis"],
  [/^colocacion-de-cateter-jj/, "Colocación de catéter JJ", "rinon ureter calculos"],
  [/^nefrectomia/, "Cirugía de riñón", "rinon"],
  [/^circuncision/, "Circuncisión", "fimosis prepucio"],
  [/^vasectomia/, "Vasectomía", "esterilizacion hijos"],
  [/^artroscopia-de-rodilla/, "Artroscopia de rodilla", "rodilla menisco ligamento"],
  [/^reemplazo-total-de-rodilla/, "Prótesis de rodilla", "rodilla protesis desgaste artrosis reemplazo"],
  [/^protesis-de-cadera/, "Prótesis de cadera", "cadera reemplazo desgaste artrosis"],
  [/^rafi/, "Cirugía de fractura", "fractura hueso clavos"],
  [/^tenodesis/, "Cirugía de tendón", "tendon hombro biceps"],
  [/^hemorroidectomia/, "Cirugía de hemorroides", "hemorroides almorranas"],
  [/^tiroidectomia/, "Cirugía de tiroides", "tiroides bocio nodulo"],
  [/^reseccion-de-lipoma/, "Retiro de lipoma", "bolita grasa bulto"],
  [/^safenectomia/, "Cirugía de várices", "varices venas safena"],
  [/^(amigdalectomia|adenoamigdalectomia)/, "Cirugía de amígdalas", "amigdalas anginas garganta"],
  [/^adenoidectomia/, "Cirugía de adenoides", "adenoides carnosidad ronquido"],
  [/^cateterismo/, "Cateterismo", "corazon stent coronarias"],
  [/^marcapasos/, "Marcapasos", "corazon arritmia"],
  [/^(aumento-mamario|mamoplastia)/, "Aumento de busto", "busto senos pechos implantes"],
  [/^minibypass/, "Minibypass gástrico", "obesidad peso estomago"],
  [/^(lipo|abdominoplastia)/, "", "abdomen panza grasa liposuccion"],
];
const VACIAS = new Set(["me", "mi", "de", "del", "la", "las", "el", "los", "en", "y", "o", "con", "por", "para", "que", "un", "una", "cirugia", "operacion", "operar", "operarme", "quiero", "necesito", "tengo", "indicaron", "quitar"]);

const formaDe = (slug: string) => FORMAS.find(([re]) => re.test(slug));

/** Nombre que entiende el paciente; si no hay uno sencillo, el del servicio. */
export const nombreSencillo = (p: { slug: string; nombre: string }) => formaDe(p.slug)?.[1] || p.nombre;

/** Singular tosco: «hernias» → «hernia», «rodillas» → «rodilla». */
const raiz = (p: string) => (p.length > 4 ? p.replace(/s$/, "") : p);
const palabrasDe = (t: string) => sinAcentos(t).split(/[^a-z0-9ñ]+/).filter(Boolean);

type Buscable = Pick<ProcedimientoCaso, "slug" | "nombre" | "especialidad" | "popular">;

/** Todas las palabras deben aparecer (por inicio de palabra). Ordena por dónde aparecen. */
export function buscarProcedimientos<T extends Buscable>(lista: T[], texto: string): T[] {
  const todas = palabrasDe(texto);
  const utiles = todas.filter((p) => !VACIAS.has(p));
  const terminos = (utiles.length ? utiles : todas).map(raiz);
  if (!terminos.length) return [];
  return lista
    .map((p) => {
      const forma = formaDe(p.slug);
      const campos: [string[], number][] = [
        [palabrasDe(nombreSencillo(p)), 4],
        [palabrasDe(p.nombre), 3],
        [palabrasDe(forma?.[2] ?? ""), 2],
        [palabrasDe(p.especialidad ?? ""), 1],
      ];
      let puntos = 0;
      for (const t of terminos) {
        const mejor = Math.max(0, ...campos.map(([palabras, valor]) => (palabras.some((w) => w.startsWith(t)) ? valor : 0)));
        if (!mejor) return null;
        puntos += mejor;
      }
      return { p, puntos, orden: forma ? FORMAS.indexOf(forma) : FORMAS.length };
    })
    .filter((x): x is { p: T; puntos: number; orden: number } => x !== null)
    .sort((a, b) => b.puntos - a.puntos || a.orden - b.orden)
    .map((x) => x.p);
}

/** Accesos rápidos del buscador; solo se pintan los que encuentran algo. */
export const TERMINOS_FRECUENTES = ["Vesícula", "Hernia", "Rodilla", "Columna", "Cesárea", "Matriz", "Próstata"];
