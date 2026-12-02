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
  const sel=leerSeleccion();
  if(!unit&&sel?.unitId)unit=specialty(sel.unitId);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Ciudad_Juarez'}).format(new Date());
  return page('Apartar cita','Elige cuándo te gustaría acudir. El equipo tendría que confirmar el horario contigo.',`<form class="panel" id="appointment">${sel?`<div class="folder-summary"><span class="eyebrow">Valoración para</span><strong>${escapar(sel.paciente)}</strong><p>${escapar(describirSeleccion(sel))}</p></div>`:''}<label class="field">Especialidad<select name="unit" required><option value="">Elige una especialidad</option>${hospital.specialties.map(s=>`<option value="${s.id}" ${unit?.id===s.id?"selected":""}>${s.name}</option>`).join('')}</select></label><p class="muted" id="booking-price" aria-live="polite">${unit?consultationPrice(unit):""}</p><label class="field">Fecha preferida<input type="date" name="day" min="${today}" required></label><label class="field">Turno preferido<select name="shift"><option>Mañana</option><option>Tarde</option><option>Sin preferencia</option></select></label><p class="notice">Demostración. La solicitud se guarda en esta sesión. La agenda del hospital está pendiente de conexión.</p><button class="action">Guardar solicitud de cita</button></form>`);
}
function consultationPrice(item){
  return item.clinical?'Consulta de nefrología + perfil renal · 2,299 MXN. Precio de referencia de Lymbika. Consulta sola y tarifa en esta sede por confirmar.':'Consulta de '+item.name.toLowerCase()+' · Precio por confirmar con coordinación.';
}
function surgeryForm(unit,procedure){
  if(unit&&!unit.procedures.length)return link(href('especialista',unit.id),'Preparar valoración',true);
  if(unit?.clinical)return link(href('especialista',unit.id),'Solicitar consulta de nefrología',true);

  const groups=(unit?[unit]:hospital.specialties.filter(item=>!item.clinical)).map(s=>`<optgroup label="${s.name}">${s.procedures.map((name,i)=>`<option value="${s.id}/${i}" ${name===procedure?'selected':''}>${name}</option>`).join('')}</optgroup>`).join('');
  return `<form class="surgery-form" id="surgery-form"><label class="field"><strong>¿Qué cirugía te indicaron?</strong><select required name="procedure"><option value="">Elige el procedimiento</option>${groups}</select></label><p class="surgery-price" aria-live="polite"></p><div class="toolbar"><button class="action" name="goal" value="costo">Cotizar mi cirugía</button><button class="secondary" name="goal" value="fecha">Solicitar fecha</button></div></form>`;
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
    const sel={clave:null,paciente:patientTerms[name]||name,medico:name,tecnica:null,especialidad:item.name,unitId:item.id,libre:false};
    guardarSeleccion(sel);
    setRoute({jId:quote?'costo':'cirugia',unitId:item.id,topic:name,seleccion:sel,stage:0,context:quote?'Solicito presupuesto desglosado y opciones de pago disponibles.':'Solicito valoración para revisar mi indicación de cirugía.'});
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
// ── Catálogo de cirugías de la sede ─────────────────────────────────────
// El servidor de lymbika.com inyecta window.LYMBIKA_CATALOGO con los registros publicados
// de la colección catalogo-cirugia que tienen esta sede (o su respaldo mientras Strapi no
// tenga datos). Si la página se abre sin servidor, se usa la lista del selector de la sede.
const escapar = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalizeTerm = value=>String(value??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const UNIDAD_POR_ESPECIALIDAD = {'neurocirugia':'columna','gineco-obstetricia':'ginecologia','cirugia-general':'general','proctologia':'general','cirugia-pediatrica':'pediatrica','urologia':'urologia','nefrologia':'nefrologia','ortopedia':'ortopedia'};
const datosCatalogo = typeof window!=='undefined'&&window.LYMBIKA_CATALOGO&&Array.isArray(window.LYMBIKA_CATALOGO.items)&&window.LYMBIKA_CATALOGO.items.length?window.LYMBIKA_CATALOGO.items:null;
const catalogue = datosCatalogo || hospital.specialties.filter(s=>!s.clinical).flatMap(s=>s.procedures.map(name=>({
  clave:s.id+'-'+normalizeTerm(name).replace(/ /g,'-'), paciente:patientTerms[name]||name, medico:name, sinonimos:[],
  especialidad:{nombre:s.name,slug:s.id}, grupo:null, tecnica:null, destacado:['Colecistectomía','Reparación de hernia','Histerectomía'].includes(name), orden:0
})));
const unidadDe = esp => !esp ? null : specialty(esp.slug) ? esp.slug : specialty(UNIDAD_POR_ESPECIALIDAD[esp.slug]) ? UNIDAD_POR_ESPECIALIDAD[esp.slug] : null;
// Raíz común de los nombres médicos de un grupo: "Histerectomía abdominal / laparoscópica" → "Histerectomía".
function raizComun(nombres){
  const partes=nombres.map(n=>n.split(' '));
  const raiz=[];
  for(let i=0;i<partes[0].length;i++){ if(partes.every(p=>p[i]&&normalizeTerm(p[i])===normalizeTerm(partes[0][i])))raiz.push(partes[0][i]); else break; }
  return raiz.join(' ').replace(/[,(]$/,'') || nombres[0];
}
// Una entrada por procedimiento: los registros con el mismo `grupo` son técnicas del mismo.
const entradas = (()=>{
  const mapa=new Map();
  [...catalogue].sort((a,b)=>(a.orden??0)-(b.orden??0)).forEach(p=>{
    const id=p.grupo?'g-'+p.grupo:'c-'+p.clave;
    if(!mapa.has(id))mapa.set(id,{id,paciente:p.paciente,especialidad:p.especialidad||null,opciones:[],destacado:false});
    const e=mapa.get(id);e.opciones.push(p);e.destacado=e.destacado||!!p.destacado;
  });
  return [...mapa.values()].map(e=>{
    const juntar=fn=>e.opciones.map(fn).join(' ');
    return {...e,tecnicas:e.opciones.filter(o=>o.tecnica),general:e.opciones.find(o=>!o.tecnica)||null,
      medico:e.opciones.length===1?e.opciones[0].medico:raizComun(e.opciones.map(o=>o.medico)),
      buscar:{paciente:normalizeTerm(e.paciente),medico:normalizeTerm(juntar(o=>o.medico+' '+(o.tecnica||''))),sinonimos:normalizeTerm(juntar(o=>(o.sinonimos||[]).join(' '))),especialidad:normalizeTerm(e.especialidad?.nombre)}};
  });
})();
const especialidadesCatalogo = [...new Map(entradas.filter(e=>e.especialidad).map(e=>[e.especialidad.slug,e.especialidad])).values()].sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
// Palabras que no distinguen una cirugía de otra ("cirugía de la vesícula" = "vesícula").
const VACIAS = new Set('de del la las el los mi mis me un una unos en por para y a al con que cirugia cirugias operacion operaciones operar procedimiento indicaron'.split(' '));
function contiene(texto,t){
  if(texto.includes(t))return true;
  if(t.length>4&&t.endsWith('es')&&texto.includes(t.slice(0,-2)))return true;
  return t.length>3&&t.endsWith('s')&&texto.includes(t.slice(0,-1));
}
// Busca por nombre del paciente, nombre médico, técnica, sinónimos y especialidad, sin acentos.
function matchingProcedures(query,esp){
  const todos=normalizeTerm(query).split(' ').filter(Boolean);
  const terms=todos.filter(t=>!VACIAS.has(t));
  const usar=terms.length?terms:todos;
  return entradas.filter(e=>!esp||e.especialidad?.slug===esp).map(e=>{
    const b=e.buscar,todo=b.paciente+' '+b.medico+' '+b.sinonimos+' '+b.especialidad;
    if(!usar.every(t=>contiene(todo,t)))return null;
    const puntos=usar.reduce((s,t)=>s+(contiene(b.paciente,t)?3:contiene(b.medico,t)?2:1),0)+(e.destacado?1:0);
    return {e,puntos};
  }).filter(Boolean).sort((a,b)=>b.puntos-a.puntos).map(x=>x.e);
}
function quoteRows(items){
  return items.map(e=>`<button type="button" class="procedure-row" data-pick="${escapar(e.id)}"><span><strong>${escapar(e.paciente)}</strong><small>${e.opciones[0].red?'Red Lymbika · Sede por confirmar · ':''}${escapar(e.medico)}${e.especialidad?' · '+escapar(e.especialidad.nombre):''}</small></span><span aria-hidden="true">›</span></button>`).join('');
}
const missingButton = '<button type="button" class="procedure-row missing-row" data-missing><span><strong>Mi cirugía no aparece</strong><small>Continúa con lo que dice tu indicación médica</small></span><span aria-hidden="true">›</span></button>';
function specialtyFilter(){
  if(especialidadesCatalogo.length<2)return '';
  return `<div class="filter-row" role="group" aria-label="Filtrar por especialidad"><button type="button" class="filter-chip" data-esp="" aria-pressed="true">Todas</button>${especialidadesCatalogo.map(s=>`<button type="button" class="filter-chip" data-esp="${escapar(s.slug)}" aria-pressed="false">${escapar(s.nombre)}</button>`).join('')}</div>`;
}
function quotePage(){
  return `<section class="quote-shell"><div class="quote-intro"><span class="kicker">Presupuesto quirúrgico</span><h1>¿Qué cirugía<br>te indicaron?</h1><p>Busca por el nombre que conoces o por el que aparece en tu indicación médica.</p></div><div class="quote-paper"><label for="procedure-search">Buscar cirugía</label><div class="search-box"><span aria-hidden="true">⚲</span><input id="procedure-search" type="search" placeholder="Por ejemplo, vesícula o hernia" autocomplete="off" enterkeyhint="search"></div>${specialtyFilter()}<div id="quote-results"></div><button type="button" class="text-btn" id="all-procedures">Ver todos los procedimientos</button><div id="quote-selection" hidden></div></div><a class="quote-help" href="#concierge">Hablar con coordinación</a></section>`;
}
// ── Selección (se conserva al pasar a presupuesto, seguro o valoración) ──
const selKey = routeKey+'-seleccion';
function leerSeleccion(){ try { return JSON.parse(sessionStorage.getItem(selKey)); } catch { return null; } }
function guardarSeleccion(sel){ try { sel?sessionStorage.setItem(selKey,JSON.stringify(sel)):sessionStorage.removeItem(selKey); } catch {} }
function seleccionDe(entrada,opcion){
  const noSe=opcion==='no-se';
  const o=noSe||!opcion?(entrada.general||(entrada.opciones.length===1?entrada.opciones[0]:null)):opcion;
  return {clave:o?.clave||null,entrada:entrada.id,paciente:entrada.paciente,medico:o?.medico||entrada.medico,
    tecnica:noSe?'No sé qué técnica me indicaron':(o?.tecnica||null),especialidad:entrada.especialidad?.nombre||null,unitId:unidadDe(entrada.especialidad),libre:false};
}
function describirSeleccion(sel){
  return [entradas.find(e=>e.id===sel.entrada)?.opciones[0].red?'Red Lymbika · sede por confirmar':'',sel.libre?'No está en el catálogo · coordinación revisa la indicación':sel.medico!==sel.paciente?sel.medico:'',sel.tecnica?'Técnica: '+sel.tecnica:'',sel.especialidad||''].filter(Boolean).join(' · ');
}
function referenciaPrecio(sel){
  if(!sel)return '';
  if(entradas.find(e=>e.id===sel.entrada)?.opciones[0].red)return 'Catálogo de la red Lymbika. Coordinación debe confirmar en qué hospital se realiza y preparar el presupuesto.';
  if(isUme)return 'Presupuesto y disponibilidad en UME pendientes de confirmación.';
  if(sel.libre)return 'Coordinación revisará la indicación para confirmar disponibilidad en Star Médica y presupuesto individual.';
  if(sel.clave==='colecistectomia-laparoscopica'||sel.medico==='Colecistectomía')return 'Vesícula · Referencia Lymbika: 3,199 USD. Tarifa hospitalaria por confirmar.';
  if(sel.clave==='hernia-abdominal'||sel.entrada==='g-hernia-inguinal'||sel.medico==='Reparación de hernia')return 'Para reparación laparoscópica: referencia Lymbika de 4,099 USD. Tarifa hospitalaria por confirmar.';
  return 'Coordinación debe confirmar disponibilidad en Star Médica y presupuesto individual.';
}
function continuarCon(sel,goal){
  guardarSeleccion(sel);
  if(goal==='fecha'){
    const draft={jId:'cirugia',unitId:sel.unitId,topic:sel.paciente,seleccion:sel,stage:0,dateRequest:true,context:'Solicitud de fecha quirúrgica sujeta a valoración y confirmación del hospital.'};
    draft.prepIndex=preparationSteps(draft).length;
    setRoute(draft);location.hash='mi-ruta';return;
  }
  const quote=goal!=='cirugia';
  setRoute({jId:quote?'costo':'cirugia',unitId:sel.unitId||undefined,topic:sel.paciente,seleccion:sel,stage:0,
    context:(quote?'Solicito presupuesto desglosado y opciones de pago disponibles.':'Solicito valoración para revisar mi indicación de cirugía.')+(sel.libre?' Procedimiento indicado: '+sel.paciente+'.':'')});
  location.hash='mi-ruta';
}
const neuroReasons=[
  {id:'tumor-cerebral',label:'Tumores cerebrales',match:/tumor(?:es)? (?:cerebral|cerebrales|en el cerebro)|tumor de cerebro|meningioma|glioma/},
  {id:'neuralgia-trigemino',label:'Neuralgia del trigémino',match:/trigemino|trigeminal/}
];
specialty('columna').topics.push(...neuroReasons.map(r=>r.label));
function reasonFor(q){return neuroReasons.find(r=>r.match.test(normalizeTerm(q)));}
function concierge(reason){
  const motivo=reason?reason.label:'Orientación de especialidad';
  return page(reason?motivo:'Hablar con coordinación',reason?'Elige cómo quieres revisar tu caso con neurocirugía. Si tienes estudios, podrás agregarlos después.':'Te ayudamos a encontrar especialista y organizar estudios, cita, seguro y presupuesto.',`<section class="panel concise"><h2>¿Qué necesitas ahora?</h2><form id="concierge-form"><label class="field">${reason?'':'Especialidad (opcional)'}${reason?'':`<select name="unit"><option value="">Ayúdame a elegir</option><option value="red">Otra especialidad de la red</option>${hospital.specialties.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select>`}</label><div class="option-list"><button class="action" name="goal" value="especialista">Organizar una valoración</button><button class="secondary" name="goal" value="opinion">Pedir una segunda opinión</button><button class="secondary" name="goal" value="costo">Revisar un presupuesto</button></div></form><a class="text-btn" href="tel:+526561100446">Llamar al asesor de Farmacia Lymbika</a><p class="small muted">Demostración: las solicitudes se preparan en esta sesión.</p></section>`);
}
let pendingSearch='';
function wireHomeSearch(){
  const form=document.querySelector('#home-search');
  if(!form)return;
  form.onsubmit=event=>{
    event.preventDefault();
    pendingSearch=form.elements.term.value.trim();
    const reason=reasonFor(pendingSearch);
    if(reason){pendingSearch='';location.hash='concierge/'+reason.id;return;}
    const q=normalizeTerm(pendingSearch);
    const unit=q&&hospital.specialties.find(s=>normalizeTerm(s.name).includes(q)||normalizeTerm(s.id)===q);
    if(unit){pendingSearch='';location.hash='unidad/'+unit.id;return;}
    location.hash='cotizar';
  };
}
function wireQuote(){
  const input=document.querySelector('#procedure-search');
  if(!input)return;
  const results=document.querySelector('#quote-results');
  const detail=document.querySelector('#quote-selection');
  const all=document.querySelector('#all-procedures');
  let esp='';
  let verTodo=true;
  function list(){
    const q=input.value.trim();
    const base=entradas.filter(e=>!esp||e.especialidad?.slug===esp);
    let html;
    if(q){
      const items=matchingProcedures(q,esp);
      html=items.length?`<div class="list-label">${items.length===1?'1 resultado':items.length+' resultados'}</div>${quoteRows(items)}`:`<p class="no-results">No encontramos “${escapar(q)}”${esp?' en esta especialidad':''}. Prueba con otro nombre o continúa con lo que dice tu indicación.</p>`;
    }else if(esp||verTodo){
      html=`<div class="list-label">${esp?escapar(especialidadesCatalogo.find(s=>s.slug===esp)?.nombre):'Todos los procedimientos'}</div>${quoteRows(base.filter(e=>!e.opciones[0].red))}${base.some(e=>e.opciones[0].red)?'<div class="list-label">También en la red Lymbika · sede por confirmar</div>'+quoteRows(base.filter(e=>e.opciones[0].red)):''}`;
    }else{
      const destacados=base.filter(e=>e.destacado);
      html=`<div class="list-label">Puedes empezar aquí</div>${quoteRows((destacados.length?destacados:base).slice(0,8))}`;
    }
    const reasons=(!esp||esp==='neurocirugia')?neuroReasons.filter(r=>!q||reasonFor(q)===r||normalizeTerm(r.label).includes(normalizeTerm(q))):[];
    if(q&&reasons.length&&!matchingProcedures(q,esp).length)html='';
    results.innerHTML=(reasons.length?'<div class="list-label">Motivos de valoración en neurocirugía</div>'+reasons.map(r=>row('#concierge/'+r.id,r.label,'Valoración o segunda opinión')).join(''):'')+html+missingButton;
    all.hidden=!!(q||esp||verTodo);
  }
  const filtros=document.querySelector('.filter-row');
  function showResults(){
    if(filtros)filtros.hidden=false;
    detail.hidden=true;
    detail.innerHTML='';
    results.hidden=false;
    list();
  }
  function hideResults(){
    if(filtros)filtros.hidden=true;
    results.hidden=true;
    all.hidden=true;
    detail.hidden=false;
  }
  // En el teléfono el encabezado deja el detalle fuera de pantalla: se lleva a la vista.
  function enfocarDetalle(){
    const h=detail.querySelector('h2');
    h.focus({preventScroll:true});
    detail.scrollIntoView({block:'start',behavior:'smooth'});
  }
  function backButton(){
    detail.querySelector('#change-procedure').onclick=()=>{
      input.value='';
      showResults();
      input.focus();
    };
  }
  function openEntry(entrada){
    hideResults();
    input.value=entrada.paciente;
    const opciones=entrada.tecnicas.length>1||(entrada.tecnicas.length&&entrada.general)?entrada.tecnicas:[];
    const previa=leerSeleccion();
    let sel=seleccionDe(entrada,opciones.length?'no-se':null);
    if(previa?.entrada===entrada.id&&!previa.libre)sel=previa;
    const tecnicas=opciones.length?`<fieldset class="technique-list"><legend>¿Qué técnica te indicaron?</legend>${opciones.map(o=>`<label class="technique"><input type="radio" name="tecnica" value="${escapar(o.clave)}" ${sel.clave===o.clave&&previa?.entrada===entrada.id&&sel.tecnica===o.tecnica?'checked':''}><span><strong>${escapar(o.tecnica)}</strong><small>${escapar(o.medico)}</small></span></label>`).join('')}<label class="technique"><input type="radio" name="tecnica" value="no-se" ${sel.tecnica==='No sé qué técnica me indicaron'?'checked':''}><span><strong>No sé qué técnica me indicaron</strong><small>Coordinación lo confirma con tu médico</small></span></label></fieldset>`:'';
    detail.innerHTML=`<p class="list-label">${escapar(entrada.especialidad?.nombre||'Procedimiento')}</p><h2 tabindex="-1">${escapar(entrada.paciente)}</h2><p class="medical-name">${escapar(entrada.medico)}</p>${entrada.opciones[0].fuente?'<a class="quote-help" target="_blank" rel="noopener" href="'+escapar(entrada.opciones[0].fuente)+'">Ver ficha en Lymbika</a>':''}<form class="surgery-form" id="pick-form">${tecnicas}<p class="surgery-price" aria-live="polite"></p><div class="toolbar"><button class="action" name="goal" value="costo">Preparar mi presupuesto</button><button class="secondary" name="goal" value="fecha">Solicitar fecha</button></div></form><div class="pick-links"><a href="#seguro">Usar mi seguro con esta cirugía</a><button class="text-btn" type="button" id="change-procedure">Cambiar procedimiento</button></div>`;
    const form=detail.querySelector('#pick-form');
    const actual=()=>{
      const v=form.elements.tecnica?.value;
      return v?seleccionDe(entrada,v==='no-se'?'no-se':opciones.find(o=>o.clave===v)):sel;
    };
    const update=()=>{sel=actual();guardarSeleccion(sel);form.querySelector('.surgery-price').textContent=referenciaPrecio(sel);};
    form.addEventListener('change',update);
    update();
    form.addEventListener('submit',event=>{event.preventDefault();continuarCon(actual(),event.submitter?.value);});
    enfocarDetalle();
    backButton();
  }
  function openMissing(){
    const texto=input.value.trim();
    hideResults();
    detail.innerHTML=`<p class="list-label">Mi cirugía no aparece</p><h2 tabindex="-1">Cuéntanos qué te indicaron</h2><p>Escríbelo como aparece en tu indicación o como te lo explicó tu médico. Coordinación lo revisa y confirma si se puede realizar en ${escapar(hospital.name)}.</p><form class="surgery-form" id="missing-form"><label class="field">Lo que dice tu indicación<textarea name="texto" rows="3" maxlength="160" required placeholder="Por ejemplo, hernioplastia inguinal derecha">${escapar(texto)}</textarea></label><label class="field">Especialidad, si la sabes<select name="esp"><option value="">No lo sé</option>${especialidadesCatalogo.map(s=>`<option value="${escapar(s.slug)}" ${s.slug===esp?'selected':''}>${escapar(s.nombre)}</option>`).join('')}</select></label><p class="small muted">No escribas nombres ni datos personales.</p><div class="toolbar"><button class="action" name="goal" value="costo">Continuar con mi presupuesto</button><button class="secondary" name="goal" value="fecha">Solicitar fecha</button></div></form><div class="pick-links"><button class="text-btn" type="button" id="change-procedure">Volver a buscar</button></div>`;
    const form=detail.querySelector('#missing-form');
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const nombre=form.elements.texto.value.trim().slice(0,160);
      if(!nombre)return;
      const e=especialidadesCatalogo.find(s=>s.slug===form.elements.esp.value)||null;
      continuarCon({clave:null,entrada:null,paciente:nombre,medico:nombre,tecnica:null,especialidad:e?.nombre||null,unitId:unidadDe(e),libre:true},event.submitter?.value);
    });
    enfocarDetalle();
    backButton();
  }
  input.addEventListener('input',showResults);
  all.addEventListener('click',()=>{
    verTodo=true;
    input.value='';
    showResults();
    results.querySelector('button')?.focus();
  });
  document.querySelectorAll('.filter-chip').forEach(chip=>chip.addEventListener('click',()=>{
    esp=chip.dataset.esp;
    document.querySelectorAll('.filter-chip').forEach(c=>c.setAttribute('aria-pressed',String(c===chip)));
    showResults();
  }));
  results.addEventListener('click',event=>{
    if(event.target.closest('[data-missing]'))return openMissing();
    const chosen=entradas.find(e=>e.id===event.target.closest('[data-pick]')?.dataset.pick);
    if(chosen)openEntry(chosen);
  });
  list();
  if(pendingSearch){
    input.value=pendingSearch;
    pendingSearch='';
    showResults();
    const matches=results.querySelectorAll('[data-pick]');
    if(matches.length===1&&!reasonFor(input.value))matches[0].click();
    else if(!matches.length&&['hombro','cirugia reconstructiva'].includes(normalizeTerm(input.value)))openMissing();
    else input.focus();
  }
}
function costs(){
  if(isUme)return page('Consultas y presupuestos','Las tarifas de esta sede están pendientes de validación.',hospital.specialties.map(s=>row('#apartar/'+s.id,s.name,'Preparar valoración')).join('')+link('#cotizar','Explorar procedimientos',true));
  return page('Precios y cotizaciones','Referencias de Lymbika en dólares estadounidenses. El equipo debe confirmar la tarifa de Star Médica y lo que incluye antes de programar.',`<section class="panel"><h2>Consultas por especialidad</h2><div class="rows">${hospital.specialties.map(item=>row(href('especialista',item.id),item.name,consultationPrice(item))).join('')}</div></section><section class="panel"><h2>Cirugía general</h2><div class="price-row">Cirugía de vesícula <strong>3,199 USD</strong></div><div class="price-row">Reparación laparoscópica de hernia <strong>4,099 USD</strong></div><p>Para consultas y otros procedimientos, el precio se confirma por especialidad.</p>${surgeryForm()}</section>`);
}
function insurance(){
  const sel=leerSeleccion();
  const grupos=[...new Set(entradas.map(e=>e.especialidad?.nombre||'Otros procedimientos'))];
  const options=(sel?.libre?`<option value="libre" selected>${escapar(sel.paciente)} (no está en el catálogo)</option>`:'')+grupos.map(g=>`<optgroup label="${escapar(g)}">${entradas.filter(e=>(e.especialidad?.nombre||'Otros procedimientos')===g).map(e=>`<option value="${escapar(e.id)}" ${sel?.entrada===e.id?'selected':''}>${escapar(e.paciente)}</option>`).join('')}</optgroup>`).join('');
  const elegida=sel?`<div class="folder-summary"><span class="eyebrow">Cirugía elegida</span><strong>${escapar(sel.paciente)}</strong><p>${escapar(describirSeleccion(sel))}</p></div>`:'';
  return page('Revisar mi póliza','¿Quieres usar tu seguro para una cirugía? Coordinación te ayuda a aclarar los documentos necesarios y qué gastos podrían quedar a tu cargo. Tu aseguradora confirma la cobertura.',`<form class="panel prep-wrap" id="insurance"><div class="upload-box"><label for="policy-file">Agregar póliza o tarjeta de ejemplo (opcional)</label><input id="policy-file" type="file" name="policy" accept=".pdf,.jpg,.jpeg,.png"><small>Demo privada. Usa solo un archivo ficticio, de hasta 10 MB. Se elimina al recargar.</small><button class="text-btn" type="button" id="policy-sample">Usar una póliza de ejemplo</button><span role="status" id="policy-status"></span></div>${elegida}<details ${sel?'open':''}><summary>${sel?'Revisar procedimiento y póliza':'Agregar contexto (opcional)'}</summary><label class="field">Procedimiento<select name="procedure"><option value="">Por definir</option>${options}</select></label><label class="field">País de la póliza<select name="country"><option>Por confirmar</option><option>México</option><option>Estados Unidos</option><option>Otro país</option></select></label></details><small>Prueba el envío y la recepción en una bandeja simulada, incluso sin adjuntar documentos.</small><button class="action">Solicitar revisión por escrito</button></form>`);

}
/* Accesos rápidos de "Encuentra tu cirugía": la clave va en la URL (#cotizar/<clave>) y el texto se busca en el catálogo. */
const ACCESOS_CIRUGIA={vesicula:'Vesícula',hernia:'Hernia',cesarea:'Cesárea',columna:'Columna',rodilla:'Rodilla',hombro:'Hombro',reconstructiva:'Cirugía reconstructiva','hernia-hiatal':'Hernia hiatal'};
/* "Conoce la sede": fotos de Star Médica (public/unidades/sede-*.jpg). UME no tiene fotos propias todavía, así que no la muestra. */
const FOTOS_SEDE=[
  ['sede-fachada.jpg','Fachada de Star Médica','Star Médica · Ciudad Juárez'],
  ['sede-laboratorio.jpg','Entrada del área de laboratorio e imagenología','Laboratorio e imagenología'],
  ['sede-consultorios.jpg','Área de consultorios','Área de consultorios'],
  ['sede-interior.jpg','Interior del hospital','Interior del hospital'],
];
function galeriaSede(){
  return `<section class="wrap hospital-gallery" aria-labelledby="hospital-photos"><h2 id="hospital-photos">Conoce la sede</h2><div>${FOTOS_SEDE.map(([archivo,alt,pie])=>`<figure><img loading="lazy" src="/unidades/${archivo}" alt="${alt}"><figcaption>${pie}</figcaption></figure>`).join('')}</div></section>`;
}
function home(){
  const choices = items => items.map(j=>`<button type="button" class="choice" data-intent="${j.id}" aria-pressed="${j===activeIntent}">${j.label}<b aria-hidden="true">›</b></button>`).join('');
  return `<section class="editorial"><div class="wrap editorial-grid"><div class="editorial-copy"><span class="kicker">Cirugías en Ciudad Juárez</span><h1>¿Qué cirugía<br><em>te indicaron?</em></h1><p>Te ayudamos a saber cuánto pagarías, revisar tu seguro y organizar la fecha con tu hospital.</p><form id="home-search" class="home-search"><label for="home-procedure">Nombre de tu cirugía</label><div><input type="search" id="home-procedure" name="term" placeholder="Por ejemplo, hernia o vesícula" autocomplete="off"><button class="action">Cotizar</button></div></form><div class="hero-actions"><a href="#cotizar">Ver todas las cirugías</a><a href="#seguro">Revisar mi póliza</a></div></div><figure class="operating"><img src="${assets.team}" fetchpriority="high" alt="Equipo quirúrgico durante una intervención">${isUme?'<figcaption>Imagen ilustrativa</figcaption>':''}</figure></div></section>
  <section class="wrap surgery-shortcuts" aria-label="Accesos por cirugía"><h2>Encuentra tu cirugía</h2><div class="direct-picks" aria-label="Buscar por procedimiento">${Object.entries(ACCESOS_CIRUGIA).map(([id,nombre])=>`<a href="#cotizar/${id}">${nombre}</a>`).join('')}</div></section>
  <section class="wrap access-strip" aria-label="Otros accesos"><a href="#concierge">Aún no sé qué cirugía necesito →</a><a href="#mi-ruta">Retomar mi caso →</a></section>
  <section class="wrap clinic-index"><div><h2>Explorar por especialidad</h2></div><div class="clinic-links">${hospital.specialties.map(item=>row('#unidad/'+item.id,item.name)).join('')}</div></section>
  ${isUme?'':galeriaSede()}
  <section class="wrap guide-area"><details><summary>Más formas de iniciar mi atención</summary><div class="choice-grid">${choices(journeys)}${choice('#orientacion/organizar/general-orientacion','Necesito ayuda de una persona')}</div><div class="intent-preview" id="intent-preview" aria-live="polite">${intentPreview(activeIntent)}</div></details><button class="listen" type="button" data-access="voice">Escuchar opciones</button><span role="status" id="voice-status"></span></section>`;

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
  const reason=neuroReasons.find(r=>r.label===name);
  if(reason)return page(name,'Neurocirugía y columna',link('#concierge/'+reason.id,'Coordinar mi atención',true));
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
const caseActions=['Solicitar revisión de estudios','Pedir presupuesto','Coordinar cita','Revisar seguro','Pedir segunda opinión','Solicitar fecha quirúrgica'];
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
  const request=currentRoute.dateRequest?'Solicitar fecha quirúrgica':currentRoute.insurance?'Revisar seguro':currentRoute.booking?'Coordinar cita':currentRoute.jId==='opinion'?'Pedir segunda opinión':currentRoute.jId==='costo'?'Pedir presupuesto':currentRoute.jId==='estudios'&&caseFiles.length?'Solicitar revisión de estudios':'Coordinar cita';
  const submitted=currentRoute.requests?.includes(request);
  const sel=currentRoute.seleccion;
  const subject=sel?.paciente||patientTerms[currentRoute.topic]||currentRoute.topic||item?.name||'Orientación general';
  return page('Mi ruta',escapar(subject),`<div class="prep-wrap">${insuranceReceipt()}<section class="panel prep-panel"><span class="eyebrow">${step?'Prepara tu carpeta · '+(pos+1)+' de '+steps.length:'Tu carpeta de atención'}</span>${step?`<h2>${step.title}</h2><p>${step.copy}</p><div class="upload-box"><label for="case-files">Adjuntar archivo de ejemplo</label><input type="file" id="case-files" multiple accept=".pdf,.png,.jpg,.jpeg"><small>Solo archivos ficticios. PDF, JPG o PNG de hasta 10 MB. Se eliminan al recargar o cerrar.</small><button type="button" class="text-btn" id="use-sample">Probar con un documento ficticio</button></div><div id="file-list"></div><p id="file-feedback" role="status"></p><div class="toolbar"><button class="action" id="prep-next">Continuar sin adjuntar</button></div>`:`<h2>${submitted?'Solicitud preparada':request==='Pedir presupuesto'?'Tu presupuesto es el siguiente paso':'Elige tu siguiente paso'}</h2><p>${currentRoute.dateRequest&&!submitted?'El equipo revisaría tu indicación y la disponibilidad del hospital antes de proponerte una fecha.':submitted?'El resumen queda disponible en esta sesión. En esta demo no se envía al equipo.':'Tu selección ya está en el resumen. Puedes preparar tu solicitud con los documentos que tengas.'}</p><div class="folder-summary"><strong>${escapar(subject)}</strong><p>${escapar(sel?describirSeleccion(sel):item?.name||'Orientación general')}</p><div id="file-list"></div></div>${submitted?'':`<button class="action" id="send-prep">${request}</button>`}<details><summary>Otras gestiones</summary><div class="toolbar">${caseActions.filter(t=>t!==request&&t!=='Solicitar fecha quirúrgica'&&(t!==caseActions[0]||caseFiles.length)).map(t=>`<button class="secondary" data-request="${t}">${t}</button>`).join('')}</div></details>${(currentRoute.requests||[]).filter(t=>caseActions.includes(t)).map(t=>`<p>${t} · Solicitud de ejemplo preparada</p>`).join('')}`}${pos>0?'<button class="text-btn" id="prep-back">Revisar documentos opcionales</button>':''}</section><details class="panel"><summary>Ver recorrido de atención</summary><p class="eyebrow">Etapa actual · ${stage+1} de ${stages.length}</p><h3>${stages[stage][0]}</h3><p>${stages[stage][1]}</p>${stage===1&&!isUme?'<p>Para una visita presencial, confirma con coordinación el consultorio 631.</p>':''}<p>${escapar(currentRoute.context||'')}</p><div class="toolbar">${stage<stages.length-1?'<button class="secondary" data-act="advance">Explorar siguiente etapa</button>':''}${stage?'<button class="secondary" data-act="previous">Etapa anterior</button>':''}<button class="text-btn" data-act="clear">Reiniciar demo</button></div></details></div>`);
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
    concierge:()=>concierge(neuroReasons.find(r=>r.id===id)), seguro:insurance, cotizar:quotePage, inicio:home, precios:costs, apartar:()=>appointment(item),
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
  const intake=document.querySelector('#concierge-form');
  if(intake)intake.onsubmit=e=>{
    e.preventDefault();
    const reason=neuroReasons.find(r=>r.id===id);
    const goal=e.submitter?.value||'especialista';
    guardarSeleccion(null);
    const draft={jId:goal,unitId:reason?'columna':intake.elements.unit?.value||undefined,topic:reason?.label||(intake.elements.unit?.value==='red'?'Coordinar otra especialidad de la red':undefined),context:'Solicitud de coordinación de '+({especialista:'valoración',opinion:'segunda opinión',costo:'presupuesto'}[goal]),stage:0};draft.requests=[{especialista:'Coordinar cita',opinion:'Pedir segunda opinión',costo:'Pedir presupuesto'}[goal]];draft.prepIndex=preparationSteps(draft).length;setRoute(draft);
    location.hash='mi-ruta';
  };
  if(view==='cotizar'&&Object.hasOwn(ACCESOS_CIRUGIA,id))pendingSearch=ACCESOS_CIRUGIA[id];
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
      const valor=insuranceForm.elements.procedure.value;
      const previa=leerSeleccion();
      const entrada=entradas.find(x=>x.id===valor);
      const sel=valor==='libre'?previa:entrada?(previa?.entrada===entrada.id?previa:seleccionDe(entrada,entrada.tecnicas.length>1?'no-se':null)):null;
      if(sel)guardarSeleccion(sel);
      const previous=currentRoute||{};
      setRoute({...previous,jId:'costo',unitId:sel?.unitId||previous.unitId,topic:sel?.paciente||previous.topic,seleccion:sel||previous.seleccion,stage:0,insurance:true,insuranceInbox:'pending',prepIndex:2,requests:[...new Set([...(previous.requests||[]),'Revisar seguro'])],context:'Revisión por escrito · Póliza: '+insuranceForm.elements.country.value});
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
    const sel=leerSeleccion();
    setRoute({jId:'especialista',unitId:values.get('unit'),topic:sel?.paciente,seleccion:sel||undefined,context:'Solicitud de cita para el '+day+' · '+values.get('shift')+' · Pendiente de confirmación (demo).',stage:0,booking:true});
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
    sample:()=>setRoute({jId:'cirugia',unitId:'general',context:'Caso ficticio con indicación escrita',topic:'Colecistectomía',seleccion:{clave:null,paciente:'Cirugía de vesícula',medico:'Colecistectomía',tecnica:null,especialidad:'Cirugía general',unitId:'general',libre:false},stage:0}),
    clear:()=>{setRoute(null);guardarSeleccion(null);},
    advance:()=>setRoute({...currentRoute,stage:Math.min(currentRoute.stage+1,stages.length-1)}),
    previous:()=>setRoute({...currentRoute,stage:Math.max(currentRoute.stage-1,0)})
  };
  actions[target.dataset.act]();
  render();
  main.focus({preventScroll:true});
});
window.addEventListener('hashchange',()=>{render();window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});});
render();
