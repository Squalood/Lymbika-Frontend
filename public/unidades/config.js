const hospital = {
  name: 'Star Médica', city: 'Ciudad Juárez', location: 'Consultorio 631',
  template: 'hospital-unit', coordinator: 'Lymbika',
  specialties: [
    {id:'nefrologia', name:'Nefrología', clinical:true, lead:'Consulta de salud renal, revisión de estudios y seguimiento de diálisis.', doctor:'Dra. Ana Karen Ramírez Iracheta', topics:['Enfermedad renal crónica','Revisión del perfil renal'], procedures:['Hemodiálisis'], prep:'Lleva tus análisis de sangre y orina, estudios previos y lista de medicamentos, si los tienes.', source:'https://medlineplus.gov/spanish/kidneydiseases.html'},
    {id:'columna', name:'Neurocirugía y columna', lead:'Valoración de columna, revisión de estudios y segunda opinión.', doctor:'Dr. José Orlando Guinto', topics:['Hernia discal','Ciática','Estenosis lumbar'], procedures:['Microdiscectomía','Descompresión lumbar'], prep:'Imágenes e informes de columna, si ya los tienes.', source:'https://medlineplus.gov/spanish/herniateddisk.html'},
    {id:'ginecologia', name:'Ginecología y obstetricia', lead:'Valoración ginecológica, atención obstétrica y revisión de indicaciones quirúrgicas.', doctor:'Dra. Cecilia Torres Veloz', topics:['Miomas uterinos','Sangrado uterino anormal','Atención obstétrica'], procedures:['Miomectomía','Histerectomía','Cesárea','Quistectomía ovárica laparoscópica','Ligadura de trompas','Legrado uterino','Conización cervical'], prep:'Informes previos o ultrasonidos, si ya los tienes.', source:'https://medlineplus.gov/spanish/uterinefibroids.html'},
    {id:'general', name:'Cirugía general', lead:'Valoración de hernias, vesícula y procedimientos abdominales.', topics:['Hernia inguinal','Hernia umbilical','Cálculos biliares'], procedures:['Reparación de hernia','Colecistectomía','Apendicectomía laparoscópica'], prep:'El informe de imagen y la indicación escrita, si están disponibles.', source:'https://medlineplus.gov/spanish/gallstones.html'},
    {id:'pediatrica', name:'Cirugía pediátrica', lead:'Orientación para madres, padres y tutores que buscan una valoración quirúrgica infantil.', topics:['Hernia inguinal infantil','Hidrocele infantil','Testículo no descendido'], procedures:['Reparación de hernia pediátrica','Orquidopexia'], prep:'Informes previos y preguntas del familiar o tutor.', source:'https://medlineplus.gov/spanish/ency/article/000973.htm'},
    {id:'urologia', name:'Urología', lead:'Valoración de vías urinarias, próstata y procedimientos urológicos.', topics:['Cálculos urinarios','Crecimiento prostático','Síntomas urinarios'], procedures:['Ureteroscopia','Vasectomía'], prep:'Informes de imagen o laboratorio que ya tengas.', source:'https://medlineplus.gov/spanish/kidneystones.html'}
  ]
};
const journeys = [
  {id:'sintomas', label:'Tengo síntomas', question:'¿Qué área quieres explorar? Si tienes dudas, elige orientación general.', step:'Orientación inicial', next:'Revisar con coordinación qué tipo de atención corresponde.'},
  {id:'especialista', label:'Busco un especialista', question:'¿En qué especialidad quieres una valoración?', step:'Valoración especializada', next:'Consultar con coordinación quién puede revisar el caso y cómo confirmar agenda.'},
  {id:'diagnostico', label:'Ya tengo un diagnóstico', question:'¿En qué especialidad te gustaría revisar el diagnóstico que te dieron?', step:'Revisión de diagnóstico', next:'Preparar el informe previo y las preguntas para la valoración.'},
  {id:'estudios', label:'Tengo estudios médicos', question:'¿Con qué especialidad quieres revisar tus estudios?', step:'Preparación de estudios', next:'Confirmar con coordinación cómo se compartirían los estudios mediante un canal autorizado.'},
  {id:'opinion', label:'Busco una segunda opinión', question:'¿Qué especialidad quieres que revise tu caso?', step:'Segunda opinión', next:'Reunir la indicación previa, informes disponibles y preguntas sobre alternativas.'},
  {id:'cirugia', label:'Me indicaron una cirugía', question:'¿A qué especialidad corresponde la indicación?', step:'Coordinación quirúrgica', next:'Revisar la indicación médica, documentación y requisitos con el equipo.'},
  {id:'costo', label:'Quiero cotizar un procedimiento', question:'¿Con qué especialidad está relacionado el procedimiento?', step:'Solicitud de presupuesto', next:'Confirmar procedimiento y alcance antes de preparar una cotización. El financiamiento se consulta según disponibilidad.'},
  {id:'organizar', label:'Necesito organizar mi atención', question:'¿Con qué especialidad deseas coordinar tu atención?', step:'Continuidad asistencial', next:'Revisar pendientes de estudios, citas, trámites o seguimiento con coordinación.'}
];
const stages = [
  ['Solicitud preparada','Se registra el motivo y la especialidad para una futura revisión humana.'],
  ['Valoración y estudios','El equipo confirma agenda y el médico define los estudios que correspondan.'],
  ['Plan de atención','El especialista revisa alternativas. Si procede, coordinación prepara cotización y revisa opciones de pago.'],
  ['Programación y preparación','Si se confirma el procedimiento, coordinación valida requisitos y programación hospitalaria.'],
  ['Seguimiento','El equipo tratante define el plan de seguimiento y el canal de contacto.']
];
const education = {
  'Quistectomía ovárica laparoscópica':'Extracción de un quiste del ovario mediante laparoscopia.',
  'Ligadura de trompas':'Procedimiento de anticoncepción permanente. En consulta se revisan alternativas y consentimiento.',
  'Legrado uterino':'Procedimiento para obtener o retirar tejido del interior del útero según la indicación médica.',
  'Conización cervical':'Extracción de una porción del cuello uterino para su estudio.',
  'Apendicectomía laparoscópica':'Extracción del apéndice mediante laparoscopia. Si sospechas apendicitis, acude a urgencias de inmediato.',

  'Enfermedad renal crónica':'En consulta puedes revisar tu diagnóstico, tus análisis anteriores y el plan de seguimiento con nefrología.',
  'Revisión del perfil renal':'La especialista revisa contigo el informe del laboratorio y explica cómo se relaciona con tus antecedentes.',
  'Hemodiálisis':'Si ya recibes hemodiálisis o tienes una indicación médica, puedes consultar con el equipo los requisitos para coordinar tu atención.',
  'Hernia discal':'Un disco entre las vértebras puede desplazarse e irritar un nervio. La valoración relaciona los hallazgos de imagen con los síntomas y la exploración.',
  'Ciática':'Es dolor que sigue el trayecto del nervio ciático y puede bajar por la pierna. En la consulta se busca identificar la causa.',
  'Estenosis lumbar':'Es el estrechamiento del espacio disponible para los nervios en la zona lumbar. El especialista revisa qué hallazgos explican los síntomas.',
  'Microdiscectomía':'Cirugía que retira la porción del disco que comprime un nervio. En valoración se analiza si la indicación y la técnica corresponden al caso.',
  'Descompresión lumbar':'Agrupa procedimientos que buscan liberar espacio para los nervios de la zona lumbar. La técnica depende de la causa de la compresión.',
  'Miomas uterinos':'Son crecimientos generalmente benignos del útero. La valoración toma en cuenta síntomas, localización y planes reproductivos.',
  'Sangrado uterino anormal':'Es un cambio en la cantidad, duración o momento habitual del sangrado. La evaluación busca aclarar su origen.',
  'Atención obstétrica':'La valoración permite revisar dudas sobre la evolución del embarazo y planificar la atención con el equipo tratante.',
  'Miomectomía':'Cirugía para retirar miomas conservando el útero. El equipo explica el abordaje y la recuperación según el caso.',
  'Histerectomía':'Cirugía para extirpar el útero. La valoración revisa el motivo, las alternativas y el alcance del procedimiento.',
  'Cesárea':'Nacimiento mediante una cirugía abdominal y uterina. El equipo obstétrico explica su indicación y preparación.',
  'Hernia inguinal':'Una parte del contenido abdominal sobresale por una zona débil de la ingle. La valoración permite revisar opciones.',
  'Hernia umbilical':'Es una protrusión a través del área del ombligo. El plan depende de la exploración y el contexto de cada persona.',
  'Cálculos biliares':'Son depósitos sólidos que se forman en la vesícula. Su relevancia se interpreta junto con los síntomas y estudios.',
  'Reparación de hernia':'Cirugía para corregir el defecto de la pared abdominal. El abordaje se define con base en el sitio y el caso.',
  'Colecistectomía':'Cirugía para retirar la vesícula biliar. El equipo revisa la indicación y cómo se organizaría la atención.',
  'Hernia inguinal infantil':'Es una protrusión en la ingle que puede requerir valoración por cirugía pediátrica.',
  'Hidrocele infantil':'Es una acumulación de líquido alrededor del testículo. El equipo pediátrico valora su evolución.',
  'Testículo no descendido':'Se refiere a un testículo que no ha llegado al escroto. La valoración pediátrica permite revisar el diagnóstico y seguimiento.',
  'Reparación de hernia pediátrica':'Procedimiento para corregir una hernia en un menor. La familia puede revisar con el equipo los requisitos y la recuperación.',
  'Orquidopexia':'Cirugía que coloca y fija el testículo en el escroto. El equipo revisa el plan y el seguimiento con la familia.',
  'Cálculos urinarios':'Son depósitos sólidos del aparato urinario. En la valoración se revisan su tamaño, localización y síntomas.',
  'Crecimiento prostático':'El aumento de tamaño de la próstata puede afectar el flujo de orina. El especialista revisa otras posibles causas de los síntomas.',
  'Síntomas urinarios':'Cambios como orinar con mayor frecuencia o dificultad pueden tener distintos orígenes. La consulta ayuda a identificar qué revisar.',
  'Ureteroscopia':'Procedimiento que usa un instrumento delgado para explorar el uréter y, en algunos casos, tratar un cálculo.',
  'Vasectomía':'Procedimiento anticonceptivo que se considera permanente. La consulta permite revisar el consentimiento, las alternativas y el seguimiento.'
};
