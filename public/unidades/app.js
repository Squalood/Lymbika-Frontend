const main = document.querySelector('main');
const navItems = [['inicio','Inicio'],['especialidades','Especialidades'],['precios','Precios'],['mi-ruta','Mi ruta']];
const nav = () => navItems.map(([id,label]) => `<a href="#${id}">${label}</a>`).join('');
document.querySelectorAll('nav').forEach(el => el.innerHTML = nav());
const specialty = id => hospital.specialties.find(item => item.id === id);
const href = (id, unit) => '#orientacion/' + id + (unit ? '/' + unit : '');
const link = (url,label,primary=false) => `<a class="${primary?'action':'secondary'}" href="${url}">${label}</a>`;
const choice = (url,label) => `<a class="choice" href="${url}">${label}<b aria-hidden="true">↗</b></a>`;
const row = (url,label,sub='') => `<a class="row" href="${url}"><span><strong>${label}</strong>${sub?'<small>'+sub+'</small>':''}</span><span aria-hidden="true">↗</span></a>`;
const photo = (src,alt,caption='') => `<figure class="photo"><img alt="${alt}" src="${src}" referrerpolicy="no-referrer" onerror="this.hidden=true">${caption?'<figcaption>'+caption+'</figcaption>':''}</figure>`;
const unitRows = () => hospital.specialties.map(item => row('#unidad/'+item.id,item.name,item.lead)).join('');
const page = (title,desc,body,back='#inicio',backText='Inicio') => `<section class="wrap page"><a class="crumb" href="${back}">← ${backText}</a><h1>${title}</h1><p class="intro">${desc}</p>${body}</section>`;
const flowOptions = (list,unit) => list.map(j => choice(href(j.id,unit),j.label)).join('');
const demoNote = 'Utiliza solo las opciones de ejemplo. Esta demo no admite datos personales ni archivos clínicos.';
const isUme = hospital.name==='UME';
const routeKey = isUme?'lymbika-ume-v1':'lymbika-hospital-demo-v1';
let currentRoute = null;
let caseFiles = [];
try { currentRoute = JSON.parse(sessionStorage.getItem(routeKey)); } catch {}
function setRoute(value){
  if(!value || !value.caseKey){
    caseFiles.forEach(entry=>URL.revokeObjectURL(entry.url));
    caseFiles=[];
    if(value)value.caseKey=Date.now().toString(36);
  }
  currentRoute=value;
  try { value ? sessionStorage.setItem(routeKey,JSON.stringify(value)) : sessionStorage.removeItem(routeKey); } catch {}
}
let activeIntent = journeys[0];
function intentPreview(j){
  return `<div><strong>${j.step}</strong><p class="muted small">${j.next}</p></div>${link(href(j.id),'Continuar →',true)}`;
}
function appointment(unit){
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Ciudad_Juarez'}).format(new Date());
  return page('Apartar cita','Elige cuándo te gustaría acudir. El equipo tendría que confirmar el horario contigo.',`<form class="panel" id="appointment"><label class="field">Especialidad<select name="unit" required><option value="">Elige una especialidad</option>${hospital.specialties.map(s=>`<option value="${s.id}" ${unit?.id===s.id?"selected":""}>${s.name}</option>`).join('')}</select></label><p class="muted" id="booking-price" aria-live="polite">${unit?consultationPrice(unit):""}</p><label class="field">Fecha preferida<input type="date" name="day" min="${today}" required></label><label class="field">Turno preferido<select name="shift"><option>Mañana</option><option>Tarde</option><option>Sin preferencia</option></select></label><p class="notice">Demostración. La solicitud se guarda en esta sesión. La agenda del hospital está pendiente de conexión.</p><button class="action">Guardar solicitud de cita</button></form>`);
}
function consultationPrice(item){
  return item.clinical?'Consulta de nefrología + perfil renal · 2,299 MXN. Precio de referencia de Lymbika. Consulta sola y tarifa en esta sede por confirmar.':'Consulta de '+item.name.toLowerCase()+' · Precio por confirmar con coordinación.';
}
function surgeryForm(unit,procedure){
  if(unit&&!unit.procedures.length)return link(href('especialista',unit.id),'Preparar valoración',true);
  if(unit?.clinical)return link(href('especialista',unit.id),'Solicitar consulta de nefrología',true);

  const groups=(unit?[unit]:hospital.specialties.filter(item=>!item.clinical)).map(s=>`<optgroup label="${s.name}">${s.procedures.map((name,i)=>`<option value="${s.id}/${i}" ${name===procedure?'selected':''}>${name}</option>`).join('')}</optgroup>`).join('');
  return `<form class="surgery-form" id="surgery-form"><label class="field"><strong>¿Qué cirugía te indicaron?</strong><select required name="procedure"><option value="">Elige el procedimiento</option>${groups}</select></label><p class="surgery-price" aria-live="polite"></p><div class="toolbar"><button class="action" name="goal" value="costo">Cotizar mi cirugía</button><button class="secondary" name="goal" value="cirugia">Solicitar valoración</button></div></form>`;
}
function wireSurgery(){
  const form=document.querySelector('#surgery-form');
  if(!form)return;
  const selection=()=>{
    const [unit,index]=form.elements.procedure.value.split('/');
    const item=specialty(unit);
    return {item,name:item?.procedures[index]};
  };
  const update=()=>{
    const {name}=selection();

    form.querySelector('.surgery-price').textContent=!name?'':isUme?'Presupuesto y disponibilidad en UME pendientes de confirmación.':name==='Colecistectomía'?'Vesícula · Referencia Lymbika: 3,199 USD. Tarifa hospitalaria por confirmar.':name==='Reparación de hernia'?'Para reparación laparoscópica: referencia Lymbika de 4,099 USD. Tarifa hospitalaria por confirmar.':'Coordinación debe confirmar disponibilidad en Star Médica y presupuesto individual.';
  };
  form.elements.procedure.addEventListener('change',update);
  update();
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const {item,name}=selection();
    if(!name)return;
    const quote=event.submitter?.value!=='cirugia';
    setRoute({jId:quote?'costo':'cirugia',unitId:item.id,topic:name,stage:0,context:quote?'Solicito presupuesto desglosado y opciones de pago disponibles.':'Solicito valoración para revisar mi indicación de cirugía.'});
    location.hash='mi-ruta';
  });
}
const patientTerms = {
  'Colecistectomía':'Cirugía de vesícula',
  'Reparación de hernia':'Cirugía de hernia',
  'Microdiscectomía':'Cirugía de disco de columna',
  'Histerectomía':'Cirugía para retirar la matriz',
  'Miomectomía':'Cirugía de miomas',
  'Apendicectomía laparoscópica':'Cirugía de apéndice',
  'Quistectomía ovárica laparoscópica':'Cirugía de quiste de ovario',
  'Ureteroscopia':'Procedimiento para piedras en el uréter'
};
const normalizeTerm = value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const catalogue = hospital.specialties.filter(s=>!s.clinical).flatMap(s=>s.procedures.map((name,i)=>({
  id:s.id+'/'+i, name, label:patientTerms[name]||name, unit:s.name
})));
function matchingProcedures(query){
  const terms=normalizeTerm(query).split(/\s+/);
  return catalogue.filter(p=>terms.every(t=>normalizeTerm(p.name+' '+p.label+' '+p.unit).includes(t)));
}
function quoteRows(items){
  return items.map(p=>`<button type="button" class="procedure-row" data-pick="${p.id}"><span><strong>${p.label}</strong><small>${p.label===p.name?p.unit:p.name}</small></span><span aria-hidden="true">＋</span></button>`).join('');
}
function quotePage(){
  const examples=['Colecistectomía','Reparación de hernia','Histerectomía'].map(name=>catalogue.find(p=>p.name===name)).filter(Boolean);
  return `<section class="quote-shell"><div class="quote-intro"><span class="kicker">Presupuesto quirúrgico</span><h1>¿Qué cirugía<br>te indicaron?</h1><p>Busca por el nombre que conoces o por el que aparece en tu indicación médica.</p></div><div class="quote-paper"><label for="procedure-search">Buscar cirugía</label><div class="search-box"><span aria-hidden="true">⚲</span><input id="procedure-search" type="search" placeholder="Por ejemplo, vesícula o hernia" autocomplete="off"></div><div id="quote-results"><div class="list-label">Puedes empezar aquí</div>${quoteRows(examples)}</div><button type="button" class="text-btn" id="all-procedures">Ver todos los procedimientos</button><div id="quote-selection" hidden></div></div><a class="quote-help" href="#orientacion/organizar/general-orientacion">Necesito ayuda para elegir</a></section>`;
}
let pendingSearch='';
function wireHomeSearch(){
  const form=document.querySelector('#home-search');
  if(!form)return;
  form.onsubmit=event=>{
    event.preventDefault();
    pendingSearch=form.elements.term.value.trim();
    location.hash='cotizar';
  };
}
function wireQuote(){
  const input=document.querySelector('#procedure-search');
  if(!input)return;
  const results=document.querySelector('#quote-results');
  const detail=document.querySelector('#quote-selection');
  const all=document.querySelector('#all-procedures');
  const initial=results.innerHTML;
  function showResults(){
    detail.hidden=true;
    detail.innerHTML='';
    results.hidden=false;
    all.hidden=false;
  }
  input.addEventListener('input',()=>{
    showResults();
    const items=matchingProcedures(input.value);
    results.innerHTML=input.value.trim()?(items.length?quoteRows(items):'<p>Sin coincidencias. Prueba otro nombre o solicita orientación.</p>'):initial;
  });
  all.addEventListener('click',()=>{
    input.value='';
    showResults();
    results.innerHTML=quoteRows(catalogue);
    all.hidden=true;
    results.querySelector('button')?.focus();
  });
  results.addEventListener('click',event=>{
    const chosen=catalogue.find(p=>p.id===event.target.closest('[data-pick]')?.dataset.pick);
    if(!chosen)return;
    results.hidden=true;
    all.hidden=true;
    detail.hidden=false;
    input.value=chosen.label;
    detail.innerHTML=`<p class="list-label">${chosen.unit}</p><h2 tabindex="-1">${chosen.label}</h2><p>${chosen.label===chosen.name?'':chosen.name}</p>${surgeryForm(specialty(chosen.id.split('/')[0]),chosen.name)}<button class="text-btn" type="button" id="change-procedure">Cambiar procedimiento</button>`;
    detail.querySelector('.field').hidden=true;
    detail.querySelector('.action').textContent='Preparar mi presupuesto';
    detail.querySelector('h2').focus();
    wireSurgery();
    detail.querySelector('#change-procedure').onclick=()=>{
      input.value='';
      showResults();
      results.innerHTML=initial;
      input.focus();
    };
  });
  if(pendingSearch){
    input.value=pendingSearch;
    pendingSearch='';
    input.dispatchEvent(new Event('input'));
    const matches=results.querySelectorAll('[data-pick]');
    if(matches.length===1)matches[0].click();
    else input.focus();
  }
}
function costs(){
  if(isUme)return page('Consultas y presupuestos','Las tarifas de esta sede están pendientes de validación.',hospital.specialties.map(s=>row('#apartar/'+s.id,s.name,'Preparar valoración')).join('')+link('#cotizar','Explorar procedimientos',true));
  return page('Precios y cotizaciones','Referencias de Lymbika en dólares estadounidenses. El equipo debe confirmar la tarifa de Star Médica y lo que incluye antes de programar.',`<section class="panel"><h2>Consultas por especialidad</h2><div class="rows">${hospital.specialties.map(item=>row(href('especialista',item.id),item.name,consultationPrice(item))).join('')}</div></section><section class="panel"><h2>Cirugía general</h2><div class="price-row">Cirugía de vesícula <strong>3,199 USD</strong></div><div class="price-row">Reparación laparoscópica de hernia <strong>4,099 USD</strong></div><p>Para consultas y otros procedimientos, el precio se confirma por especialidad.</p>${surgeryForm()}</section>`);
}
function insurance(){
  const options=hospital.specialties.filter(item=>!item.clinical).map(item=>`<optgroup label="${item.name}">${item.procedures.map((name,index)=>`<option value="${item.id}/${index}">${name}</option>`).join('')}</optgroup>`).join('');
  return page('Quiero usar mi seguro','Comparte lo que tengas. Puedes pedir que coordinación revise tu caso y seguir la respuesta por escrito aquí.',`<form class="panel prep-wrap" id="insurance"><div class="upload-box"><label for="policy-file">Si tienes tu póliza o tarjeta, súbela aquí</label><input id="policy-file" type="file" name="policy" accept=".pdf,.jpg,.jpeg,.png"><small>Demo privada. Usa solo un archivo ficticio, de hasta 10 MB. Se elimina al recargar.</small><button class="text-btn" type="button" id="policy-sample">Usar una póliza de ejemplo</button><span role="status" id="policy-status"></span></div><details><summary>Agregar contexto (opcional)</summary><label class="field">Procedimiento<select name="procedure"><option value="">Por definir</option>${options}</select></label><label class="field">País de la póliza<select name="country"><option>Por confirmar</option><option>México</option><option>Estados Unidos</option><option>Otro país</option></select></label></details><small>Prueba el envío y la recepción en una bandeja simulada, incluso sin adjuntar documentos.</small><button class="action">Solicitar revisión por escrito</button></form>`);

}
function home(){
  const choices = items => items.map(j=>`<button type="button" class="choice" data-intent="${j.id}" aria-pressed="${j===activeIntent}">${j.label}<b aria-hidden="true">›</b></button>`).join('');
  return `<section class="editorial"><div class="wrap editorial-grid"><div class="editorial-copy"><span class="kicker">Unidad Digital de Especialidades</span><h1>Tu cirugía,<br><em>paso a paso.</em></h1><p>Encuentra tu procedimiento y prepara un presupuesto con el equipo de coordinación.</p><form id="home-search" class="home-search"><label for="home-procedure">¿Qué cirugía te indicaron?</label><div><input type="search" id="home-procedure" name="term" placeholder="${isUme?'Escribe columna, hernia o vesícula…':'Escribe vesícula, hernia, cesárea…'}" autocomplete="off"><button class="action">Buscar</button></div></form><div class="hero-actions"><a href="#seguro">Usar mi seguro</a><a href="#apartar">Agendar consulta</a></div></div><figure class="operating"><img src="${assets.team}" alt="Equipo quirúrgico durante una intervención">${isUme?'<figcaption>Imagen ilustrativa</figcaption>':''}</figure></div></section>
  <section class="wrap access-strip" aria-label="Otros accesos"><a href="#cotizar">Explorar cirugías</a><a href="#precios">Consultar precios</a><a href="#mi-ruta">Continuar mi atención</a></section>
  <section class="wrap clinic-index"><div><span class="eyebrow">Atención especializada</span><h2>Especialidades</h2></div><div class="clinic-links">${hospital.specialties.map(item=>row('#unidad/'+item.id,item.name)).join('')}</div></section>
  <section class="wrap guide-area"><details><summary>Necesito orientación</summary><div class="choice-grid">${choices(journeys)}${choice('#orientacion/organizar/general-orientacion','Necesito ayuda de una persona')}</div><div class="intent-preview" id="intent-preview" aria-live="polite">${intentPreview(activeIntent)}</div></details><button class="listen" type="button" data-access="voice">Escuchar opciones</button><span role="status" id="voice-status"></span></section>`;

}
function unit(item){
  return page(item.name,item.lead,`<div class="split"><div class="stack"><section class="panel"><h2>¿Qué quieres consultar?</h2><div class="rows">${[...item.topics,...item.procedures].map((topic,index)=>row('#tema/'+item.id+'/'+index,topic,index<item.topics.length?'Motivo de valoración':'Procedimiento')).join('')}</div></section><section class="panel"><span class="eyebrow">Equipo de atención</span>${row('#perfil/'+item.id,item.doctor || 'Perfil de especialidad',item.doctor?'Profesional de la red Lymbika · Participación por validar':'Profesional por confirmar')}</section></div><aside class="panel"><span class="eyebrow">Orientación guiada</span><h2>Inicia tu atención</h2><p>${consultationPrice(item)}</p>${surgeryForm(item)}<div class="option-list">${link('#apartar/'+item.id,'Apartar cita')}<details><summary>Otras opciones de atención</summary>${flowOptions(journeys,item.id)}</details></div></aside></div>`,'#especialidades','Especialidades');
}
function profile(item){
  return page(item.doctor||'Perfil de especialidad',item.name,`<div class="split"><section class="panel"><span class="eyebrow">Ficha de presentación</span><h2>Áreas de atención</h2><p>${item.lead}</p><p>${item.topics.join(' · ')}</p><details><summary>Procedimientos para consultar</summary><p>${item.procedures.join(' · ')}</p></details><details><summary>Experiencia y credenciales</summary><p>Pendientes de validación para esta unidad digital.</p></details><details><summary>Agenda y sede de valoración</summary><p>Coordinación confirmaría agenda, profesional y sede para cada caso.</p></details></section><aside class="panel"><h2>Solicita una valoración</h2><p>${consultationPrice(item)}</p><p>Revisa qué información preparar y cómo continuaría tu solicitud.</p>${link(href('especialista',item.id),'Probar solicitud de valoración',true)}</aside></div>`,'#unidad/'+item.id,item.name);
}
function library(){
  return page('Biblioteca de atención','Conoce los temas que puedes llevar a una valoración y prepara tus preguntas.',`<div class="stack">${hospital.specialties.map(item=>`<section class="panel"><h2>${item.name}</h2><div class="rows">${[...item.topics,...item.procedures].map((topic,index)=>row('#tema/'+item.id+'/'+index,topic,index<item.topics.length?'Motivo de valoración':'Procedimiento')).join('')}</div></section>`).join('')}</div>`);
}
function topicDetail(item,index){
  const name=[...item.topics,...item.procedures][index];
  if (!name) return library();
  const procedure=index>=item.topics.length;
  return page(name,education[name]||item.lead,`<div class="split"><section class="panel"><h2>Prepara tu valoración</h2><p>${item.prep}</p><details open><summary>Qué puedes preguntar</summary><p>¿Qué hallazgos importan en mi caso? ¿Qué alternativas existen y qué beneficios, riesgos y seguimiento tiene cada una?</p></details><details><summary>Cómo se organiza la atención</summary><p>Tras la valoración, el equipo tratante define si hacen falta otros estudios. Si hay indicación de cirugía, coordinación puede revisar requisitos, presupuesto y seguimiento.</p></details><p class="small muted">Contenido educativo. La valoración médica orienta las decisiones de cada caso. <a href="${item.source}" target="_blank" rel="noopener noreferrer">Lectura relacionada en MedlinePlus ↗</a></p></section><aside class="panel"><h2>Elige el siguiente paso</h2>${procedure?surgeryForm(item,name):''}<div class="option-list">${flowOptions(journeys.filter(j=>[procedure?'cirugia':'diagnostico','opinion',procedure?'costo':'estudios'].includes(j.id)),item.id)}</div></aside></div>`,'#unidad/'+item.id,item.name);
}
function orient(j,item,selected){
  const general=selected==='general-orientacion';
  const title=item?.name || 'Orientación general';
  const options= hospital.specialties.map(s=>choice(href(j.id,s.id),s.name)).join('')+choice(href(j.id,'general-orientacion'),'Ayúdame a elegir');
  const questions={
    sintomas:['Quiero orientación para una valoración','Quiero saber con quién hablar'],
    especialista:['Primera valoración','Consulta de seguimiento'],
    diagnostico:['Tengo un informe de diagnóstico','Solo tengo la explicación de mi médico'],
    estudios:['Tengo imágenes e informe','Tengo solo el informe','Necesito organizar un estudio indicado'],
    opinion:['Tengo una indicación escrita','Quiero preparar preguntas para otra valoración'],
    cirugia:['Tengo una indicación escrita','Necesito confirmar los siguientes pasos'],
    costo:['Ya conozco el procedimiento','También quiero consultar opciones de pago'],
    organizar:['Estudios o agenda','Trámites o preparación','Seguimiento después de la cirugía','Dudas administrativas']
  };
  return page('Asistente de orientación','Conversación de demostración con respuestas guiadas. Para una emergencia, llama al 911 en México.',`<div class="split"><section class="panel"><div class="dialogue"><div class="message mine">${j.label}</div><div class="message">${j.question}</div>${item||general?`<div class="message mine">${title}</div><div class="message">¿Qué opción describe mejor lo que necesitas?</div>`:''}</div>
  ${item||general?`<form id="route-form"><label class="field"><strong>Tu situación</strong><select name="context"><option value="">Lo indicaré después</option>${questions[j.id].map((q,i)=>`<option value="${i}">${q}</option>`).join('')}</select></label>${item&&['diagnostico','opinion','cirugia','costo'].includes(j.id)?`<label class="field">Tema de ejemplo<select name="topic"><option value="">Sin especificar</option>${(j.id==='cirugia'||j.id==='costo'?item.procedures:item.topics).map(v=>`<option>${v}</option>`).join('')}</select></label>`:''}<button class="action">Preparar mi ruta</button></form><div class="toolbar">${link(href(j.id),'Cambiar especialidad')}</div>`:`<div class="option-list">${options}</div>`}<div class="notice">${demoNote}</div></section><aside class="panel"><span class="eyebrow">Tu siguiente paso</span><h2>${j.step}</h2><p>${j.next}</p>${j.id==='estudios'?'<div class="notice">Compartir estudios requerirá un canal seguro habilitado por el equipo. Puedes simular qué documentación tendrías disponible.</div>':''}${item?link('#unidad/'+item.id,'Explorar '+item.name):''}</aside></div>`,item?'#unidad/'+item.id:'#inicio',item?item.name:'Inicio');
}
const caseActions=['Solicitar revisión de estudios','Pedir presupuesto','Coordinar cita','Revisar seguro'];
function preparationSteps(route){
  const surgical=['costo','cirugia','opinion'].includes(route.jId);
  const study={key:'estudio',title:'¿Ya tienes estudios?',copy:'Si tienes imágenes o un informe, puedes adjuntarlos aquí. También puedes seguir con lo que tienes hoy.'};
  const order={key:'indicacion',title:surgical?'¿Tienes la indicación de tu médico?':'¿Tienes una orden o nota de consulta?',copy:'Puedes agregarla a la misma carpeta para tenerla a mano junto con tus estudios.'};
  if(route.insurance)return [{key:'seguro',title:'¿Tienes el resumen de tu cobertura?',copy:'Puedes agregar una versión ficticia para preparar las preguntas que harías a tu aseguradora.'},order];
  return surgical?[study,order]:[study];
}
function insuranceReceipt(){
  if(!currentRoute.insuranceInbox)return '';
  const taken=currentRoute.insuranceInbox==='assigned';
  return `<section class="panel"><span class="eyebrow">Revisión de seguro · Demo</span><h2>${taken?'Coordinación tomó tu caso':'Tu caso está en la bandeja de coordinación'}</h2><p>${taken?'El siguiente paso sería revisar tus documentos y responder aquí qué información falta.':'Puedes seguir aquí la revisión por escrito. La cobertura y el importe a tu cargo quedan por confirmar.'}</p><details><summary>Ver cómo lo recibe el equipo (demo)</summary><p>${currentRoute.context} · ${caseFiles.length} documento(s) en la carpeta · Respuesta en el portal.</p>${taken?'<strong>Asignado a coordinación de ejemplo</strong>':'<button class="secondary" type="button" data-act="takeInsurance">Tomar este caso de ejemplo</button>'}</details></section>`;
}
function myRoute(){
  if(!currentRoute)return page('Mi ruta','Aquí puedes preparar tu atención.',`<section class="panel"><h2>¿Cómo quieres empezar?</h2><div class="toolbar">${link('#inicio','Elegir mi situación',true)}<button class="secondary" data-act="sample">Cargar caso ficticio</button></div></section>`);
  if(!currentRoute.caseKey)setRoute({...currentRoute});
  const steps=preparationSteps(currentRoute);
  const pos=Math.max(0,Math.min(currentRoute.prepIndex||0,steps.length));
  const step=steps[pos];
  const item=specialty(currentRoute.unitId);
  const stage=currentRoute.stage||0;
  const request=currentRoute.insurance?'Revisar seguro':currentRoute.booking?'Coordinar cita':currentRoute.jId==='costo'?'Pedir presupuesto':currentRoute.jId==='estudios'&&caseFiles.length?'Solicitar revisión de estudios':'Coordinar cita';
  const submitted=currentRoute.requests?.includes(request);
  const subject=patientTerms[currentRoute.topic]||currentRoute.topic||item?.name||'Orientación general';
  return page('Mi ruta',subject,`<div class="prep-wrap">${insuranceReceipt()}<section class="panel prep-panel"><span class="eyebrow">${step?'Prepara tu carpeta · '+(pos+1)+' de '+steps.length:'Tu carpeta de atención'}</span>${step?`<h2>${step.title}</h2><p>${step.copy}</p><div class="upload-box"><label for="case-files">Adjuntar archivo de ejemplo</label><input type="file" id="case-files" multiple accept=".pdf,.png,.jpg,.jpeg"><small>Solo archivos ficticios. PDF, JPG o PNG de hasta 10 MB. Se eliminan al recargar o cerrar.</small><button type="button" class="text-btn" id="use-sample">Probar con un documento ficticio</button></div><div id="file-list"></div><p id="file-feedback" role="status"></p><div class="toolbar"><button class="action" id="prep-next">Continuar sin adjuntar</button></div>`:`<h2>${submitted?'Solicitud preparada':request==='Pedir presupuesto'?'Tu presupuesto es el siguiente paso':'Elige tu siguiente paso'}</h2><p>${submitted?'El resumen queda disponible en esta sesión. En esta demo no se envía al equipo.':'Tu selección ya está en el resumen. Puedes preparar tu solicitud con los documentos que tengas.'}</p><div class="folder-summary"><strong>${subject}</strong><p>${item?.name||'Orientación general'}</p><div id="file-list"></div></div>${submitted?'':`<button class="action" id="send-prep">${request}</button>`}<details><summary>Otras gestiones</summary><div class="toolbar">${caseActions.filter(t=>t!==request&&(t!==caseActions[0]||caseFiles.length)).map(t=>`<button class="secondary" data-request="${t}">${t}</button>`).join('')}</div></details>${(currentRoute.requests||[]).filter(t=>caseActions.includes(t)).map(t=>`<p>${t} · Solicitud de ejemplo preparada</p>`).join('')}`}${pos>0?'<button class="text-btn" id="prep-back">Volver al paso anterior</button>':''}</section><details class="panel"><summary>Ver recorrido de atención</summary><p class="eyebrow">Etapa actual · ${stage+1} de ${stages.length}</p><h3>${stages[stage][0]}</h3><p>${stages[stage][1]}</p>${stage===1&&!isUme?'<p>Para una visita presencial, confirma con coordinación el consultorio 631.</p>':''}<p>${currentRoute.context||''}</p><div class="toolbar">${stage<stages.length-1?'<button class="secondary" data-act="advance">Explorar siguiente etapa</button>':''}${stage?'<button class="secondary" data-act="previous">Etapa anterior</button>':''}<button class="text-btn" data-act="clear">Reiniciar demo</button></div></details></div>`);
}
function wireCaseDesk(){
  const list=document.querySelector('#file-list');
  if(!list)return;
  const steps=preparationSteps(currentRoute);
  const index=currentRoute.prepIndex||0,step=steps[index];
  const next=document.querySelector('#prep-next');
  const draw=()=>{
    const files=caseFiles.filter(f=>!step||f.key===step.key);
    list.replaceChildren();
    files.forEach(entry=>{
      const row=document.createElement('div');row.className='row';
      const label=document.createElement('a');label.textContent=entry.file.name;label.href=entry.url;label.download=entry.file.name;
      const remove=document.createElement('button');remove.className='text-btn';remove.textContent='Quitar';
      remove.onclick=()=>{URL.revokeObjectURL(entry.url);caseFiles.splice(caseFiles.indexOf(entry),1);if(step)draw();else render();};
      row.append(label,remove);list.append(row);
    });
    if(next)next.textContent=files.length?'Continuar con mi documento':'Continuar sin adjuntar';
    if(!step&&files.length){const note=document.createElement('p');note.textContent='Ya reuniste '+files.length+(files.length===1?' documento. Lo puedes usar':' documentos. Los puedes usar')+' para las gestiones de esta sesión sin volver a subirlos.';list.append(note);}
    if(!step&&!files.length)list.textContent='Puedes continuar sin documentos.';
  };
  draw();
  const move=offset=>{setRoute({...currentRoute,prepIndex:index+offset});render();main.focus({preventScroll:true});window.scrollTo({top:0});};
  if(next)next.onclick=()=>move(1);
  const back=document.querySelector('#prep-back');
  if(back)back.onclick=()=>move(-1);
  const picker=document.querySelector('#case-files');
  if(picker){
    const feedback=document.querySelector('#file-feedback');
    const add=files=>{
      let skipped=0;
      for(const file of files){
        if(caseFiles.length>=10||caseFiles.some(f=>f.key===step.key&&f.file.name===file.name&&f.file.size===file.size)){skipped++;continue;}
        caseFiles.push({key:step.key,file,url:URL.createObjectURL(file)});
      }
      draw();feedback.textContent=skipped?'La carpeta admite diez archivos y evita duplicados en el mismo paso.':'Listo. El documento queda en tu carpeta para la siguiente gestión.';
    };
    picker.onchange=()=>{const files=Array.from(picker.files);const valid=files.filter(f=>/\.(pdf|jpe?g|png)$/i.test(f.name)&&f.size<=10485760);if(valid.length)add(valid);if(valid.length<files.length)feedback.textContent='Algunos archivos no cumplen el formato o el tamaño permitido.';picker.value='';};
    document.querySelector('#use-sample').onclick=()=>add([new File(['Documento ficticio para demostración.'],step.key+'-de-ejemplo.txt',{type:'text/plain'})]);
  }
  const register=t=>{if(!caseActions.includes(t))return;setRoute({...currentRoute,requests:[...new Set([...(currentRoute.requests||[]),t])]});render();};
  const send=document.querySelector('#send-prep');
  if(send)send.onclick=()=>register(send.textContent);
  document.querySelectorAll('[data-request]').forEach(button=>button.onclick=()=>register(button.dataset.request));
}
function render(){
  const [view, id, key]=(location.hash.slice(1)||'inicio').split('/');
  const item=specialty(id);
  const j=journeys.find(x=>x.id===id);
  const builders={
    seguro:insurance, cotizar:quotePage, inicio:home, precios:costs, apartar:()=>appointment(item),
    especialidades:()=>page('Especialidades','Elige la unidad que quieres explorar. Cada una tiene su equipo de atención, biblioteca y recorridos.',`<div class="rows">${unitRows()}</div>`),
    biblioteca:library,
    unidad:()=>item?unit(item):home(),
    perfil:()=>item?profile(item):home(),
    tema:()=>item?topicDetail(item,Number(key)):library(),
    orientacion:()=>j?orient(j,specialty(key),key):home(),
    'mi-ruta':myRoute
  };
  main.innerHTML=(builders[view]||home)();
  const section=['unidad','perfil','tema','biblioteca'].includes(view)?'especialidades':view;
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+section?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  wireHomeSearch();
  wireQuote();
  wireCaseDesk();
  wireSurgery();
  const insuranceForm=document.querySelector('#insurance');
  if(insuranceForm){
    let sample=false;
    const status=document.querySelector('#policy-status');
    const input=insuranceForm.elements.policy;
    document.querySelector('#policy-sample').onclick=()=>{input.value='';sample=true;status.textContent='Póliza ficticia lista para adjuntar.';};
    input.onchange=()=>{sample=false;status.textContent='';};
    insuranceForm.onsubmit=e=>{
      e.preventDefault();
      const file=sample?new File(['Póliza ficticia para presentación'], 'poliza-de-ejemplo.txt',{type:'text/plain'}):input.files[0];
      if(file&&!sample&&(!/\.(pdf|jpe?g|png)$/i.test(file.name)||file.size>10485760)){status.textContent='Elige un PDF, JPG o PNG de hasta 10 MB.';return;}
      const [unit,index]=insuranceForm.elements.procedure.value.split('/');
      const name=specialty(unit)?.procedures[index];
      const previous=currentRoute||{};
      setRoute({...previous,jId:'costo',unitId:unit||previous.unitId,topic:name||previous.topic,stage:0,insurance:true,insuranceInbox:'pending',prepIndex:2,requests:[...new Set([...(previous.requests||[]),'Revisar seguro'])],context:'Revisión por escrito · Póliza: '+insuranceForm.elements.country.value});
      if(file)caseFiles.push({key:'seguro',file,url:URL.createObjectURL(file)});
      location.hash='mi-ruta';
    };
  }
  const booking=document.querySelector('#appointment');
  if(booking) booking.elements.unit.addEventListener('change',()=>{
    const item=specialty(booking.elements.unit.value);
    document.querySelector('#booking-price').textContent=item?consultationPrice(item):'';
  });
  if(booking) booking.addEventListener('submit',event=>{
    event.preventDefault();
    const values=new FormData(booking);
    const day=new Date(values.get('day')+'T12:00:00').toLocaleDateString('es-MX',{dateStyle:'long'});
    setRoute({jId:'especialista',unitId:values.get('unit'),context:'Solicitud de cita para el '+day+' · '+values.get('shift')+' · Pendiente de confirmación (demo).',stage:0,booking:true});
    location.hash='mi-ruta';
  });
  const form=document.querySelector('#route-form');
  if (form) form.addEventListener('submit',event=>{
    event.preventDefault();
    const select=form.elements.context;
    setRoute({jId:id,unitId:key,context:select.options[select.selectedIndex].text,topic:form.elements.topic?.value,stage:0});
    location.hash='mi-ruta';
  });
  document.title=(main.querySelector('h1')?.textContent||'Inicio')+' | '+hospital.name+' · Lymbika';
}
main.addEventListener('click',event=>{
  const access=event.target.closest('[data-access]');
  if(access){
    if(window.speechSynthesis){
      window.speechSynthesis.cancel();
      const speech=new SpeechSynthesisUtterance('¿Qué necesitas atender hoy? Elige Cotizar mi cirugía, Revisar mi seguro o Agendar con un especialista. También puedes elegir Apartar cita, Tengo síntomas, Busco un especialista, Ver precios o Necesito ayuda de una persona. Para repetir, vuelve a tocar Escuchar opciones.');
      speech.lang='es-MX';speech.rate=.85;window.speechSynthesis.speak(speech);
    }else{document.querySelector('#voice-status').textContent='Este navegador no tiene lectura en voz alta.';}
    return;
  }
  const intent=event.target.closest('[data-intent]');
  if(intent){
    activeIntent=journeys.find(j=>j.id===intent.dataset.intent);
    main.querySelectorAll('[data-intent]').forEach(button=>button.setAttribute('aria-pressed',String(button===intent)));
    main.querySelector('#intent-preview').innerHTML=intentPreview(activeIntent);
    return;
  }
  const target=event.target.closest('[data-act]');
  if(!target)return;
  const actions={
    takeInsurance:()=>setRoute({...currentRoute,insuranceInbox:'assigned'}),
    sample:()=>setRoute({jId:'cirugia',unitId:'general',context:'Caso ficticio con indicación escrita',topic:'Colecistectomía',stage:0}),
    clear:()=>setRoute(null),
    advance:()=>setRoute({...currentRoute,stage:Math.min(currentRoute.stage+1,stages.length-1)}),
    previous:()=>setRoute({...currentRoute,stage:Math.max(currentRoute.stage-1,0)})
  };
  actions[target.dataset.act]();
  render();
  main.focus({preventScroll:true});
});
window.addEventListener('hashchange',()=>{render();window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});});
render();
