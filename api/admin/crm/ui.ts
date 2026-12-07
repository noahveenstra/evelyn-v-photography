import { studioEnd, studioStart, studioStyles } from '../studio.ts'

// All record values enter the DOM as text or form values.
const adminScript = String.raw`
const base='/api/v1/admin/crm';
const by=id=>document.getElementById(id), output=by('crmStatus');
const sections=['inquiries','clients','bookings','questionnaires'];
const controls=[
 ['inquiries','status','Update inquiry','Save status',['id:inquiries','status']],
 ['clients','clients','Add client','Add client',['name','email','inquiryId:inquiries?']],
 ['clients','notes','Add private note','Save note',['clientId:clients','body']],
 ['bookings','bookings','Add or update booking','Save booking',['clientId:clients','id:bookings?','status','eventDate']],
 ['questionnaires','templates','Create or revise a template','Save template',['id:templates?','version','fields']],
 ['questionnaires','instances','Assign questionnaire','Assign questionnaire',['clientId:clients','templateId:templates','version']],
 ['questionnaires','links','Share a questionnaire','Create private link',['id:instances','seconds']],
 ['questionnaires','revoke','Revoke questionnaire links','Revoke links',['id:instances']]
];
const fieldNames={
 name:'Name',email:'Email',status:'Status',inquiryId:'Linked inquiry (optional)',clientId:'Client',
 body:'Note',eventDate:'Event date',templateId:'Template',version:'Version',
 fields:'Questions, one per line',seconds:'Expires after (seconds)'
};
const groupNames={inquiries:'Inquiry',bookings:'Booking',templates:'Template',instances:'Questionnaire'};
let state, active='inquiries';
function element(tag,text='',className=''){const e=document.createElement(tag);e.textContent=text;if(className)e.className=className;return e}
function clientName(id){return state.clients.find(row=>row.id===id)?.name||'Client'}
function parse(value,fallback){try{return JSON.parse(value)}catch{return fallback}}
function templateName(row){return parse(row.fields,[])[0]||'Questionnaire template'}
function recordName(source,row){
 if(source==='inquiries'||source==='clients')return row.name;
 if(source==='bookings')return clientName(row.client_id)+' · '+row.event_date;
 if(source==='templates')return templateName(row)+' · v'+row.version;
 return clientName(row.client_id)+' · '+(row.submitted?'Submitted':'Awaiting response');
}
function updateOptions(input){
 const source=input.dataset.source, group=source.replace('?','');
 const selected=input.value, rows=state[group];
 input.replaceChildren(new Option(source.endsWith('?')?(group==='inquiries'?'No linked inquiry':'Create new'):'Select '+(groupNames[group]||'client'),''));
 const seen=new Set();
 for(const row of [...rows].sort((a,b)=>(b.version||0)-(a.version||0))){
  if(seen.has(row.id))continue;
  seen.add(row.id);
  const option=new Option(recordName(group,row),row.id);option.dataset.version=row.version||'';input.append(option);
 }
 if([...input.options].some(option=>option.value===selected))input.value=selected;
}
function choose(section){
 if(!sections.includes(section))return;
 active=section;
 for(const id of sections){
  by('panel-'+id).hidden=id!==section;
  by('tab-'+id).setAttribute('aria-pressed',String(id===section));
 }
}
function record(title,subtitle,badge){
 const item=element('article','','crm-record'),copy=element('div');
 copy.append(element('h3',title));
 if(subtitle)copy.append(element('p',subtitle));
 item.append(copy);
 if(badge)item.append(element('span',badge,'badge'));
 return item;
}
function empty(title,hint){const e=element('div','','empty');e.append(element('strong',title),element('span',hint));return e}
function showRecords(){
 const box=id=>by('records-'+id);
 const fill=(id,items,...fallback)=>box(id).replaceChildren(...(items.length?items:[empty(...fallback)]));
 fill('inquiries',state.inquiries.map(row=>record(row.name,row.email,row.status)), 'No inquiries yet','New inquiries will appear here when they arrive.');
 fill('clients',state.clients.map(row=>{
  const item=record(row.name,row.email);
  const notes=state.notes.filter(note=>note.client_id===row.id);
  if(notes.length){
   const details=element('details');details.append(element('summary','Private notes ('+notes.length+')'));
   for(const note of notes)details.append(element('p',note.body,'record-note'));item.append(details);
  }
  return item;
 }),'No clients yet','Use Add client to start a profile.');
 fill('bookings',state.bookings.map(row=>record(clientName(row.client_id),row.event_date,row.status)),'No bookings yet','Bookings appear here after you add an event date.');
 const templates=state.templates.map(row=>record(templateName(row),'Reusable template','Version '+row.version));
 const instances=state.instances.map(row=>{
  const item=record(clientName(row.client_id),'Questionnaire',row.submitted?'Submitted':'Awaiting response');
  const answers=Object.entries(parse(row.answers,{}));
  if(answers.length){
   const details=element('details');details.append(element('summary','Responses ('+answers.length+')'));
   for(const [label,value] of answers)details.append(element('h3',label),element('p',value,'record-note'));
   item.append(details);
  }
  return item;
 });
 fill('questionnaires',[...instances,...templates],'No questionnaires yet','Create a template to start collecting answers.');
 for(const [id,n] of Object.entries({inquiries:state.inquiries.length,clients:state.clients.length,bookings:state.bookings.length,questionnaires:state.instances.length})){
  by('tab-'+id).querySelector('span').textContent=n;
 }
}
function showActions(){
 for(const [group,action,title,buttonLabel,keys] of controls){
  let form=by('action-'+action);
  if(!form){
   form=element('form','','crm-form');
   form.id='action-'+action;
   form.append(element('h3',title));
   for(const spec of keys){
    const [key,source]=spec.split(':');
    const labelText=key==='id'?groupNames[source.replace('?','')]+(source.endsWith('?')?' (optional)':''):fieldNames[key];
    const label=element('label',labelText);
    const input=document.createElement(source?'select':key==='fields'||key==='body'?'textarea':'input');
    if(source)input.dataset.source=source;
    input.name=key;input.required=!source?.endsWith('?');
    if(key==='email')input.type='email';
    if(key==='version'){input.type='number';input.min=action==='templates'?'0':'1';input.defaultValue=action==='templates'?'0':'1'}
    if(key==='seconds'){input.type='number';input.min='1';input.max='604800';input.defaultValue='3600'}
    if(key==='eventDate')input.type='date';
    label.append(input);form.append(label);
   }
   const button=element('button',buttonLabel,action==='revoke'?'quiet':'primary');form.append(button);
   const template=form.querySelector('select[data-source^="templates"]');
   if(template)template.onchange=()=>{form.elements.version.value=template.selectedOptions[0].dataset.version||(action==='templates'?0:1)};
   form.onsubmit=async event=>{
    event.preventDefault();
    if(button.getAttribute('aria-disabled')==='true')return;
    button.setAttribute('aria-disabled','true');
    try{
     const data=Object.fromEntries(new FormData(form));
     if('version' in data)data.version=Number(data.version);
     if('seconds' in data)data.seconds=Number(data.seconds);
     if(data.fields)data.fields=data.fields.split('\n').map(value=>value.trim()).filter(Boolean);
     const r=await fetch(base+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
     const body=await r.json();
     if(!r.ok)throw Error(r.status===409?'This record changed or already exists. Check your selections.':'Could not save this change. Check the fields and try again.');
     if(body.data.link){
      by('sharedLink').value=new URL(body.data.link,location.origin).href;
      by('linkReady').hidden=false;
      output.textContent='Private link ready.';
     }else output.textContent='Saved';
     form.reset();await refresh();
    }catch(e){output.textContent=e.message}finally{button.removeAttribute('aria-disabled')}
   }
   by('actions-'+group).append(form);
  }
  let available=true;
  for(const select of form.querySelectorAll('select[data-source]')){
   updateOptions(select);
   if(select.required&&select.options.length<2)available=false;
  }
  form.hidden=!available;
 }
 for(const group of sections) {
  const box=by('actions-'+group);
  by('noActions-'+group).hidden=[...box.querySelectorAll('form')].some(form=>!form.hidden);
 }
}
async function refresh(){
 const response=await fetch(base);
 if(!response.ok)throw Error('Could not load client records. Refresh to try again.');
 state=(await response.json()).data;
 showRecords();showActions();
}
for(const group of sections)by('tab-'+group).onclick=()=>choose(group);
by('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText(by('sharedLink').value);output.textContent='Link copied.'}
 catch{by('sharedLink').focus();by('sharedLink').select();output.textContent='Copy the selected link.'}
};
choose(active);
refresh().catch(error=>{output.textContent=error.message});
`
const clientScript = String.raw`
const form=document.querySelector('main form'),status=document.querySelector('output'),button=form.querySelector('button');
const key='crm-fixture-grant',token=location.hash.slice(1)||sessionStorage.getItem(key);
if(location.hash){history.replaceState(null,'',location.pathname);sessionStorage.setItem(key,token)}
const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
const url='/api/v1/crm/questionnaire';let revision, timer, pending=Promise.resolve(), stopped=false;
function queue(submit){
 const answers=Object.fromEntries(new FormData(form));
 pending=pending.then(async()=>{
  if(stopped)return;
  status.textContent='Saving';
  const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({revision,answers,submit})});
  if(!r.ok)throw Error(r.status===409?'Conflict. Reload to review the saved answers.':'Save failed. Reload to review the saved answers.');
  revision=(await r.json()).data.revision;status.textContent=submit?'Submitted':'Saved';
 }).catch(e=>{stopped=true;button.disabled=true;status.textContent=e.message});
}
async function load(){
 const r=await fetch(url,{headers});if(!r.ok)throw Error('Link unavailable');
 const {data}=await r.json();revision=data.revision;
 for(const field of data.fields){const label=document.createElement('label');label.textContent=field;
 const input=document.createElement('textarea');input.name=field;input.value=Object.hasOwn(data.answers,field)?data.answers[field]:'';input.maxLength=2000;input.readOnly=data.submitted;
 label.append(input);form.insertBefore(label,button)}
 button.disabled=data.submitted;status.textContent=data.submitted?'Submitted':'Ready';
 form.oninput=()=>{status.textContent='Unsaved';clearTimeout(timer);timer=setTimeout(()=>queue(false),300)};
 form.onsubmit=e=>{e.preventDefault();clearTimeout(timer);button.disabled=true;for(const area of form.querySelectorAll('textarea'))area.readOnly=true;queue(true)}
}
load().catch(e=>status.textContent=e.message)
`
const crmGroups = [
  ['inquiries','Inquiries','Incoming leads','Update an inquiry when it arrives.'],
  ['clients','Clients','Client profiles','Add a client profile to start taking notes.'],
  ['bookings','Bookings','Event bookings','Add a client before creating a booking.'],
  ['questionnaires','Questionnaires','Templates and responses','Create a template to begin.'],
] as const

