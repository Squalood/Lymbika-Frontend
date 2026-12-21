import { FARMACIAS } from "@/lib/unidades/farmacias";

/**
 * Productos de la portada de la tienda, elegidos a mano (slugs de Strapi). No se usa `isFeatured`:
 * dic-2026 destacaba tramadol, deflazacort y metformina, que piden receta y no se pueden comprar
 * en línea. La página descarta además lo que `anunciable` no deja, lo inactivo y lo que no tiene
 * foto o precio, así que un slug que desaparezca solo acorta la fila.
 */
export const FILAS: { titulo: string; detalle: string; categoria: string; slugs: string[] }[] = [
  {
    titulo: "Botiquín de casa",
    detalle: "Gripa, dolor, estómago y curaciones, sin receta.",
    categoria: "medicamentos",
    slugs: FARMACIAS["farmacia-lymbika-juarez"].productos,
  },
  {
    titulo: "Protector solar y piel",
    detalle: "La Roche-Posay, ISDIN, Bioderma, Vichy y Eucerin.",
    categoria: "cuidado-belleza",
    slugs: [
      "anthelios-uv-mune-400-fluido-invisible-fps-c-50ml",
      "isdin-fotoprotector-fusion-water-color-light-spf-50-50-ml-1",
      "bioderma-sensibio-gel-moussant-csre-first-200-ml",
      "vichy-mineral-89-frasco-c-50-ml-49-g",
      "eucerin-aquaphor-pomada-reparadora-55ml-49g",
      "la-roche-posay-anthelios-xl-anti-brillo-fps-50-frasco-c-50-ml",
      "nivea-sun-protector-solar-fps50-125ml",
      "nivea-crema-tarro-c-100ml",
    ],
  },
  {
    titulo: "Vitaminas y suplementos",
    detalle: "Para el día a día, el entrenamiento y los huesos.",
    categoria: "suplementos",
    slugs: [
      "3-magnesios-frasco-c-60-capsulas",
      "centrum-gender-adulto-para-mujeres-caja-c-60-tabletas",
      "centrum-gender-adulto-para-hombres-caja-c-60-tabletas",
      "omega-3-salmon-salvaje-de-alaska-frasco-c-60-capsulas",
      "creatina-monohidratada-birdman-polvo-c-540g",
      "redoxon-activ-frasco-c-30-comprimidos",
      "caltrate-600-d-caja-c-30-tabletas",
      "belacaps-by-solanum-500-mg-colageno-6-en-1-c-60-capsulas",
    ],
  },
  {
    titulo: "Hidratación",
    detalle: "Sueros y bebidas con electrolitos.",
    categoria: "minisuper",
    slugs: [
      "electrolit-coco-625-ml",
      "electrolit-fresa-kiwi-625-ml",
      "electrolit-ponche-de-frutas-625ml",
      "suerox-adulto-8-iones-uva-mora-azul-630-ml-1",
      "pedialyte-sr-uva-500ml",
      "pedialyte-naranja-pina-500ml",
      "electrolife-zero-sabor-coco-625ml",
    ],
  },
];
