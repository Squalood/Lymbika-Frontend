const main = document.querySelector('main');
const navItems = [['inicio','Inicio'],['cotizar','Cirugías'],['precios','Precios'],['mi-ruta','Mi solicitud']];
// ── Concierge: contacto real por WhatsApp o llamada (sin envíos simulados) ──
// El mensaje de WhatsApp lleva solo la sede y el tipo de solicitud; nada clínico. Lo envía la persona.
const TEL = '526561100446';
const TEL_VISIBLE = '656 110 0446';
// Antes de una cirugía todo empieza por consulta, estudios o laboratorios: van primero.
// Mismo texto que ACCIONES en lib/unidades/pagina.ts (HTML inicial).
const ACCIONES = [
  ['valoracion','Agendar consulta','agendar una consulta con el especialista','Primer paso antes de tu cirugía'],
  ['estudios','Estudios de imagen','hacerme estudios de imagen antes de mi cirugía','Ultrasonido, rayos X, tomografía, resonancia'],
  ['laboratorios','Laboratorios','hacerme laboratorios antes de mi cirugía','Análisis prequirúrgicos'],
  ['costo','Precio de mi cirugía','conocer el precio de una cirugía','En pesos, con lo que incluye'],
  ['seguro','Usar mi seguro médico','usar mi seguro médico para una cirugía','Requisitos de tu aseguradora'],
  ['asesor','Hablar con un asistente de salud','hablar con un asistente de salud','Una persona te orienta']
];
const accion = id => ACCIONES.find(a=>a[0]===id);
// Del botón se va directo a WhatsApp: ya no hay barra de pasos.
function pasos(){ return ''; }
const minuscula = t => t ? t.charAt(0).toLowerCase()+t.slice(1) : t;
const wa = (objetivo,clase,texto) => `<a class="${clase}" href="${escapar(enlaceWhatsapp(objetivo))}" target="_blank" rel="noopener noreferrer">${texto}</a>`;
const tarjetasAcciones = () => ACCIONES.map(([id,etiqueta,objetivo,sub],i)=>wa(objetivo,'concierge-action'+(i===0?' primary':''),`<strong>${etiqueta}</strong><small>${sub}</small>`)).join('');
function botonesAcciones(estilo='grid'){
  return `<div class="concierge-actions ${estilo}" role="group" aria-label="¿Qué necesitas?">${ACCIONES.map(([id,etiqueta,,sub],i)=>`<button type="submit" class="concierge-action${i===0?' primary':''}" name="goal" value="${id}"><strong>${etiqueta}</strong><small>${sub}</small></button>`).join('')}</div>`;
}
const nav = () => navItems.map(([id,label]) => `<a href="#${id}">${label}</a>`).join('');
document.querySelectorAll('header nav').forEach(el => el.innerHTML = nav());
const specialty = id => hospital.specialties.find(item => item.id === id);
const href = (id, unit) => '#orientacion/' + id + (unit ? '/' + unit : '');
const link = (url,label,primary=false) => `<a class="${primary?'action':'secondary'}" href="${url}">${label}</a>`;
const choice = (url,label) => `<a class="choice" href="${url}">${label}<b aria-hidden="true">↗</b></a>`;
const row = (url,label,sub='') => `<a class="row" href="${url}"><span><strong>${label}</strong>${sub?'<small>'+sub+'</small>':''}</span><span aria-hidden="true">↗</span></a>`;
const photo = (src,alt,caption='') => `<figure class="photo"><img alt="${alt}" src="${src}" referrerpolicy="no-referrer" onerror="this.hidden=true">${caption?'<figcaption>'+caption+'</figcaption>':''}</figure>`;
const unitRows = () => hospital.specialties.map(item => row('#unidad/'+item.id,item.name,item.lead)).join('');
const page = (title,desc,body,back='#inicio',backText='Inicio') => `<section class="wrap page"><a class="crumb" href="${back}">← ${backText}</a><h1>${title}</h1><p class="intro">${desc}</p>${body}</section>`;
const flowOptions = (list,unit) => list.map(j => choice(href(j.id,unit),j.label)).join('');
const isUme = hospital.name==='UME';
const routeKey = 'lymbika-public-v1-' + (isUme ? 'ume' : 'star');
const inicioTitulo = document.title;
let currentRoute = null;
try { currentRoute = JSON.parse(sessionStorage.getItem(routeKey)); } catch {}
function setRoute(value) {
  currentRoute = value;
  try {
    if (value) sessionStorage.setItem(routeKey, JSON.stringify(value));
    else sessionStorage.removeItem(routeKey);
  } catch {}
}
let activeIntent = journeys[0];
function intentPreview(j){
  return `<div><strong>${j.step}</strong><p class="muted small">${j.next}</p></div>${link(href(j.id),'Continuar →',true)}`;
}
function appointment(unit){
  const sel=leerSeleccion();
  if(!unit&&sel?.unitId)unit=specialty(sel.unitId);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Ciudad_Juarez'}).format(new Date());
  return page('Solicitar cita','Elige cuándo te gustaría acudir. El equipo tendría que confirmar el horario contigo.',`<form class="panel" id="appointment">${sel?`<div class="folder-summary"><span class="eyebrow">Valoración para</span><strong>${escapar(sel.paciente)}</strong><p>${escapar(describirSeleccion(sel))}</p></div>`:''}<label class="field">Especialidad<select name="unit" required><option value="">Elige una especialidad</option>${hospital.specialties.map(s=>`<option value="${s.id}" ${unit?.id===s.id?"selected":""}>${s.name}</option>`).join('')}</select></label><p class="muted" id="booking-price" aria-live="polite">${unit?consultationPrice(unit):""}</p><label class="field">Fecha preferida<input type="date" name="day" min="${today}" required></label><label class="field">Turno preferido<select name="shift"><option>Mañana</option><option>Tarde</option><option>Sin preferencia</option></select></label><p class="notice">Tu fecha es una preferencia. Confirma el horario con un asistente de salud.</p><button class="action">Revisar mi solicitud</button></form>`);
}
function consultationPrice(item){
  if(item.clinical){const c=PRECIOS.consultaRenal;return c?'Consulta renal · '+pesos(c.precio)+'. Estudios y laboratorios se cotizan aparte.':'Consulta renal · te damos el precio en pesos por WhatsApp. Estudios y laboratorios aparte.';}
  return 'Consulta de '+item.name.toLowerCase()+' · te damos el precio en pesos por WhatsApp.';
}
function surgeryForm(unit,procedure){
  if(unit&&!unit.procedures.length)return link(href('especialista',unit.id),'Preparar valoración',true);
  if(unit?.clinical)return link(href('especialista',unit.id),'Solicitar consulta de nefrología',true);

  const groups=(unit?[unit]:hospital.specialties.filter(item=>!item.clinical)).map(s=>`<optgroup label="${s.name}">${s.procedures.map((name,i)=>`<option value="${s.id}/${i}" ${name===procedure?'selected':''}>${name}</option>`).join('')}</optgroup>`).join('');
  return `<form class="surgery-form" id="surgery-form"><label class="field"><strong>¿Qué cirugía te indicaron?</strong><select required name="procedure"><option value="">Elige el procedimiento</option>${groups}</select></label><p class="surgery-price" aria-live="polite"></p><div class="toolbar"><button class="action" name="goal" value="valoracion">Agendar consulta</button><button class="secondary" name="goal" value="costo">Precio de mi cirugía</button></div></form>`;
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

    const e=name?matchingProcedures(name)[0]:null;
    form.querySelector('.surgery-price').innerHTML=!name?'':textoPrecio(e?precioEntrada(e):null);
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
// Precios en MXN: mismas tarifas (service_rate) que las landings de procedimiento de lymbika.com.
const PRECIOS = (typeof window!=='undefined'&&window.LYMBIKA_CATALOGO&&window.LYMBIKA_CATALOGO.precios)||{cirugias:{},consultaRenal:null,hemodialisis:null,consultaNeuro:null};
const pesos = n => '$'+Number(n).toLocaleString('es-MX',{maximumFractionDigits:0})+' MXN';
const precioDe = clave => (clave&&PRECIOS.cirugias&&PRECIOS.cirugias[clave])||null;
// El más barato de las técnicas de un procedimiento (se muestra como "desde").
function precioEntrada(e){
  const lista=e.opciones.map(o=>precioDe(o.clave)).filter(Boolean);
  if(!lista.length)return null;
  const p=lista.reduce((a,b)=>b.precio<a.precio?b:a);
  return {...p,desde:p.desde||lista.length>1};
}
function textoPrecio(p){
  if(!p)return 'Te damos el precio total en pesos por WhatsApp o llamada.';
  // Sin paquete de la sede en la landing: es el precio que publica lymbika.com y el asistente de salud confirma el de la sede.
  if(p.referencia)return `<strong class="price-tag">${p.desde?'Desde ':''}${pesos(p.precio)}</strong>, precio publicado en lymbika.com. Un asistente de salud te confirma el precio en ${escapar(hospital.name)}.${p.url?` <a href="${escapar(p.url)}" target="_blank" rel="noopener">Ver qué incluye</a>`:''}<br><small>Antes de operarte: consulta con el especialista y, según tu caso, estudios de imagen y laboratorios.</small>`;
  return `<strong class="price-tag">${p.desde?'Desde ':''}${pesos(p.precio)}</strong> en ${escapar(hospital.name)}${p.paquete?' · '+escapar(p.paquete):''}.${p.url?` <a href="${escapar(p.url)}" target="_blank" rel="noopener">Ver qué incluye</a>`:''}<br><small>Antes de operarte: consulta con el especialista y, según tu caso, estudios de imagen y laboratorios.</small>`;
}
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
// Palabras de uso común que no siempre están en los sinónimos de Strapi. Solo amplían la
// búsqueda (cualquiera de las alternativas cuenta); nunca agregan cirugías al catálogo.
const TERMINOS_COMUNES = {
  columna:['disco','lumbar','cervical','cuello','espalda'], espalda:['disco','lumbar'], ciatica:['disco','lumbar'],
  matriz:['histerectomia','utero'], utero:['matriz','histerectomia','miomas'], ovario:['quiste'],
  piedras:['calculos','litiasis'], rinon:['renal','ureter','nefrectomia'], renal:['rinon'],
  corazon:['cardiaco','stent','marcapasos','cateterismo'], venas:['varices'], varices:['venas'],
  parto:['cesarea','parto'], embarazo:['cesarea','parto','ectopico'], bebe:['cesarea','parto'],
  busto:['mamas','implantes','senos'], senos:['busto','implantes','mamas'], pechos:['busto','implantes'],
  ombligo:['umbilical'], ingle:['inguinal'], hiel:['vesicula'], biliar:['vesicula'],
  anginas:['amigdalas'], almorranas:['hemorroides'], panza:['abdominoplastia','abdomen','lipo'],
  grasa:['lipo','lipoma'], bolita:['lipoma'], prostata:['prostata'], tiroides:['tiroides'],
  rodilla:['rodilla','artroscopia'], cadera:['cadera'], hueso:['fractura','protesis'], fractura:['fractura']
};
const alternativas = t => [t,...(TERMINOS_COMUNES[t]||[])];
const contieneAlguna = (texto,t) => alternativas(t).some(a=>contiene(texto,a));
// Busca por nombre del paciente, nombre médico, técnica, sinónimos y especialidad, sin acentos.
function matchingProcedures(query,esp){
  const todos=normalizeTerm(query).split(' ').filter(Boolean);
  const terms=todos.filter(t=>!VACIAS.has(t));
  const usar=terms.length?terms:todos;
  if(!usar.length)return [];
  return entradas.filter(e=>!esp||e.especialidad?.slug===esp).map(e=>{
    const b=e.buscar,todo=b.paciente+' '+b.medico+' '+b.sinonimos+' '+b.especialidad;
    if(!usar.every(t=>contieneAlguna(todo,t)))return null;
    const puntos=usar.reduce((s,t)=>s+(contiene(b.paciente,t)?4:contiene(b.medico,t)?3:contiene(b.sinonimos,t)?2:1),0)+(e.destacado?1:0);
    return {e,puntos};
  }).filter(Boolean).sort((a,b)=>b.puntos-a.puntos).map(x=>x.e);
}
// Una búsqueda solo elige sola una cirugía si hay exactamente un resultado.
const unicoResultado = q => { const r=matchingProcedures(q); return r.length===1?r[0]:null; };
const etiquetaPrecio = e => { const p=precioEntrada(e); return p?`<em class="row-price">desde ${pesos(p.precio)}</em>`:''; };
function quoteRows(items){
  return items.map(e=>`<button type="button" class="procedure-row" data-pick="${escapar(e.id)}"><span><strong>${escapar(e.paciente)}</strong>${etiquetaPrecio(e)}<small>${escapar(e.medico)}${e.especialidad?' · '+escapar(e.especialidad.nombre):''}</small></span><span aria-hidden="true">›</span></button>`).join('');
}
const missingButton = '<button type="button" class="procedure-row missing-row" data-missing><span><strong>Mi cirugía no aparece</strong><small>Continúa con lo que dice tu indicación médica</small></span><span aria-hidden="true">›</span></button>';
function specialtyFilter(){
  if(especialidadesCatalogo.length<2)return '';
  return `<div class="filter-row" role="group" aria-label="Filtrar por especialidad"><button type="button" class="filter-chip" data-esp="" aria-pressed="true">Todas</button>${especialidadesCatalogo.map(s=>`<button type="button" class="filter-chip" data-esp="${escapar(s.slug)}" aria-pressed="false">${escapar(s.nombre)}</button>`).join('')}</div>`;
}
function quotePage(){
  return `<section class="quote-shell">${pasos(0)}<div class="quote-intro"><span class="kicker">Cirugías en ${escapar(hospital.name)}</span><h1>¿Qué cirugía<br>te indicaron?</h1><p>Busca por el nombre que conoces o por el que aparece en tu indicación médica.</p></div><div class="quote-paper"><label for="procedure-search">Buscar cirugía</label><div class="search-box"><span aria-hidden="true">⚲</span><input id="procedure-search" type="search" placeholder="Por ejemplo, vesícula, hernia o rodilla" autocomplete="off" enterkeyhint="search"></div>${specialtyFilter()}<div id="quote-results" aria-live="polite"></div><button type="button" class="text-btn" id="all-procedures">Ver todas las cirugías de ${escapar(hospital.name)}</button><div id="quote-selection" class="stage-in" hidden></div></div><a class="quote-help" href="#accion/asesor">Prefiero hablar con un asistente de salud</a></section>`;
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
  return [sel.libre?'No está en el catálogo · coordinación revisa la indicación':sel.medico!==sel.paciente?sel.medico:'',sel.tecnica?'Técnica: '+sel.tecnica:'',sel.especialidad||''].filter(Boolean).join(' · ');
}
function referenciaPrecio(sel){
  if(!sel)return '';
  if(sel.libre)return 'Revisamos tu indicación y te damos el precio total en pesos por WhatsApp o llamada.';
  const e=entradas.find(x=>x.id===sel.entrada);
  const p=precioDe(sel.clave)||(e?precioEntrada(e):null);
  return textoPrecio(p);
}
function continuarCon(sel,goal){
  guardarSeleccion(sel);
  const id=accion(goal)?goal:'costo';
  setRoute({goal:id,unitId:sel.unitId||undefined,topic:sel.paciente,seleccion:sel});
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
  return page(reason?motivo:'Hablar con coordinación',reason?'Elige cómo quieres revisar tu caso con neurocirugía. Pregunta cómo compartir tus estudios de forma segura.':'Te ayudamos a encontrar especialista y organizar estudios, cita, seguro y presupuesto.',`<section class="panel concise"><h2>¿Qué necesitas ahora?</h2><form id="concierge-form"><label class="field">${reason?'':'Especialidad (opcional)'}${reason?'':`<select name="unit"><option value="">Ayúdame a elegir</option><option value="red">Otra especialidad de la red</option>${hospital.specialties.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select>`}</label><div class="option-list"><button class="action" name="goal" value="especialista">Organizar una valoración</button><button class="secondary" name="goal" value="opinion">Pedir una segunda opinión</button><button class="secondary" name="goal" value="costo">Revisar un presupuesto</button></div></form><a class="text-btn" href="tel:+526561100446">Llamar al asistente de salud de Farmacia Lymbika</a><p class="small muted">Elige una opción para contactar al equipo.</p></section>`);
}
let pendingSearch='';
let pendingPick='';
const irACirugia = e => { location.hash='cirugia/'+encodeURIComponent(e.id); };
// Autocompletado predictivo (combobox ARIA): sugiere mientras escribes; con teclado,
// flechas + Enter; Esc cierra. Si la búsqueda es ambigua, muestra la lista y no elige.
function wireHomeSearch(){
  const form=document.querySelector('#home-search');
  if(!form)return;
  const input=form.elements.term;
  const lista=form.querySelector('#home-suggest');
  let opciones=[];let activa=-1;
  const cerrar=()=>{lista.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');activa=-1;};
  const marcar=i=>{
    activa=i;
    lista.querySelectorAll('[role=option]').forEach((li,j)=>li.setAttribute('aria-selected',String(j===i)));
    if(i>=0)input.setAttribute('aria-activedescendant','sug-'+i);else input.removeAttribute('aria-activedescendant');
  };
  const pintar=()=>{
    const q=input.value.trim();
    if(normalizeTerm(q).length<2){opciones=[];cerrar();return;}
    const r=matchingProcedures(q).slice(0,6);
    opciones=[...r.map(e=>({e})),{missing:true}];
    lista.innerHTML=(r.length?'':`<li class="suggest-empty" role="presentation">No encontramos “${escapar(q)}” en ${escapar(hospital.name)}.</li>`)+opciones.map((o,i)=>o.missing
      ?`<li id="sug-${i}" role="option" aria-selected="false" class="suggest-missing" data-i="${i}"><strong>${r.length?'No encuentro mi cirugía':'Solicitar información de esta cirugía'}</strong><small>Te ayudamos a confirmar si se realiza en ${escapar(hospital.name)}</small></li>`
      :`<li id="sug-${i}" role="option" aria-selected="false" data-i="${i}"><strong>${escapar(o.e.paciente)}</strong><small>${escapar(o.e.medico)}${o.e.especialidad?' · '+escapar(o.e.especialidad.nombre):''}</small></li>`).join('');
    lista.hidden=false;input.setAttribute('aria-expanded','true');marcar(-1);
  };
  const elegir=i=>{
    const o=opciones[i];if(!o)return;
    if(o.missing){pendingSearch=input.value.trim();pendingPick='__missing';location.hash='cotizar';return;}
    irACirugia(o.e);
  };
  input.addEventListener('input',pintar);
  input.addEventListener('focus',()=>{if(input.value.trim())pintar();});
  input.addEventListener('keydown',ev=>{
    if(lista.hidden&&ev.key==='ArrowDown'){pintar();}
    if(ev.key==='ArrowDown'){ev.preventDefault();marcar(Math.min(activa+1,opciones.length-1));}
    else if(ev.key==='ArrowUp'){ev.preventDefault();marcar(Math.max(activa-1,-1));}
    else if(ev.key==='Escape'){cerrar();}
    else if(ev.key==='Enter'&&activa>=0){ev.preventDefault();elegir(activa);}
  });
  lista.addEventListener('mousedown',ev=>ev.preventDefault());
  lista.addEventListener('click',ev=>{const li=ev.target.closest('[data-i]');if(li)elegir(Number(li.dataset.i));});
  input.addEventListener('blur',()=>setTimeout(cerrar,120));
  form.onsubmit=event=>{
    event.preventDefault();
    const q=input.value.trim();
    if(!q){input.focus();return;}
    const reason=reasonFor(q);
    if(reason){location.hash='concierge/'+reason.id;return;}
    const unico=unicoResultado(q);
    if(unico){irACirugia(unico);return;}
    pendingSearch=q;
    if(!matchingProcedures(q).length)pendingPick='__missing';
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
      html=`<div class="list-label">${esp?escapar(especialidadesCatalogo.find(s=>s.slug===esp)?.nombre):'Todos los procedimientos'}</div>${quoteRows(base)}`;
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
    quoteShell()?.querySelector('.progress-steps')?.replaceWith(htmlANodo(pasos(0)));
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
    const sel=seleccionDe(entrada,null);
    guardarSeleccion(sel);
    const objetivo='información y precio de '+minuscula(entrada.paciente);
    detail.innerHTML=`<div class="picked-card">${mediaFicha(entrada)}<p class="list-label">${escapar(entrada.especialidad?.nombre||'Procedimiento')} · ${escapar(hospital.name)}</p><h2 tabindex="-1">${escapar(entrada.paciente)}</h2>${entrada.medico!==entrada.paciente?`<p class="medical-name">${escapar(entrada.medico)}</p>`:''}<p class="surgery-price">${textoPrecio(precioEntrada(entrada))}</p><div class="wa-actions"><a class="action wa" href="#caso/${encodeURIComponent(entrada.id)}">Coordinar mi caso</a>${wa(objetivo,'secondary','WhatsApp directo')}<a class="secondary" href="tel:+${TEL}">Llamar</a></div></div><div class="pick-links"><button class="text-btn" type="button" id="change-procedure">Cambiar de cirugía</button></div>`;
    enfocarDetalle();
    backButton();
    activarVideos(detail);
  }
  function openMissing(){
    const texto=input.value.trim();
    hideResults();
    detail.innerHTML=`<p class="list-label">Mi cirugía no aparece</p><h2 tabindex="-1">Cuéntanos qué te indicaron</h2><p>Escríbelo como aparece en tu indicación o como te lo explicó tu médico. Coordinación lo revisa y confirma si se puede realizar en ${escapar(hospital.name)}.</p><form class="surgery-form" id="missing-form"><label class="field">Lo que dice tu indicación<textarea name="texto" rows="3" maxlength="160" required placeholder="Por ejemplo, hernioplastia inguinal derecha">${escapar(texto)}</textarea></label><label class="field">Especialidad, si la sabes<select name="esp"><option value="">No lo sé</option>${especialidadesCatalogo.map(s=>`<option value="${escapar(s.slug)}" ${s.slug===esp?'selected':''}>${escapar(s.nombre)}</option>`).join('')}</select></label><p class="small muted">No escribas nombres ni datos personales.</p><button type="submit" class="action wa">Enviar por WhatsApp</button></form><div class="pick-links"><button class="text-btn" type="button" id="change-procedure">Volver a buscar</button></div>`;
    quoteShell()?.querySelector('.progress-steps')?.replaceWith(htmlANodo(pasos(1)));
    const form=detail.querySelector('#missing-form');
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const nombre=form.elements.texto.value.trim().slice(0,160);
      if(!nombre)return;
      window.open(enlaceWhatsapp('información y precio de: '+nombre),'_blank','noopener');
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
  const elegida=pendingPick&&pendingPick!=='__missing'?entradas.find(e=>e.id===pendingPick):null;
  const faltante=pendingPick==='__missing';
  pendingPick='';
  if(elegida){pendingSearch='';openEntry(elegida);return;}
  if(pendingSearch){
    input.value=pendingSearch;
    pendingSearch='';
    showResults();
    // Ambigua: se muestra la lista y la persona elige. Sin resultados: puede pedir información.
    if(faltante)openMissing();
    else input.focus();
  }
}
const quoteShell = () => document.querySelector('.quote-shell');
function htmlANodo(s){const t=document.createElement('template');t.innerHTML=s.trim();return t.content.firstChild;}
function costs(){
  const grupos=new Map();
  entradas.forEach(e=>{const k=e.especialidad?.nombre||'Otras cirugías';if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(e);});
  const filas=lista=>lista.map(e=>{const p=precioEntrada(e);return `<a class="price-row" href="#cirugia/${encodeURIComponent(e.id)}"><span>${escapar(e.paciente)}</span><strong>${p?(p.desde?'Desde ':'')+pesos(p.precio):'Precio por WhatsApp'}</strong></a>`;}).join('');
  const cirugias=[...grupos.entries()].sort(ordenEsp).map(([esp,lista])=>`<section class="panel price-group"><h2>${escapar(esp)}</h2>${filas(lista)}</section>`).join('');
  return page('Precios en pesos',`Precios en ${escapar(hospital.name)} en pesos mexicanos (MXN), los mismos que publica Lymbika en cada procedimiento. Se confirman después de la consulta con el especialista.`,`<div class="price-groups">${cirugias}</div>${specialty('nefrologia')?bloqueRenal():''}<p class="small muted">Estudios de imagen y laboratorios se cotizan aparte. ${wa('conocer el precio de una cirugía','action wa','Pedir mi presupuesto por WhatsApp')}</p>`);
}
const enlaceWhatsapp = objetivo => 'https://wa.me/'+TEL+'?text=' + encodeURIComponent('Hola, quiero ' + objetivo + ' en ' + hospital.name + ', Ciudad Juárez.');
function contacto(objetivo, tema, preferencia='') {
  return `<section class="panel prep-wrap contact-card">
    <div class="contact-head"><span class="eyebrow">Siguiente paso</span><h2>Escríbenos o llámanos</h2>
    <p>Un asistente de salud de Lymbika te responde para ${escapar(objetivo)}${tema?' de <strong>'+escapar(tema)+'</strong>':''}.</p>
    ${preferencia ? '<p class="muted">' + escapar(preferencia) + '</p>' : ''}</div>
    <div class="contact-buttons"><a class="action wa" href="${enlaceWhatsapp(objetivo)}" target="_blank" rel="noopener noreferrer">Continuar por WhatsApp</a>
    <a class="secondary" href="tel:+${TEL}">Llamar al ${TEL_VISIBLE}</a></div>
    <p class="small muted">El mensaje solo lleva la sede y lo que necesitas; tú decides cuándo enviarlo. Pide al asistente de salud un canal seguro antes de compartir estudios o documentos.</p>
  </section>`;
}
const RENAL={
  consulta:['Consulta renal','agendar una consulta renal','valoracion'],
  hemodialisis:['Hemodiálisis','pedir información de hemodiálisis','asesor'],
  otro:['Otro servicio de nefrología','consultar otro servicio de nefrología','asesor']
};
// "Quién te atiende": médicos de la red con tarifas o consultorio en la sede (los pone el servidor).
const DOCTORES = (typeof window!=='undefined'&&window.LYMBIKA_CATALOGO&&Array.isArray(window.LYMBIKA_CATALOGO.precios?.doctores))?window.LYMBIKA_CATALOGO.precios.doctores.slice().sort((a,b)=>(/neuro|columna/i.test(b.especialidad||'')?1:0)-(/neuro|columna/i.test(a.especialidad||'')?1:0)):[];
function bloqueDoctores(){
  if(!DOCTORES.length)return '';
  return `<section class="wrap doctors revela" aria-labelledby="doctores-titulo"><h2 id="doctores-titulo">Quién te atiende en ${escapar(hospital.name)}</h2><p class="muted">Especialistas de la red Lymbika. Toca a tu médico para ver su perfil.</p><div class="doctor-grid">${DOCTORES.map(tarjetaDoctor).join('')}</div></section>`;
}
// Neurocirugía es la especialidad principal en ambas sedes: va justo después del buscador.
const esNeuro = esp => /neuro|columna/.test(normalizeTerm((esp?.slug||'')+' '+(esp?.nombre||'')));
const tarjetaDoctor = d => `<a class="doctor-card" href="/doctor/${encodeURIComponent(d.slug)}"><img loading="lazy" src="${escapar(d.foto)}"${d.encuadre?` style="object-position:${escapar(d.encuadre)}"`:''} alt="${escapar(d.nombre)}" onerror="this.closest('a').remove()"><strong>${escapar(d.nombre)}</strong>${d.especialidad?`<small>${escapar(d.especialidad)}</small>`:''}</a>`;
// Gancho del inicio: neurocirugía como escalera de atención de la columna, de menor a mayor:
// consulta → infiltración → cirugía de hernia de disco lumbar. Cada tarjeta trae el precio de
// lo que nombra (antes "Cirugía de columna, desde" tomaba el mínimo de neurocirugía y, al
// sumarse la infiltración, anunciaba una cirugía a $29,999). Las tarjetas de procedimiento
// abren su ficha; "otra indicación" queda como línea discreta debajo.
// Se buscan por el servicio de lymbika.com ligado; el nombre es respaldo si cambia el slug.
const entradaNeuro = (slug,consulta) => entradas.find(e=>e.opciones.some(o=>o.servicio===slug)) || matchingProcedures(consulta).find(e=>esNeuro(e.especialidad)) || null;
function bloqueNeuro(){
  const c=PRECIOS.consultaNeuro;
  const tarjeta=(href,titulo,precio,nota)=>`<a class="renal-card" href="${escapar(href)}"${href.startsWith('https:')?' target="_blank" rel="noopener noreferrer"':''}><strong>${titulo}</strong>${precio?`<span class="price-tag">${precio}</span>`:''}<small>${nota}</small></a>`;
  const procedimiento=(e,titulo,nota)=>{
    if(!e)return '';
    const p=precioEntrada(e);
    return tarjeta('#cirugia/'+encodeURIComponent(e.id),titulo,p?(p.desde?'Desde ':'')+pesos(p.precio):'',nota);
  };
  const infiltracion=entradaNeuro('infiltracion-de-columna','infiltracion columna');
  const lumbar=entradaNeuro('cirugia-de-hernias-lumbares','hernia disco lumbar');
  const v=videoEntrada(lumbar)||videoEntrada(infiltracion);
  return `<section class="renal neuro-hook${v?' con-video':''}" aria-labelledby="neuro-titulo">${v?videoHtml(v,'neuro-video'):''}<h2 id="neuro-titulo">Neurocirugía y columna</h2><div class="renal-grid">${tarjeta(enlaceWhatsapp(NEURO.consulta[1]),'Consulta de neurocirugía',c?pesos(c.precio):'','Hernia de disco, ciática, dolor de espalda o cuello')}${procedimiento(infiltracion,'Infiltración de columna','Procedimiento sin cirugía abierta, si el especialista lo indica')}${procedimiento(lumbar,'Cirugía de hernia de disco lumbar','Cirugía de columna en '+escapar(hospital.name))}</div><p class="neuro-otro">¿Otra indicación, como tumor cerebral o neuralgia del trigémino? ${wa(NEURO.otro[1],'','Hablar con un asistente de salud')}</p></section>`;
}
const NEURO={
  consulta:['Consulta de neurocirugía','agendar una consulta de neurocirugía','valoracion'],
  estudios:['Revisión de estudios de columna','que un neurocirujano revise mis estudios','estudios'],
  otro:['Otro servicio de neurocirugía','consultar otro servicio de neurocirugía','asesor']
};
function bloqueRenal(){
  const c=PRECIOS.consultaRenal,h=PRECIOS.hemodialisis;
  const tarjeta=(id,titulo,precio,nota)=>`<a class="renal-card" href="${escapar(enlaceWhatsapp(RENAL[id][1]))}" target="_blank" rel="noopener noreferrer"><strong>${titulo}</strong>${precio?`<span class="price-tag">${precio}</span>`:''}<small>${nota}</small></a>`;
  return `<section class="renal" aria-labelledby="renal-titulo"><h2 id="renal-titulo">Nefrología</h2><div class="renal-grid">${tarjeta('consulta','Consulta renal',c?pesos(c.precio):'','Estudios y laboratorios se cotizan aparte')}${tarjeta('hemodialisis','Hemodiálisis',h?(h.desde?'Desde ':'')+pesos(h.precio)+' por sesión':'','Sesión o programa mensual')}${tarjeta('otro','Otro','','Catéter, biopsia u otra indicación de tu nefrólogo')}</div></section>`;
}
function insurance(){
  const sel=leerSeleccion();
  setRoute({goal:'seguro',unitId:sel?.unitId,topic:sel?.paciente,seleccion:sel||undefined});
  return myRoute();
}
/* Accesos rápidos de "Encuentra tu cirugía": solo los que tienen resultados en el catálogo de esta sede. */
const TERMINOS_ACCESO=['Columna','Vesícula','Hernia','Cesárea','Rodilla','Matriz','Próstata','Várices','Apéndice','Cadera','Tiroides','Hemorroides','Hombro'];
const ACCESOS_CIRUGIA=Object.fromEntries(TERMINOS_ACCESO.filter(t=>matchingProcedures(t).length).slice(0,8).map(t=>[normalizeTerm(t).replace(/ /g,'-'),t]));
/* "Conoce la sede": fotos propias de cada hospital en public/unidades/. UME: poner las de su
   perfil de Google Business (con permiso de UME) como ume-*.jpg y listarlas aquí; sin fotos no se muestra. */
const FOTOS_POR_SEDE={
  star:[
    ['sede-fachada.jpg','Fachada de Star Médica','Star Médica · Ciudad Juárez'],
    ['sede-laboratorio.jpg','Entrada del área de laboratorio e imagenología','Laboratorio e imagenología'],
    ['sede-consultorios.jpg','Área de consultorios','Área de consultorios'],
  ],
  ume:[]
};
const FOTOS_SEDE=FOTOS_POR_SEDE[isUme?'ume':'star'];
function galeriaSede(){
  return `<section class="wrap hospital-gallery" aria-labelledby="hospital-photos"><h2 id="hospital-photos">Conoce la sede</h2><div>${FOTOS_SEDE.map(([archivo,alt,pie])=>`<figure><img loading="lazy" src="/unidades/${archivo}" alt="${alt}"><figcaption>${pie}</figcaption></figure>`).join('')}</div></section>`;
}
const ordenEsp=(a,b)=>(esNeuro({nombre:b[0]})?1:0)-(esNeuro({nombre:a[0]})?1:0)||a[0].localeCompare(b[0],'es');
// Todas las cirugías de la sede, por especialidad: selector visual y contenido para buscadores.
// Catálogo a la vista desde el inicio: una fila por especialidad que se desliza de lado,
// con la foto del procedimiento (la misma de lymbika.com) y su precio en MXN. La tarjeta
// abre la ficha, donde está "Hablar con un asistente de salud"; así la lista no se llena de botones.
const FOTOS = (typeof window!=='undefined'&&window.LYMBIKA_CATALOGO&&window.LYMBIKA_CATALOGO.precios&&window.LYMBIKA_CATALOGO.precios.fotos)||{};
const fotoEntrada = e => e.opciones.map(o=>FOTOS[o.clave]).find(Boolean)||null;
// ── Video: el mismo del hero de la landing de lymbika.com (mp4 de 1 a 5 MB en CloudFront) ──
// Nunca se descarga con la página: el <video> nace sin src (data-src) y activarVideos() se
// lo pone cuando entra en pantalla, y lo pausa al salir. Con ahorro de datos o movimiento
// reducido se queda en el póster (foto fija). Sin sonido y en bucle, como en la landing.
const VIDEOS = (typeof window!=='undefined'&&window.LYMBIKA_CATALOGO&&window.LYMBIKA_CATALOGO.precios&&window.LYMBIKA_CATALOGO.precios.videos)||{};
const videoEntrada = e => e?e.opciones.map(o=>VIDEOS[o.clave]).find(Boolean)||null:null;
const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData;
const videoHtml = (v,clase) => `<video class="${clase}" data-src="${escapar(v.src)}"${v.poster?` poster="${escapar(v.poster)}"`:''} muted loop playsinline preload="none" disablepictureinpicture aria-hidden="true" tabindex="-1"></video>`;
function mediaFicha(e){
  const v=videoEntrada(e),f=fotoEntrada(e);
  if(v)return `<div class="ficha-media">${videoHtml(v,'ficha-video')}</div>`;
  return f?`<div class="ficha-media"><img src="${escapar(f)}" alt="" onerror="this.parentNode.remove()"></div>`:'';
}
let observadorVideos=null;
function activarVideos(raiz=document){
  if(sinMovimiento()||!('IntersectionObserver' in window))return;
  observadorVideos??=new IntersectionObserver(lista=>lista.forEach(({target:v,isIntersecting})=>{
    if(isIntersecting){if(!v.src&&v.dataset.src)v.src=v.dataset.src;v.play().catch(()=>{});}
    else if(!v.paused)v.pause();
  }),{rootMargin:'120px 0px'});
  raiz.querySelectorAll('video[data-src]').forEach(v=>observadorVideos.observe(v));
}
// ── Movimiento al hacer scroll: cada sección del inicio aparece al entrar en pantalla ──
let observadorRevela=null;
function revelar(raiz=document){
  const piezas=raiz.querySelectorAll('.revela');
  if(sinMovimiento()||!('IntersectionObserver' in window)){piezas.forEach(n=>n.classList.add('visible'));return;}
  observadorRevela??=new IntersectionObserver(lista=>lista.forEach(({target,isIntersecting})=>{
    if(!isIntersecting)return;
    target.classList.add('visible');
    observadorRevela.unobserve(target);
    // Primera fila del catálogo: un empujón de lado para mostrar que se desliza.
    const carril=target.querySelector?.('.cx-carril');
    if(carril&&carril.scrollWidth>carril.clientWidth+40){
      setTimeout(()=>carril.scrollBy({left:72,behavior:'smooth'}),700);
      setTimeout(()=>carril.scrollBy({left:-72,behavior:'smooth'}),1300);
    }
  }),{threshold:.12});
  piezas.forEach(n=>observadorRevela.observe(n));
}
function tarjetaCirugia(e){
  const p=precioEntrada(e),f=fotoEntrada(e);
  return `<a class="cx-card" href="#cirugia/${encodeURIComponent(e.id)}"><span class="cx-foto">${f?`<img loading="lazy" src="${escapar(f)}" alt="" onerror="this.remove()">`:''}</span><span class="cx-body"><strong>${escapar(e.paciente)}</strong>${p?`<span class="cx-precio">${p.desde?'Desde ':''}${pesos(p.precio)}</span>`:'<span class="cx-sin">Precio con un asistente de salud</span>'}</span></a>`;
}
// ── "¿Qué te indicaron?": mosaicos por área del cuerpo, antes de las filas ──
// Cada mosaico junta las búsquedas de su área (matchingProcedures, que ya amplía con
// TERMINOS_COMUNES) y solo aparece si tiene cirugías en esta sede. Íconos de línea propios,
// en SVG dentro del código (sin emojis ni imágenes de banco); toman el color del texto.
const svgIcono = trazos => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${trazos}</svg>`;
const ICONOS={
  columna:'<rect x="8.5" y="2.5" width="7" height="4" rx="1.6"/><rect x="8" y="10" width="8" height="4" rx="1.6"/><rect x="8.5" y="17.5" width="7" height="4" rx="1.6"/><path d="M12 6.5V10M12 14v3.5M5.5 4.5h3M15.5 4.5h3M5 12h3M16 12h3M5.5 19.5h3M15.5 19.5h3"/>',
  vesicula:'<path d="M15 2.5c.4 1.8-.3 3.3-1.6 4.3"/><path d="M13.4 6.8c3.4.9 5.6 4.2 5 7.8-.6 3.6-3.8 6-7.3 5.4-3.6-.6-5.8-3.9-5-7.3.7-3 3.7-6.2 7.3-5.9z"/><circle cx="10.8" cy="14.6" r="1.4"/><circle cx="14" cy="15.8" r=".9"/>',
  hernias:'<path d="M7 2.5v5.5c0 3-2 5.2-2 8.5v5M17 2.5v5.5c0 3 2 5.2 2 8.5v5"/><circle cx="12" cy="10" r=".7"/><path d="M8.6 15.5c.6 2 1.9 3 3.4 3s2.8-1 3.4-3"/><path d="M9.5 15.5h5"/>',
  embarazo:'<circle cx="10.5" cy="4" r="2"/><path d="M9.5 7.5C8.3 10.8 8 15.5 8.6 21.5"/><path d="M11.4 7.5c1 .8 1.5 1.9 1.4 3 3.1.9 4.7 3.3 4.2 5.6-.4 1.8-2.4 2.7-5 2.4l.3 3"/>',
  rodilla:'<path d="M9 2.5l1.2 7.3M14.6 21.5l-1.4-7.6"/><path d="M8 11.2c1.4-1.7 5.4-1.9 7.2-.3 1.1 1 .8 2.6-.6 3.2-1.8.7-4.7.7-6.1-.3-.9-.6-1.1-1.8-.5-2.6z"/><circle cx="16.6" cy="9.4" r="1.4"/>',
  busto:'<path d="M6.5 2.5c0 3 .5 5.2 1.2 7.3-1.2 3.4-1.6 7.3-1 11.7M17.5 2.5c0 3-.5 5.2-1.2 7.3 1.2 3.4 1.6 7.3 1 11.7"/><path d="M7.7 9.8c1.2 1.7 3.2 1.8 4.3.5 1.1 1.3 3.1 1.2 4.3-.5"/><circle cx="12" cy="16" r=".6"/>',
  rinon:'<path d="M15.5 3c-3.6 0-6 3.4-6 8.5S11.9 20 15.5 20c2.5 0 4-2.1 4-4.9 0-1.8-1.6-2.4-1.6-3.6s1.6-1.8 1.6-3.6C19.5 5.1 18 3 15.5 3z"/><path d="M9.7 11.5H7c-1.4 0-2.5 1.1-2.5 2.5v7.5"/>',
  corazon:'<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.8a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10.2-7.5 10.2z"/><path d="M6 13h2.8l1.4-2.4 2 4.8 1.4-2.4H18"/>',
  otra:'<path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7.5a3 3 0 0 1-3 3h-6.5L6 20.5v-4H7a3 3 0 0 1-3-3z"/><path d="M10 8.2a2 2 0 1 1 2.9 1.8c-.6.3-.9.8-.9 1.4"/><circle cx="12" cy="13.6" r=".4" fill="currentColor"/>'
};
const MOSAICOS=[
  // Los sinónimos amplios ("cuello", "implantes") traían lipo de papada o marcapasos: se acota por especialidad.
  {id:'columna',titulo:'Columna y espalda',buscar:['columna','espalda'],solo:e=>esNeuro(e.especialidad)},
  {id:'vesicula',titulo:'Vesícula',buscar:['vesícula']},
  // "hernia de disco" es de columna, no de pared abdominal.
  {id:'hernias',titulo:'Hernias',buscar:['hernia'],quitar:e=>esNeuro(e.especialidad)},
  {id:'embarazo',titulo:'Embarazo y parto',buscar:['embarazo','parto','cesárea']},
  {id:'rodilla',titulo:'Rodilla y cadera',buscar:['rodilla','cadera']},
  {id:'busto',titulo:'Busto y abdomen',buscar:['busto','abdomen','abdominoplastia'],solo:e=>e.especialidad?.slug==='cirugia-plastica'},
  {id:'rinon',titulo:'Riñón y próstata',buscar:['riñón','próstata']},
  {id:'corazon',titulo:'Corazón',buscar:['corazón']}
];
function resultadosMosaico(m){
  const vistos=new Map();
  m.buscar.forEach(q=>matchingProcedures(q).forEach(e=>{if(!(m.quitar&&m.quitar(e))&&(!m.solo||m.solo(e)))vistos.set(e.id,e);}));
  return [...vistos.values()];
}
const MOSAICOS_SEDE=MOSAICOS.filter(m=>resultadosMosaico(m).length);
function mosaicos(){
  if(!MOSAICOS_SEDE.length)return '';
  const tile=(m,i)=>`<button type="button" class="mz-tile" style="--i:${i}" data-mz="${m.id}" aria-pressed="false" aria-controls="mz-resultado"><span class="mz-ico">${svgIcono(ICONOS[m.id])}</span><strong>${escapar(m.titulo)}</strong></button>`;
  const otra=`<a class="mz-tile mz-otra" href="#caso"><span class="mz-ico">${svgIcono(ICONOS.otra)}</span><strong>Otra o no sé</strong><small>Te orientamos</small></a>`;
  return `<section class="wrap mz revela" aria-labelledby="mz-titulo"><h2 id="mz-titulo">¿Qué te indicaron?</h2><p class="muted">Toca el área y te mostramos sus cirugías en ${escapar(hospital.name)}.</p><div class="mz-grid">${MOSAICOS_SEDE.map(tile).join('')}${otra.replace('class="mz-tile mz-otra"',`class="mz-tile mz-otra" style="--i:${MOSAICOS_SEDE.length}"`)}</div><div id="mz-resultado" class="mz-resultado" hidden></div></section>`;
}
function mostrarMosaico(id){
  const res=document.querySelector('#mz-resultado'),filas=document.querySelector('#cx-filas');
  if(!res)return;
  const m=MOSAICOS_SEDE.find(x=>x.id===id);
  document.querySelectorAll('[data-mz]').forEach(b=>b.setAttribute('aria-pressed',String(!!m&&b.dataset.mz===id)));
  if(!m){res.hidden=true;res.innerHTML='';if(filas)filas.hidden=false;return;}
  const lista=resultadosMosaico(m);
  res.innerHTML=`<div class="mz-res-head"><h3>${escapar(m.titulo)} <small>${lista.length===1?'1 cirugía':lista.length+' cirugías'}</small></h3><button type="button" class="text-btn" data-mz-todas>Ver todas las cirugías</button></div><div class="mz-res-grid">${lista.map(tarjetaCirugia).join('')}</div>`;
  res.hidden=false;
  if(filas)filas.hidden=true;
  res.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function catalogoInicio(){
  const lista=[...entradas].sort((a,b)=>((b.destacado?1:0)-(a.destacado?1:0))||((precioEntrada(b)?1:0)-(precioEntrada(a)?1:0))||a.paciente.localeCompare(b.paciente,'es'));
  if(!lista.length)return '';
  const grupos=new Map();
  lista.forEach(e=>{const k=e.especialidad?.nombre||'Otras cirugías';if(!grupos.has(k))grupos.set(k,{neuro:esNeuro(e.especialidad),items:[]});grupos.get(k).items.push(e);});
  const filas=[...grupos.entries()].sort((a,b)=>(b[1].neuro-a[1].neuro)||(b[1].items.length-a[1].items.length)||a[0].localeCompare(b[0],'es'));
  return `<section class="wrap cx revela" id="cx-filas" aria-labelledby="cx-titulo"><div class="cx-head"><h2 id="cx-titulo">Cirugías en ${escapar(hospital.name)}</h2><p class="muted">Precios en pesos (MXN). Desliza cada fila y toca una cirugía para ver qué incluye.</p></div>${filas.map(([nombre,g],i)=>`<div class="cx-fila" style="--acento:var(--c${i%6+1})"><h3>${escapar(nombre)}<small>${g.items.length}</small></h3><div class="cx-carril">${g.items.map(tarjetaCirugia).join('')}</div></div>`).join('')}</section>`;
}
function catalogoSede(){
  const grupos=new Map();
  entradas.forEach(e=>{const k=e.especialidad?.nombre||'Otras cirugías';if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(e);});
  if(!grupos.size)return '';
  return `<section class="wrap seo-catalog" aria-labelledby="catalogo-titulo"><h2 id="catalogo-titulo">Cirugías que coordinamos en ${escapar(hospital.name)}</h2><p class="muted">Elige la tuya para ver qué sigue. Si no aparece, <a href="#cotizar">pide información</a>.</p><div class="seo-catalog-grid">${[...grupos.entries()].sort(ordenEsp).map(([esp,lista])=>`<div><h3>${escapar(esp)}</h3><ul>${lista.map(e=>`<li><a href="#cirugia/${encodeURIComponent(e.id)}">${escapar(e.paciente)}${etiquetaPrecio(e)}</a></li>`).join('')}</ul></div>`).join('')}</div></section>`;
}
function home(){
  const choices = items => items.map(j=>`<button type="button" class="choice" data-intent="${j.id}" aria-pressed="${j===activeIntent}">${j.label}<b aria-hidden="true">›</b></button>`).join('');
  const previa=leerSeleccion();
  return `<section class="editorial"><div class="wrap editorial-grid"><div class="editorial-copy"><h1><span class="kicker">Cirugías en ${escapar(hospital.name)} · Ciudad Juárez</span>¿Qué cirugía <em>te indicaron?</em></h1><p>Precio en pesos, consulta con el especialista, estudios y laboratorios. Un asistente de salud te acompaña en cada paso.</p><form id="home-search" class="home-search" role="search" autocomplete="off"><label for="home-procedure">Escribe el nombre de tu cirugía</label><div class="combo"><span class="combo-icon" aria-hidden="true"></span><input type="search" id="home-procedure" name="term" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="home-suggest" placeholder="Vesícula, hernia, rodilla…" enterkeyhint="search"><button class="action">Buscar</button></div><ul id="home-suggest" class="suggest" role="listbox" aria-label="Cirugías sugeridas" hidden></ul></form><div class="direct-picks" aria-label="Búsquedas frecuentes">${Object.entries(ACCESOS_CIRUGIA).map(([id,nombre])=>`<a href="#cotizar/${id}">${nombre}</a>`).join('')}</div>${leerCaso()?`<a class="resume-card" href="/case/${encodeURIComponent(leerCaso().token)}"><small>Tu caso</small><strong>${escapar(leerCaso().folio)} · ${escapar(leerCaso().paciente)}</strong><span aria-hidden="true">→</span></a>`:previa?`<a class="resume-card" href="#mi-ruta"><small>Continuar con</small><strong>${escapar(previa.paciente)}</strong><span aria-hidden="true">→</span></a>`:''}</div><figure class="operating"><img src="${assets.team}" fetchpriority="high" alt="Equipo quirúrgico durante una intervención">${isUme?'<figcaption>Imagen ilustrativa</figcaption>':''}</figure></div></section>
  <div class="wrap">${bloqueNeuro()}</div>
  ${mosaicos()}
  ${catalogoInicio()}
  <section class="wrap home-actions revela" aria-labelledby="home-actions-title"><h2 id="home-actions-title">¿Qué necesitas hoy?</h2><div class="concierge-actions grid">${tarjetasAcciones()}</div></section>
  <section class="wrap access-strip" aria-label="Otros accesos"><a href="#concierge">Aún no sé qué cirugía necesito →</a><a href="#cotizar">Ver todas las cirugías de ${escapar(hospital.name)} →</a></section>
  ${bloqueDoctores()}
  ${FOTOS_SEDE.length?galeriaSede():''}
  <section class="wrap guide-area"><button class="listen" type="button" data-access="voice">Escuchar opciones</button><span role="status" id="voice-status"></span></section>`;

}
function unit(item){
  if(item.clinical)return page('Nefrología',`Consulta renal y hemodiálisis en ${escapar(hospital.name)}.`,bloqueRenal());
  return page(item.name,item.lead,`<div class="split"><div class="stack"><section class="panel"><h2>¿Qué quieres consultar?</h2><div class="rows">${[...item.topics,...item.procedures].map((topic,index)=>row('#tema/'+item.id+'/'+index,topic,index<item.topics.length?'Motivo de valoración':'Procedimiento')).join('')}</div></section><section class="panel"><span class="eyebrow">Equipo de atención</span>${row('#perfil/'+item.id,item.doctor || 'Perfil de especialidad',item.doctor?'Profesional de la red Lymbika · Participación en esta sede por confirmar':'Profesional por confirmar')}</section></div><aside class="panel"><span class="eyebrow">Orientación guiada</span><h2>Inicia tu atención</h2><p>${consultationPrice(item)}</p>${surgeryForm(item)}<div class="option-list">${link('#apartar/'+item.id,'Solicitar cita')}<details><summary>Otras opciones de atención</summary>${flowOptions(journeys,item.id)}</details></div></aside></div>`,'#especialidades','Especialidades');
}
function profile(item){
  return page(item.doctor||'Perfil de especialidad',item.name,`<div class="split"><section class="panel"><span class="eyebrow">Ficha de presentación</span><h2>Áreas de atención</h2><p>${item.lead}</p><p>${item.topics.join(' · ')}</p><details><summary>Procedimientos para consultar</summary><p>${item.procedures.join(' · ')}</p></details><details><summary>Agenda y sede de valoración</summary><p>Coordinación confirmaría agenda, profesional y sede para cada caso.</p></details></section><aside class="panel"><h2>Solicita una valoración</h2><p>${consultationPrice(item)}</p><p>Revisa qué información preparar y cómo continuaría tu solicitud.</p>${link('#accion/valoracion','Solicitar valoración',true)}</aside></div>`,'#unidad/'+item.id,item.name);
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
  return page('Asistente de orientación','Selecciona lo que necesitas. Para una emergencia, llama al 911 en México.',`<div class="split"><section class="panel"><div class="dialogue"><div class="message mine">${j.label}</div><div class="message">${j.question}</div>${item||general?`<div class="message mine">${title}</div><div class="message">¿Qué opción describe mejor lo que necesitas?</div>`:''}</div>
  ${item||general?`<form id="route-form"><label class="field"><strong>Tu situación</strong><select name="context"><option value="">Lo indicaré después</option>${questions[j.id].map((q,i)=>`<option value="${i}">${q}</option>`).join('')}</select></label>${item&&['diagnostico','opinion','cirugia','costo'].includes(j.id)?`<label class="field">Tema<select name="topic"><option value="">Sin especificar</option>${(j.id==='cirugia'||j.id==='costo'?item.procedures:item.topics).map(v=>`<option>${v}</option>`).join('')}</select></label>`:''}<button class="action">Preparar mi ruta</button></form><div class="toolbar">${link(href(j.id),'Cambiar especialidad')}</div>`:`<div class="option-list">${options}</div>`}</section><aside class="panel"><span class="eyebrow">Tu siguiente paso</span><h2>${j.step}</h2><p>${j.next}</p>${j.id==='estudios'?'<div class="notice">Compartir estudios requerirá un canal seguro habilitado por el equipo. </div>':''}${item?link('#unidad/'+item.id,'Explorar '+item.name):''}</aside></div>`,item?'#unidad/'+item.id:'#inicio',item?item.name:'Inicio');
}
function myRoute() {
  if (!currentRoute) return page('Mi solicitud','Busca tu cirugía o elige lo que necesitas.',`<div class="concierge-actions grid">${tarjetasAcciones()}</div><p>${link('#cotizar','Buscar mi cirugía',true)}</p>`);
  const motivos = {costo:'solicitar un presupuesto',opinion:'pedir una segunda opinión',especialista:'solicitar una valoración',estudios:'consultar cómo entregar mis estudios',cirugia:'revisar mi indicación de cirugía'};
  const a = accion(currentRoute.goal);
  const objetivo = currentRoute.objetivo || (a ? a[2] : currentRoute.dateRequest ? 'consultar fechas para cirugía' : motivos[currentRoute.jId] || 'pedir orientación');
  const titulo = currentRoute.titulo || (a ? a[1] : 'Tu solicitud');
  const sel = currentRoute.seleccion;
  const tema = sel?.paciente || currentRoute.topic || specialty(currentRoute.unitId)?.name;
  const resumen = sel ? `<div class="picked-card summary"><p class="list-label">Tu cirugía · ${escapar(hospital.name)}</p><strong>${escapar(sel.paciente)}</strong>${describirSeleccion(sel)?`<p class="medical-name">${escapar(describirSeleccion(sel))}</p>`:''}${currentRoute.goal==='costo'||currentRoute.goal==='seguro'?`<p class="surgery-price">${referenciaPrecio(sel)}</p>`:''}<div class="pick-links"><a href="#cirugia/${encodeURIComponent(sel.entrada||'')}" ${sel.entrada?'':'hidden'}>Cambiar técnica</a><a href="#cotizar">Cambiar de cirugía</a></div></div>` : '';
  const otras = ACCIONES.filter(x=>x[0]!==currentRoute.goal).map(([id,etiqueta])=>`<a class="chip" href="#accion/${id}">${etiqueta}</a>`).join('');
  return `<section class="wrap page route-page">${pasos(2)}<h1>${escapar(titulo)}</h1><p class="intro">Ya casi: ${escapar(objetivo)} en ${escapar(hospital.name)}. El equipo confirma costos y disponibilidad contigo.</p><div class="route-grid"><div>${resumen}${contacto(objetivo,tema,currentRoute.booking ? currentRoute.context : '')}</div><aside class="panel other-actions"><h2>¿Necesitas algo más?</h2><div class="chips">${otras}</div><button class="text-btn" data-act="clear">Borrar mi selección</button></aside></div></section>`;
}
// ── Triage guiado: "Coordinar mi caso" (dic-2026) ──
// Lo inicial lo resuelve el subsitio sin IA y sin texto libre de un bot: señales de alarma
// primero, luego qué necesita, si ya lo revisó un médico, estudios y forma de pago. Con sus
// datos se crea el caso en Strapi (/api/unidades/caso → intake de casos, source unidad:<sede>)
// y se pasa a WhatsApp al 656 110 0446 con el folio y el resumen, para que el asistente de salud lo reciba
// ordenado. El asistente del dashboard lo ve en "Hoy" y propone el seguimiento; una persona
// decide. Si el alta falla, se ofrece el mismo resumen por WhatsApp sin folio.
const ALARMAS=['Dolor de pecho o falta de aire','Sangrado abundante','Dolor muy fuerte que no se calma con medicamento','Fiebre alta con dolor','Pérdida de fuerza en las piernas o no poder controlar la orina','Desmayo o confusión'];
const PREGUNTAS=[
  {id:'necesidad',titulo:'¿Qué necesitas?',opciones:[['cost','Saber el precio y qué incluye'],['assessment','Una consulta con el especialista'],['second_opinion','Una segunda opinión'],['schedule','Programar mi cirugía']]},
  {id:'medico',titulo:'¿Ya te revisó un médico por esto?',opciones:[['yes|yes','Sí, y me indicó cirugía'],['yes|no','Sí, pero no me indicó cirugía'],['yes|unsure','Sí, pero no me quedó claro'],['no|unsure','Todavía no']]},
  {id:'estudios',titulo:'¿Tienes estudios?',ayuda:'Resonancia, tomografía, ultrasonido o laboratorios.',opciones:[['send_later','Sí, los tengo'],['none','No tengo']]},
  {id:'pago',titulo:'¿Cómo lo pagarías?',opciones:[['particular','Particular'],['seguro','Con seguro de gastos médicos'],['no-se','Aún no lo sé']]}
];
const textoOpcion=(id,valor)=>PREGUNTAS.find(p=>p.id===id)?.opciones.find(o=>o[0]===valor)?.[1]||'';
const casoKey='lymbika-caso-'+(isUme?'ume':'star');
const leerCaso=()=>{try{return JSON.parse(localStorage.getItem(casoKey));}catch{return null;}};
let triage=null;
function caso(id){
  const entrada=id?entradas.find(e=>e.id===decodeURIComponent(id))||null:null;
  triage={entrada,paso:'alarma',r:{}};
  const volver=entrada?'#cirugia/'+encodeURIComponent(entrada.id):'#inicio';
  return `<section class="wrap page triage-page"><a class="crumb" href="${volver}">← ${entrada?escapar(entrada.paciente):'Inicio'}</a><p class="list-label">Coordinar mi caso · ${escapar(hospital.name)}</p><h1 tabindex="-1">${entrada?escapar(entrada.paciente):'Te orientamos'}</h1><p class="intro">Seis pasos rápidos y un asistente de salud te atiende por WhatsApp con tu caso ya ordenado.</p><div id="triage" class="triage" aria-live="polite"></div></section>`;
}
function resumenCaso(folio){
  const t=triage,r=t.r,[vio,indico]=(r.medico||'').split('|');
  const lineas=[
    `Hola, soy ${r.nombre||''}.${folio?` Mi folio es ${folio}.`:''}`,
    `${t.entrada?t.entrada.paciente:'Orientación'} en ${hospital.name}, Ciudad Juárez.`,
    `Necesito: ${minuscula(textoOpcion('necesidad',r.necesidad))}.`,
    `${textoOpcion('medico',r.medico)}. Estudios: ${minuscula(textoOpcion('estudios',r.estudios))}. Pago: ${minuscula(textoOpcion('pago',r.pago))}.`
  ];
  if(r.comentario)lineas.push(r.comentario);
  if(r.alarma)lineas.push('Marqué una señal de alarma.');
  return {texto:lineas.join('\n'),vio,indico};
}
function narrativaCaso(){
  const t=triage,r=t.r;
  return [
    `Triage del subsitio ${hospital.name} (${location.pathname}).`,
    `Cirugía: ${t.entrada?`${t.entrada.paciente}${t.entrada.medico&&t.entrada.medico!==t.entrada.paciente?` (${t.entrada.medico})`:''}`:'no eligió; pide orientación'}.`,
    `Necesita: ${textoOpcion('necesidad',r.necesidad)}.`,
    `Médico: ${textoOpcion('medico',r.medico)}.`,
    `Estudios: ${textoOpcion('estudios',r.estudios)}.`,
    `Pago: ${textoOpcion('pago',r.pago)}.`,
    // Con señal de alarma, la lista lleva palabras que el backend detecta (emergencyFlag).
    r.alarma?`SEÑAL DE ALARMA: marcó tener alguno de estos: ${ALARMAS.join('; ').toLowerCase()}. Decidió continuar.`:'Sin señales de alarma.',
    r.comentario?`Comentario del paciente: ${r.comentario}`:''
  ].filter(Boolean).join('\n').slice(0,2000);
}
function pintarTriage(){
  const caja=document.querySelector('#triage');
  if(!caja||!triage)return;
  const t=triage,total=PREGUNTAS.length+2;
  const n=t.paso==='alarma'?1:t.paso==='datos'?total:PREGUNTAS.findIndex(p=>p.id===t.paso)+2;
  const barra=`<div class="triage-barra" role="progressbar" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${n}" aria-label="Paso ${n} de ${total}"><span style="width:${n/total*100}%"></span></div><p class="triage-n">Paso ${n} de ${total}</p>`;
  const atras=n>1&&t.paso!=='listo'?`<button type="button" class="text-btn" data-tr-atras>← Atrás</button>`:'';
  let html='';
  if(t.paso==='alarma'){
    html=`<h2>Antes de empezar, ¿tienes ahora alguno de estos?</h2><ul class="triage-alarmas">${ALARMAS.map(a=>`<li>${a}</li>`).join('')}</ul><div class="triage-ops"><button type="button" class="triage-op" data-tr-alarma="no">No, ninguno</button><button type="button" class="triage-op triage-op-alerta" data-tr-alarma="si">Sí, tengo alguno</button></div>`;
  }else if(t.paso==='urgencia'){
    html=`<div class="triage-urgencia" role="alert"><h2>Si es una emergencia, llama al 911 o acude a urgencias</h2><p>Lymbika coordina atención programada y no atiende emergencias. No esperes respuesta por WhatsApp.</p><a class="action triage-911" href="tel:911">Llamar al 911</a></div><button type="button" class="text-btn" data-tr-seguir>No es una emergencia, quiero continuar</button>`;
  }else if(t.paso==='datos'){
    const r=t.r;
    html=`<h2>¿A quién le escribimos?</h2><form id="triage-form" class="triage-form" novalidate>
      ${t.entrada?'':`<label class="field">¿Qué te indicaron o qué sientes? <small class="muted">(opcional)</small><textarea name="comentario" rows="3" maxlength="300" placeholder="Por ejemplo: me dijeron que tengo piedras en la vesícula">${escapar(r.comentario||'')}</textarea></label>`}
      <label class="field">Tu nombre<input name="nombre" autocomplete="name" required maxlength="120" value="${escapar(r.nombre||'')}"></label>
      <label class="field">Tu WhatsApp<input name="telefono" type="tel" inputmode="tel" autocomplete="tel" required maxlength="30" placeholder="656 123 4567" value="${escapar(r.telefono||'')}"></label>
      <label class="field">Ciudad<input name="ciudad" autocomplete="address-level2" maxlength="120" value="${escapar(r.ciudad||'Ciudad Juárez')}"></label>
      <label class="triage-check"><input type="checkbox" name="consent" required${r.consent?' checked':''}> <span>Acepto el <a href="/privacidad" target="_blank" rel="noopener">aviso de privacidad</a> y que Lymbika me contacte por WhatsApp sobre mi caso.</span></label>
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="triage-hp" aria-hidden="true">
      <p class="triage-error" role="alert" hidden></p>
      <button class="action wa triage-enviar">Enviar y continuar por WhatsApp</button>
      <p class="small muted">No escribas diagnósticos ni datos de otras personas. Tus estudios los compartes después con tu asistente de salud.</p></form>`;
  }else if(t.paso==='listo'){
    const {texto}=resumenCaso(t.folio);
    html=`<div class="triage-listo"><span class="triage-ok" aria-hidden="true">${svgIcono('<path d="M5 12.5l4.2 4.2L19 7"/>')}</span><h2>Listo, ${escapar(t.r.nombre.split(' ')[0])}</h2>${t.folio?`<p>Tu folio es <strong class="triage-folio">${escapar(t.folio)}</strong>. Guárdalo: con él das seguimiento a tu caso.</p>`:`<p>No pudimos registrar tu caso en este momento, pero un asistente de salud te atiende igual por WhatsApp.</p>`}<p><strong>Último paso:</strong> envíanos el mensaje y un asistente de salud de Lymbika te responde.</p><a class="action wa triage-enviar" href="${escapar('https://wa.me/'+TEL+'?text='+encodeURIComponent(texto))}" target="_blank" rel="noopener noreferrer">Enviar por WhatsApp</a>${t.token?`<a class="secondary triage-mi-caso" href="/case/${encodeURIComponent(t.token)}">Ver mi caso</a>`:''}<details class="triage-msg"><summary>Ver el mensaje</summary><pre>${escapar(texto)}</pre></details></div>`;
  }else{
    const p=PREGUNTAS.find(x=>x.id===t.paso);
    html=`<h2>${p.titulo}</h2>${p.ayuda?`<p class="muted">${p.ayuda}</p>`:''}<div class="triage-ops">${p.opciones.map(([v,txt])=>`<button type="button" class="triage-op" data-tr-op="${v}" aria-pressed="${t.r[p.id]===v}">${txt}</button>`).join('')}</div>`;
  }
  caja.innerHTML=(t.paso==='listo'?'':barra)+`<div class="triage-paso">${html}</div>`+atras;
  const form=caja.querySelector('#triage-form');
  if(form)form.addEventListener('submit',enviarTriage);
}
function avanzarTriage(){
  const orden=['alarma',...PREGUNTAS.map(p=>p.id),'datos'];
  const t=triage,i=orden.indexOf(t.paso==='urgencia'?'alarma':t.paso);
  t.paso=orden[i+1];
  pintarTriage();
  enfocarPaso();
}
function retrocederTriage(){
  const orden=['alarma',...PREGUNTAS.map(p=>p.id),'datos'];
  const t=triage,i=orden.indexOf(t.paso);
  t.paso=orden[Math.max(0,i-1)];
  pintarTriage();
  enfocarPaso();
}
// Cada paso nuevo: foco al título (lectores de pantalla) y a la vista sin saltos.
function enfocarPaso(){
  const h=document.querySelector('#triage h2');
  if(!h)return;
  h.tabIndex=-1;h.focus({preventScroll:true});
  // Ya respondió algo: el encabezado se compacta y cada pregunta queda arriba, sin scroll.
  document.querySelector('.triage-page')?.classList.add('en-curso');
  const caja=document.querySelector('#triage');
  window.scrollTo({top:scrollY+caja.getBoundingClientRect().top-90,behavior:'auto'});
}
async function enviarTriage(event){
  event.preventDefault();
  const form=event.currentTarget,t=triage,r=t.r,error=form.querySelector('.triage-error'),boton=form.querySelector('button');
  r.nombre=form.elements.nombre.value.trim();r.telefono=form.elements.telefono.value.trim();r.ciudad=form.elements.ciudad.value.trim();
  r.comentario=form.elements.comentario?.value.trim().slice(0,300)||'';r.consent=form.elements.consent.checked;
  const falta=r.nombre.length<2?'Escribe tu nombre.':r.telefono.replace(/\D/g,'').length<10?'Escribe tu WhatsApp a 10 dígitos.':!r.consent?'Para continuar, acepta el aviso de privacidad.':'';
  if(falta){error.textContent=falta;error.hidden=false;return;}
  error.hidden=true;boton.disabled=true;boton.textContent='Enviando…';
  const [vio,indico]=r.medico.split('|');
  const servicio=t.entrada?.opciones.map(o=>o.servicio).find(Boolean);
  const sede=(window.LYMBIKA_CATALOGO&&window.LYMBIKA_CATALOGO.sede)||(isUme?'ume':'star-medica');
  let resultado=null;
  try{
    const res=await fetch('/api/unidades/caso',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      sede,narrative:narrativaCaso(),reviewedByDoctor:vio,surgeryIndicated:indico,documentsStatus:r.estudios,intent:r.necesidad,
      fullName:r.nombre,phone:r.telefono,city:r.ciudad,consent:true,medicalServiceSlug:servicio||'',
      landingPath:(location.pathname+location.hash).slice(0,300),utm:{utm_source:location.pathname.replace(/^\/+|\/+$/g,'')||sede,utm_medium:'subsitio'},
      website:form.elements.website.value
    })});
    resultado=await res.json().catch(()=>null);
  }catch{}
  if(resultado?.ok){
    t.folio=resultado.caseNumber;t.token=resultado.token;
    try{localStorage.setItem(casoKey,JSON.stringify({folio:t.folio,token:t.token,paciente:t.entrada?.paciente||'Orientación'}));}catch{}
  }
  t.paso='listo';
  pintarTriage();
  enfocarPaso();
}
function wireTriage(){
  const caja=document.querySelector('#triage');
  if(!caja)return;
  pintarTriage();
  caja.addEventListener('click',event=>{
    const t=triage;
    const al=event.target.closest('[data-tr-alarma]');
    if(al){if(al.dataset.trAlarma==='si'){t.r.alarma=true;t.paso='urgencia';pintarTriage();enfocarPaso();}else{t.r.alarma=false;avanzarTriage();}return;}
    if(event.target.closest('[data-tr-seguir]')){avanzarTriage();return;}
    if(event.target.closest('[data-tr-atras]')){retrocederTriage();return;}
    const op=event.target.closest('[data-tr-op]');
    if(op){t.r[t.paso]=op.dataset.trOp;op.setAttribute('aria-pressed','true');setTimeout(avanzarTriage,140);}
  });
}
function render(){
  const [view, id, key]=(location.hash.slice(1)||'inicio').split('/');
  const item=specialty(id);
  const j=journeys.find(x=>x.id===id);
  const builders={
    concierge:()=>concierge(neuroReasons.find(r=>r.id===id)), caso:()=>caso(id), seguro:insurance, cotizar:quotePage, cirugia:quotePage,
    accion:()=>{const sel=leerSeleccion();setRoute({goal:accion(id)?id:'asesor',unitId:sel?.unitId,topic:sel?.paciente,seleccion:sel||undefined});return myRoute();}, inicio:home, precios:costs,
    neuro:()=>{const r=NEURO[id]||NEURO.consulta;guardarSeleccion(null);setRoute({goal:r[2],unitId:'columna',topic:r[0],titulo:r[0],objetivo:r[1]});return myRoute();},
    renal:()=>{const r=RENAL[id]||RENAL.otro;guardarSeleccion(null);setRoute({goal:r[2],unitId:'nefrologia',topic:r[0],titulo:r[0],objetivo:r[1]});return myRoute();}, apartar:()=>appointment(item),
    especialidades:()=>page('Especialidades','Elige la unidad que quieres explorar. Cada una tiene su equipo de atención, biblioteca y recorridos.',`<div class="rows">${unitRows()}</div>`),
    biblioteca:library,
    unidad:()=>item?unit(item):home(),
    perfil:()=>item?profile(item):home(),
    tema:()=>item?topicDetail(item,Number(key)):library(),
    orientacion:()=>j?orient(j,specialty(key),key):home(),
    'mi-ruta':myRoute
  };
  if(view==='cotizar'&&id&&Object.hasOwn(ACCESOS_CIRUGIA,id))pendingSearch=ACCESOS_CIRUGIA[id];
  if(view==='cirugia'&&id)pendingPick=decodeURIComponent(id);
  main.innerHTML=(builders[view]||home)();
  main.classList.remove('view-in');void main.offsetWidth;main.classList.add('view-in');
  const section=['unidad','perfil','tema','biblioteca'].includes(view)?'especialidades':view==='cirugia'?'cotizar':view==='accion'||view==='seguro'||view==='renal'||view==='neuro'?'mi-ruta':view;
  document.querySelectorAll('header nav a').forEach(a=>a.hash==='#'+section?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  const intake=document.querySelector('#concierge-form');
  if(intake)intake.onsubmit=e=>{
    e.preventDefault();
    const reason=neuroReasons.find(r=>r.id===id);
    const goal=e.submitter?.value||'especialista';
    guardarSeleccion(null);
    setRoute({jId:goal,unitId:reason?'columna':intake.elements.unit?.value,topic:reason?.label});
    location.hash='mi-ruta';
  };
  wireHomeSearch();
  wireQuote();
  wireTriage();
  activarVideos(main);
  revelar(main);

  wireSurgery();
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
    setRoute({jId:'especialista',unitId:values.get('unit'),topic:sel?.paciente,seleccion:sel||undefined,context:'Solicitud de cita para el '+day+' · '+values.get('shift')+' · Pendiente de confirmación.',stage:0,booking:true});
    location.hash='mi-ruta';
  });
  const form=document.querySelector('#route-form');
  if (form) form.addEventListener('submit',event=>{
    event.preventDefault();
    const select=form.elements.context;
    setRoute({jId:id,unitId:key,context:select.options[select.selectedIndex].text,topic:form.elements.topic?.value,stage:0});
    location.hash='mi-ruta';
  });
  document.title = view === 'inicio' ? inicioTitulo : (main.querySelector('h1')?.innerText || 'Inicio').replace(/\s+/g,' ') + ' | ' + hospital.name + ' · Lymbika';
}
main.addEventListener('click',event=>{
  const mz=event.target.closest('[data-mz]');
  if(mz){mostrarMosaico(mz.getAttribute('aria-pressed')==='true'?null:mz.dataset.mz);return;}
  if(event.target.closest('[data-mz-todas]')){mostrarMosaico(null);document.querySelector('#mz-titulo')?.scrollIntoView({block:'start',behavior:'smooth'});return;}
  const access=event.target.closest('[data-access]');
  if(access){
    if(window.speechSynthesis){
      window.speechSynthesis.cancel();
      const speech=new SpeechSynthesisUtterance('¿Qué cirugía te indicaron? Escribe su nombre en el buscador. También puedes elegir: Agendar consulta, Estudios de imagen, Laboratorios, Precio de mi cirugía, Usar mi seguro médico o Hablar con un asistente de salud. Para hablar con una persona, llama al 6 5 6, 1 1 0, 0 4 4 6.');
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
  if(target.dataset.act!=='clear')return;
  setRoute(null);
  guardarSeleccion(null);
  render();
  main.focus({preventScroll:true});
});
window.addEventListener('hashchange',()=>{render();window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});});
render();