export function page(admin: boolean, nonce: string, fixture = true) {
  const title = admin ? 'Clients' : (fixture ? 'Fixture questionnaire' : 'Questionnaire')
  const content = admin ? studioStart('clients') + `
    <header class="lead"><div><h1>Clients</h1><p>Manage inquiries, client notes, bookings, and questionnaires.</p></div>
      <a class="button quiet" href="/api/v1/admin/crm/export">Export clients and responses</a></header>
    <nav class="crm-tabs" aria-label="Client records">${crmGroups.map(([id,label])=>
      `<button type="button" id="tab-${id}" aria-controls="panel-${id}" aria-pressed="false">${label} <span class="badge"></span></button>`).join('')}</nav>
    <output id="crmStatus" class="status" aria-live="polite"></output>
    ${crmGroups.map(([id,,heading,hint])=>`<section id="panel-${id}" class="crm-layout" hidden aria-label="${heading}">
      <div class="panel stack"><h2>${heading}</h2><div id="records-${id}" class="stack"></div></div>
      <div class="panel stack"><h2>Actions</h2><p id="noActions-${id}">${hint}</p><div id="actions-${id}" class="stack"></div>
        ${id === 'questionnaires' ? '<div id="linkReady" class="crm-form" hidden><label>Questionnaire link <input id="sharedLink" readonly></label><button id="copyLink">Copy link</button></div>' : ''}
      </div></section>`).join('')}` + studioEnd : `<body class="studio"><main class="login"><div class="panel">
    <h1>${title}</h1><output aria-live="polite"></output><form><button class="primary" disabled>Submit</button></form></div></main>`
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} | Evelyn V Photography</title><style nonce="${nonce}">${studioStyles}
    .crm-tabs{display:flex;gap:.35rem;flex-wrap:wrap;border-bottom:1px solid var(--rule);padding-bottom:.75rem;margin-bottom:1rem}
    .studio .crm-tabs button[aria-pressed=true]{background:var(--primary);color:var(--white);border-color:var(--primary)}
    .crm-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(16rem,20rem);gap:1rem;align-items:start}
    .crm-form{display:grid;gap:.65rem;border-top:1px solid var(--rule);padding-top:.8rem;text-align:left}
    .crm-form button{justify-self:start}
    .crm-record{border:1px solid var(--rule);border-radius:.45rem;padding:.82rem;display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:.7rem;min-width:0}
    .crm-record div{min-width:0}.crm-record details{flex-basis:100%}.crm-record p{overflow-wrap:anywhere}.crm-record summary{font-size:.87rem}
    .record-note{white-space:pre-wrap;padding:.35rem 0 .45rem}
    @media(max-width:940px){.crm-layout{grid-template-columns:1fr}}
    </style>${content}<script nonce="${nonce}">${admin ? adminScript : clientScript}</script></body></html>`
}
export function inquiryPage(nonce: string) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fixture inquiry</title><main><h1>Fixture inquiry</h1><form><label>Fixture name <input name="name" required maxlength="200"></label>
<label>Fixture email (.invalid) <input name="email" type="email" required></label><button>Submit</button></form><output aria-live="polite"></output></main>
<script nonce="${nonce}">const form=document.querySelector('form'),status=document.querySelector('output');
let requestKey=crypto.randomUUID();
form.oninput=()=>{requestKey=crypto.randomUUID()};
form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;
try{const response=await fetch('/api/v1/crm/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({...Object.fromEntries(new FormData(form)),requestKey,challenge:'synthetic-pass'})});
if(!response.ok)throw Error((await response.json()).error.code);status.textContent='Received';form.reset();requestKey=crypto.randomUUID()
}catch(error){status.textContent=error.message}finally{button.disabled=false}};</script></html>`
}
