/**
 * Opciones de un toque por especialidad (dic-2026, Dr. Parra: «el especialista
 * necesita ver cosas distintas al general»). La especialidad sale de «Mis datos
 * para la hoja» (membrete.especialidad, que por omisión es la de su ficha). Sin
 * especialidad reconocida, el doctor ve las de medicina general (opciones.ts).
 * Como en medicina general: solo texto que el doctor elige; los medicamentos
 * habituales solo llenan el buscador, la dosis la pone él.
 */

import { sinAcentos } from "@/lib/utils";

export type PerfilEspecialidad = {
  nombre: string;
  motivo: string[];
  antecedentes: string[];
  exploracion: string[];
  diagnostico: string[];
  plan: string[];
  /** Por diagnóstico (texto sin acentos), medicamentos de primera línea para buscar. */
  habituales: Array<[RegExp, string[]]>;
};

const CIRUGIA = ["Cotizar cirugía", "Programar cirugía", "Valoración preoperatoria", "Laboratorios preoperatorios"];

const PERFILES: Array<[RegExp, PerfilEspecialidad]> = [
  [
    /nefro|renal/,
    {
      nombre: "Nefrología",
      motivo: ["Control de enfermedad renal crónica", "Creatinina elevada", "Edema", "Proteinuria", "Hematuria", "Hipertensión de difícil control", "Valoración para hemodiálisis", "Control de hemodiálisis", "Litiasis renal"],
      antecedentes: ["Diabetes tipo 2", "Hipertensión arterial", "Enfermedad renal crónica", "En hemodiálisis", "En diálisis peritoneal", "Trasplante renal", "Uso frecuente de AINE", "Litiasis previa"],
      exploracion: ["Edema de miembros inferiores", "Sin edema", "Palidez de tegumentos", "Fístula arteriovenosa con thrill presente", "Catéter sin datos de infección", "Campos pulmonares sin estertores", "Sin ingurgitación yugular"],
      diagnostico: ["Enfermedad renal crónica", "Nefropatía diabética", "Nefropatía hipertensiva", "Lesión renal aguda", "Síndrome nefrótico", "Hiperkalemia", "Anemia de la enfermedad renal crónica", "Litiasis renal"],
      plan: ["Solicitar creatinina, urea y electrolitos", "Solicitar examen general de orina y proteinuria", "Ajuste de dosis por tasa de filtración", "Dieta baja en sodio y potasio", "Programar acceso vascular", "Continuar hemodiálisis", "Cita de control en 1 mes"],
      habituales: [
        [/nefropatia diabetica/, ["Losartán", "Dapagliflozina"]],
        [/renal cronica|nefropatia/, ["Losartán", "Furosemida", "Bicarbonato de sodio", "Carbonato de calcio"]],
        [/anemia/, ["Eritropoyetina", "Hierro sacarato", "Ácido fólico"]],
        [/hiperkalemia/, ["Poliestireno sulfonato de calcio", "Furosemida"]],
        [/nefrotico/, ["Prednisona", "Losartán", "Furosemida", "Atorvastatina"]],
        [/litiasis/, ["Tamsulosina", "Ketorolaco", "Citrato de potasio"]],
      ],
    },
  ],
  [
    /neurocir|columna/,
    {
      nombre: "Neurocirugía",
      motivo: ["Dolor lumbar que baja a la pierna", "Dolor de cuello que baja al brazo", "Hormigueo en manos", "Debilidad en piernas", "Cefalea", "Trae resonancia para valoración", "Hernia de disco diagnosticada", "Control postoperatorio"],
      antecedentes: ["Cirugía de columna previa", "Terapia física sin mejoría", "Traumatismo previo", "Diabetes tipo 2", "Hipertensión arterial", "Toma anticoagulante", "Tabaquismo", "Obesidad"],
      exploracion: ["Lasègue positivo", "Lasègue negativo", "Fuerza 5/5 en las cuatro extremidades", "Disminución de fuerza en dorsiflexión del pie", "Hipoestesia en dermatoma L5", "Hipoestesia en dermatoma S1", "Reflejos osteotendinosos normales", "Reflejo aquíleo disminuido", "Spurling positivo", "Marcha normal", "Glasgow 15", "Herida quirúrgica limpia"],
      diagnostico: ["Hernia de disco lumbar", "Hernia de disco cervical", "Radiculopatía lumbar", "Radiculopatía cervical", "Estenosis de canal lumbar", "Espondilolistesis", "Lumbalgia mecánica", "Síndrome de túnel del carpo", "Postoperatorio de columna"],
      plan: ["Solicitar resonancia magnética de columna", "Solicitar radiografías dinámicas", "Electromiografía", "Terapia física", "Bloqueo radicular", ...CIRUGIA, "Retiro de puntos"],
      habituales: [
        [/hernia|radiculopatia|estenosis|espondilo|lumbalgia|cervical/, ["Pregabalina", "Gabapentina", "Celecoxib", "Naproxeno", "Tramadol", "Complejo B"]],
        [/tunel del carpo/, ["Pregabalina", "Naproxeno", "Complejo B"]],
        [/postoperatorio/, ["Paracetamol", "Celecoxib", "Tramadol"]],
      ],
    },
  ],
  [
    /ortoped|traumat/,
    {
      nombre: "Ortopedia",
      motivo: ["Dolor de rodilla", "Dolor de hombro", "Dolor de cadera", "Esguince", "Fractura", "Lesión deportiva", "Control de yeso o férula", "Control postoperatorio"],
      antecedentes: ["Traumatismo previo", "Cirugía ortopédica previa", "Osteoporosis", "Diabetes tipo 2", "Practica deporte", "Obesidad"],
      exploracion: ["Aumento de volumen", "Equimosis", "Arcos de movilidad completos", "Arcos de movilidad limitados por dolor", "Cajón anterior negativo", "McMurray positivo", "Neer positivo", "Pulsos distales presentes", "Llenado capilar normal", "Herida quirúrgica limpia"],
      diagnostico: ["Gonartrosis", "Lesión meniscal", "Lesión de ligamento cruzado anterior", "Síndrome de manguito rotador", "Esguince de tobillo", "Fractura de radio distal", "Coxartrosis", "Tendinitis"],
      plan: ["Solicitar radiografía", "Solicitar resonancia magnética", "Inmovilización con férula", "Terapia física", "Infiltración", ...CIRUGIA],
      habituales: [
        [/artrosis/, ["Paracetamol", "Celecoxib", "Diclofenaco gel", "Glucosamina"]],
        [/esguince|fractura|tendinitis|menisc|ligamento|manguito/, ["Naproxeno", "Ibuprofeno", "Diclofenaco gel", "Paracetamol"]],
        [/postoperatorio/, ["Paracetamol", "Tramadol", "Enoxaparina"]],
      ],
    },
  ],
  [
    /gineco|obstet/,
    {
      nombre: "Ginecología",
      motivo: ["Control prenatal", "Dolor pélvico", "Sangrado anormal", "Flujo vaginal", "Planificación familiar", "Papanicolaou", "Síntomas de menopausia", "Dificultad para embarazarse"],
      antecedentes: ["Ciclos regulares", "Ciclos irregulares", "Usa método anticonceptivo", "Cesárea previa", "Papanicolaou vigente", "Niega enfermedades crónicas"],
      exploracion: ["Abdomen blando, no doloroso", "Útero de tamaño normal", "Anexos no palpables", "Cérvix sin lesiones", "Leucorrea blanquecina", "Leucorrea grisácea fétida", "Frecuencia cardiaca fetal presente", "Fondo uterino acorde a la edad gestacional"],
      diagnostico: ["Embarazo normoevolutivo", "Vaginosis bacteriana", "Candidiasis vaginal", "Miomatosis uterina", "Quiste de ovario", "Síndrome de ovario poliquístico", "Síndrome climatérico", "Dismenorrea"],
      plan: ["Ultrasonido pélvico", "Ultrasonido obstétrico", "Papanicolaou", "Laboratorios prenatales", "Cita de control prenatal en 4 semanas", ...CIRUGIA],
      habituales: [
        [/embarazo/, ["Ácido fólico", "Sulfato ferroso", "Multivitamínico prenatal"]],
        [/vaginosis/, ["Metronidazol", "Clindamicina óvulos"]],
        [/candid/, ["Fluconazol", "Clotrimazol óvulos"]],
        [/dismenorrea/, ["Naproxeno", "Ibuprofeno", "Butilhioscina"]],
        [/poliquistico/, ["Metformina", "Anticonceptivo oral"]],
      ],
    },
  ],
  [
    /pediat/,
    {
      nombre: "Pediatría",
      motivo: ["Fiebre", "Tos", "Diarrea", "Vómito", "Dolor de oído", "Erupción en piel", "Control de niño sano", "Vacunas", "Bajo peso"],
      antecedentes: ["Esquema de vacunación completo", "Esquema de vacunación incompleto", "Producto de término", "Prematuro", "Alimentación al seno materno", "Alimentación con fórmula"],
      exploracion: ["Activo y reactivo", "Fontanela normotensa", "Hidratado", "Sin datos de deshidratación", "Faringe hiperémica", "Membranas timpánicas íntegras", "Campos pulmonares limpios", "Peso adecuado para la edad"],
      diagnostico: ["Rinofaringitis aguda", "Faringoamigdalitis aguda", "Otitis media aguda", "Gastroenteritis aguda", "Bronquiolitis", "Dermatitis del pañal", "Niño sano"],
      plan: ["Dosis por kilo de peso", "Hidratación oral", "Datos de alarma explicados a los padres", "Control de niño sano", "Aplicar vacunas pendientes", "Cita de control en 1 semana"],
      habituales: [
        [/faring|otitis/, ["Paracetamol suspensión", "Ibuprofeno suspensión", "Amoxicilina suspensión"]],
        [/rinofaring|bronquiol/, ["Paracetamol suspensión", "Solución salina nasal"]],
        [/gastroenteritis/, ["Sales de rehidratación oral", "Zinc", "Paracetamol suspensión"]],
        [/panal/, ["Óxido de zinc pasta"]],
      ],
    },
  ],
  [
    /urolog/,
    {
      nombre: "Urología",
      motivo: ["Dificultad para orinar", "Sangre en la orina", "Cólico renal", "Infección urinaria recurrente", "Control de antígeno prostático", "Disfunción eréctil", "Vasectomía"],
      antecedentes: ["Litiasis previa", "Infecciones urinarias de repetición", "Diabetes tipo 2", "Hipertensión arterial", "Cirugía urológica previa"],
      exploracion: ["Giordano negativo", "Giordano positivo", "Próstata aumentada de tamaño", "Próstata de consistencia normal", "Genitales sin alteraciones", "Globo vesical ausente"],
      diagnostico: ["Hiperplasia prostática benigna", "Litiasis renal", "Infección de vías urinarias recurrente", "Prostatitis", "Disfunción eréctil", "Hematuria en estudio"],
      plan: ["Ultrasonido renal y vesical", "Antígeno prostático", "Uro-TAC", "Examen general de orina y urocultivo", ...CIRUGIA],
      habituales: [
        [/prostatica/, ["Tamsulosina", "Finasterida", "Dutasterida con tamsulosina"]],
        [/litiasis/, ["Tamsulosina", "Ketorolaco", "Citrato de potasio"]],
        [/prostatitis/, ["Ciprofloxacino", "Tamsulosina"]],
        [/erectil/, ["Sildenafil", "Tadalafil"]],
        [/urinarias/, ["Nitrofurantoína", "Fosfomicina"]],
      ],
    },
  ],
  [
    /cardio/,
    {
      nombre: "Cardiología",
      motivo: ["Dolor de pecho", "Palpitaciones", "Falta de aire", "Control de presión", "Edema", "Valoración preoperatoria"],
      antecedentes: ["Hipertensión arterial", "Diabetes tipo 2", "Dislipidemia", "Infarto previo", "Tabaquismo", "Toma anticoagulante"],
      exploracion: ["Ruidos cardiacos rítmicos, sin soplos", "Soplo sistólico", "Ritmo irregular", "Ingurgitación yugular", "Edema de miembros inferiores", "Pulsos presentes y simétricos", "Campos pulmonares limpios"],
      diagnostico: ["Hipertensión arterial sistémica", "Cardiopatía isquémica", "Insuficiencia cardiaca", "Fibrilación auricular", "Arritmia en estudio", "Riesgo cardiovascular bajo para cirugía"],
      plan: ["Electrocardiograma", "Ecocardiograma", "Prueba de esfuerzo", "Holter", "Perfil de lípidos", "Valoración preoperatoria"],
      habituales: [
        [/hipertension/, ["Losartán", "Amlodipino", "Hidroclorotiazida", "Metoprolol"]],
        [/isquemica/, ["Ácido acetilsalicílico", "Atorvastatina", "Metoprolol", "Isosorbide"]],
        [/insuficiencia cardiaca/, ["Furosemida", "Espironolactona", "Carvedilol", "Dapagliflozina"]],
        [/fibrilacion/, ["Apixabán", "Rivaroxabán", "Metoprolol"]],
      ],
    },
  ],
  [
    /endocrin/,
    {
      nombre: "Endocrinología",
      motivo: ["Control de diabetes", "Control de tiroides", "Obesidad", "Nódulo tiroideo", "Glucosa elevada", "Colesterol alto"],
      antecedentes: ["Diabetes tipo 2", "Hipotiroidismo", "Hipertensión arterial", "Dislipidemia", "Familiares con diabetes"],
      exploracion: ["Tiroides no palpable", "Nódulo tiroideo palpable", "Acantosis nigricans", "Pies sin lesiones", "Sensibilidad conservada en pies", "Perímetro abdominal aumentado"],
      diagnostico: ["Diabetes tipo 2 descontrolada", "Diabetes tipo 2 en control", "Prediabetes", "Hipotiroidismo", "Hipertiroidismo", "Nódulo tiroideo", "Obesidad", "Dislipidemia"],
      plan: ["Hemoglobina glucosilada", "Perfil tiroideo", "Ultrasonido de tiroides", "Perfil de lípidos", "Plan de alimentación", "Monitoreo de glucosa en casa"],
      habituales: [
        [/diabetes|prediabetes/, ["Metformina", "Dapagliflozina", "Sitagliptina", "Insulina glargina", "Semaglutida"]],
        [/hipotiroid/, ["Levotiroxina"]],
        [/hipertiroid/, ["Tiamazol", "Propranolol"]],
        [/obesidad/, ["Semaglutida", "Metformina"]],
        [/dislipidemia/, ["Atorvastatina", "Rosuvastatina", "Ezetimiba"]],
      ],
    },
  ],
  [
    /gastro|endoscop/,
    {
      nombre: "Gastroenterología",
      motivo: ["Agruras", "Dolor abdominal", "Estreñimiento", "Diarrea crónica", "Sangrado digestivo", "Hígado graso", "Endoscopia programada"],
      antecedentes: ["Uso frecuente de AINE", "Alcoholismo", "Infección previa por H. pylori", "Cirugía abdominal previa"],
      exploracion: ["Abdomen blando, depresible", "Dolor a la palpación en epigastrio", "Hepatomegalia", "Peristalsis normal", "Sin datos de irritación peritoneal"],
      diagnostico: ["Enfermedad por reflujo gastroesofágico", "Gastritis", "Infección por H. pylori", "Síndrome de intestino irritable", "Hígado graso", "Colitis"],
      plan: ["Endoscopia", "Colonoscopia", "Prueba de aliento para H. pylori", "Ultrasonido hepático", "Pruebas de función hepática"],
      habituales: [
        [/reflujo|gastritis/, ["Omeprazol", "Esomeprazol", "Pantoprazol"]],
        [/pylori/, ["Omeprazol", "Amoxicilina", "Claritromicina"]],
        [/intestino irritable|colitis/, ["Pinaverio", "Trimebutina", "Psyllium"]],
      ],
    },
  ],
  [
    /oncolog/,
    {
      nombre: "Oncología",
      motivo: ["Valoración de reporte de patología", "Seguimiento oncológico", "Planeación de radioterapia", "Control de síntomas", "Efectos de la quimioterapia"],
      antecedentes: ["Cirugía oncológica previa", "Quimioterapia previa", "Radioterapia previa", "Familiares con cáncer"],
      exploracion: ["ECOG 0", "ECOG 1", "ECOG 2", "Sin adenopatías palpables", "Adenopatías palpables", "Herida quirúrgica limpia"],
      diagnostico: ["Cáncer de mama", "Cáncer de próstata", "Cáncer cervicouterino", "Cáncer colorrectal", "Tumor en estudio"],
      plan: ["TAC de estadificación", "Presentar en comité de tumores", "Planeación de radioterapia", "Referir a oncología médica", "Control en 3 meses"],
      habituales: [[/./, ["Ondansetrón", "Paracetamol", "Tramadol", "Omeprazol"]]],
    },
  ],
  [
    /dermat/,
    {
      nombre: "Dermatología",
      motivo: ["Acné", "Manchas en la cara", "Lunar que cambió", "Caída de cabello", "Comezón", "Verrugas", "Uñas con hongos"],
      antecedentes: ["Dermatitis atópica", "Psoriasis", "Exposición solar frecuente", "Usa protector solar"],
      exploracion: ["Comedones y pápulas", "Pústulas", "Manchas hiperpigmentadas en mejillas", "Nevo de bordes regulares", "Placas eritematoescamosas", "Onicodistrofia"],
      diagnostico: ["Acné vulgar", "Melasma", "Nevo", "Dermatitis atópica", "Psoriasis", "Alopecia", "Verruga vulgar", "Onicomicosis"],
      plan: ["Dermatoscopia", "Biopsia de piel", "Fotoprotección", "Control en 6 semanas"],
      habituales: [
        [/acne/, ["Adapaleno", "Peróxido de benzoilo", "Doxiciclina"]],
        [/melasma/, ["Protector solar", "Hidroquinona"]],
        [/atopica/, ["Hidrocortisona crema", "Crema emoliente"]],
        [/psoriasis/, ["Clobetasol", "Calcipotriol"]],
        [/onicomicosis/, ["Terbinafina", "Itraconazol"]],
      ],
    },
  ],
  [
    // Al final: «cirujano» también va dentro de «neurocirujano».
    /cirug|cirujan|laparosc|bariatr/,
    {
      nombre: "Cirugía general",
      motivo: ["Hernia inguinal", "Hernia umbilical", "Cólico biliar", "Bolita en la piel", "Hemorroides", "Valoración preoperatoria", "Control postoperatorio"],
      antecedentes: ["Cirugía abdominal previa", "Diabetes tipo 2", "Hipertensión arterial", "Toma anticoagulante", "Obesidad", "Tabaquismo"],
      exploracion: ["Hernia reductible", "Hernia no reductible", "Anillo herniario palpable", "Murphy positivo", "Murphy negativo", "Abdomen blando, depresible", "Tumoración móvil no dolorosa", "Herida quirúrgica limpia", "Sin datos de infección de herida"],
      diagnostico: ["Hernia inguinal", "Hernia umbilical", "Hernia de pared", "Colecistitis crónica litiásica", "Colelitiasis", "Lipoma", "Quiste sebáceo", "Enfermedad hemorroidal", "Postoperatorio sin complicaciones"],
      plan: ["Ultrasonido abdominal", ...CIRUGIA, "Dieta baja en grasa", "Retiro de puntos"],
      habituales: [
        [/colecist|colelit/, ["Butilhioscina", "Ketorolaco", "Ácido ursodesoxicólico"]],
        [/hemorroid/, ["Diosmina con hesperidina", "Psyllium", "Lidocaína con hidrocortisona pomada"]],
        [/postoperatorio|hernia/, ["Paracetamol", "Ketorolaco", "Tramadol"]],
      ],
    },
  ],
];

/** Especialidad que opera: su perfil trae los pasos de cirugía (`CIRUGIA`). Medicina general y no reconocidas, no. */
export function esQuirurgica(especialidad: string | null | undefined) {
  return perfilDe(especialidad)?.plan.includes("Programar cirugía") ?? false;
}

/** Estudios que valen para cualquier especialidad quirúrgica (los de cada región los escribe el médico). */
export const ESTUDIOS_PREOPERATORIOS = CIRUGIA.filter((p) => !/cirug/i.test(p));

/** El perfil de la especialidad escrita, o null si es medicina general u otra no reconocida. */
export function perfilDe(especialidad: string | null | undefined): PerfilEspecialidad | null {
  const e = sinAcentos(especialidad);
  if (!e.trim() || /medicina general|medico general|familiar/.test(e)) return null;
  return PERFILES.find(([r]) => r.test(e))?.[1] ?? null;
}
