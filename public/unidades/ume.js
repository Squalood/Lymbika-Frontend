hospital.name='UME';
hospital.location='';
hospital.specialties=[
  specialtyById('columna'),
  {id:'ortopedia', name:'Ortopedia', lead:'Prepara una valoración de lesiones o molestias articulares.', topics:['Valoración ortopédica'], procedures:[], prep:'Si tienes estudios o una indicación previa, puedes preparar una copia para la valoración.', source:'https://medlineplus.gov/spanish/jointdisorders.html'},
  specialtyById('general')
];
function specialtyById(id){return hospital.specialties.find(s=>s.id===id);}
