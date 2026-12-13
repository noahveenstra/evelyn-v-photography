import { inquiryFields, labels } from './inquiry.ts'
import { studioEnd, studioStart, studioStyles } from '../studio.ts'

// All record values enter the DOM as text or form values.
const adminScript = String.raw`
const base='/api/v1/admin/crm';
const by=id=>document.getElementById(id), output=by('crmStatus');
const inquiryLabels=${JSON.stringify(labels)};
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
 if(input.name==='id'&&group==='bookings'){
  for(const option of input.options){const booking=rows.find(row=>row.id===option.value);if(booking)option.dataset.client=booking.client_id}
 }
}
function choose(section){
 if(!sections.includes(section))return;
 active=section;
 for(const id of sections){
  by('panel-'+id).hidden=id!==section;
  const selected=by('tab-'+id);
  if(id===section)selected.setAttribute('aria-current','location');
  else selected.removeAttribute('aria-current');
 }
 by('recordHeading').textContent=by('panel-'+section).getAttribute('aria-label');
 if(location.hash!=='#'+section)history.replaceState(null,'','#'+section);
}
function reveal(action, values, field){
 const form=by('action-'+action);
 if(!form||form.hidden)return;
 form.closest('details').open=true;
 for(const [name,value] of Object.entries(values))form.elements[name].value=value;
 form.elements[field].focus();
}
function record(title,subtitle,badge,action,label){
 const item=element('article','','crm-record'),copy=element('div','','crm-who');
 copy.append(element('h3',title));
 if(subtitle)copy.append(element('p',subtitle));
 const meta=element('div','','crm-meta');
 if(badge)meta.append(element('span',badge,'badge'));
 if(action){
  const button=element('button',label,'record-action');
  button.type='button';button.onclick=action;meta.append(button);
 }
 item.append(copy,meta);
 return item;
}
function empty(title,hint){const e=element('div','','empty');e.append(element('strong',title),element('span',hint));return e}
function correspondence(details,row){
 const names={alert:'New inquiry alert',confirmation:'Client confirmation',reply:'Your reply'};
 for(const mail of state.mail.filter(m=>m.inquiry_id===row.id)){
  details.append(element('p',names[mail.kind]+' · '+mail.status+' · '+new Date(mail.created_at.replace(' ','T')+'Z').toLocaleString()));
  if(mail.body)details.append(element('p',mail.body,'record-note'));
 }
 if(!state.replies){
  details.append(element('p','Client emails are on hold until the reply address is verified.'));
  return;
 }
 const form=element('form','','crm-form'), label=element('label','Reply to '+row.email);
 const message=element('textarea'), send=element('button','Send reply','primary');
 const status=element('output');
 let key=crypto.randomUUID();
 message.rows=5;message.required=true;message.maxLength=8000;
 message.oninput=()=>{key=crypto.randomUUID();status.textContent=''};
 label.append(message);
 form.append(label,element('small','From '+state.sender+' · This reply is saved with the inquiry.'),send,status);
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!message.value.trim()||send.disabled)return;
  send.disabled=true;message.readOnly=true;status.textContent='Sending…';
  try{
   const response=await fetch(base+'/reply',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id:row.id,body:message.value,requestKey:key})});
   if(!response.ok||!(await response.json()).data.queued)throw Error();
   message.value='';key=crypto.randomUUID();
   status.textContent='Reply queued. Refresh to check its status.';
  }catch{
   status.textContent='Couldn’t confirm sending. Retry with the same message.';
  }finally{send.disabled=false;message.readOnly=false}
 };
 details.append(form);
}
function showRecords(){
 const box=id=>by('records-'+id);
 const query=by('recordQuery').value.trim().toLowerCase();
 const matches=(...values)=>values.some(value=>String(value??'').toLowerCase().includes(query));
 const fill=(id,items,...fallback)=>box(id).replaceChildren(...(items.length?items:[
   query?empty('No matches','Try a different name or search term.'):empty(...fallback)
 ]));
 fill('inquiries',state.inquiries.filter(row=>matches(row.name,row.email,row.status)).map(row=>{
  const item=record(row.name,row.email,row.status,()=>reveal('status',{id:row.id,status:row.status},'status'),'Update status');
  const answers=parse(row.answers,{});
  if(answers.service){
   const details=element('details');
   const when=new Date(row.received_at.replace(' ','T')+'Z').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
   details.append(element('summary',[answers.service,answers.date,answers.location].filter(Boolean).join(' · ')));
   const fields=element('dl');
   function answer(label,value,long=false){
    const group=element('div','',long?'full-answer':'');
    group.append(element('dt',label),element('dd',value));
    fields.append(group);
   }
   answer('Received',when);
   for(const [key,label] of Object.entries(inquiryLabels)){
    if(answers[key])answer(label,answers[key],['message','why','questions'].includes(key));
   }
   details.append(fields);
   if(answers.photoCount){
    details.append(element('h4','Inspiration photos'));
    for(let i=0;i<answers.photoCount;i++){
     const link=element('a'), image=element('img');
     link.href='/api/v1/admin/crm/photos/'+row.id+'/'+i;
     link.target='_blank';link.rel='noopener';
     image.alt='Open inspiration photo '+(i+1);image.loading='lazy';
     image.src=link.href;link.append(image);details.append(link);
    }
   }
   if(state.sender)correspondence(details,row);
   else {
   const reply=element('a','Reply by email','text-link');
   reply.href='mailto:'+encodeURIComponent(row.email).replace('%40','@');
   details.append(reply);
   }
   item.append(details);
  }
  if(!state.clients.some(client=>client.inquiry_id===row.id)){
   const add=element('button','Add as client','record-action');
   add.type='button';
   add.onclick=()=>{choose('clients');reveal('clients',{name:row.name,email:row.email,inquiryId:row.id},'name')};
   item.querySelector('.crm-meta').append(add);
  }
  return item;
 }), 'No inquiries yet','Incoming website inquiries appear here.');
 fill('clients',state.clients.filter(row=>matches(row.name,row.email)).map(row=>{
  const item=record(row.name,row.email,null,()=>reveal('notes',{clientId:row.id},'body'),'Add note');
  const notes=state.notes.filter(note=>note.client_id===row.id);
  if(notes.length){
   const details=element('details');details.append(element('summary','Private notes ('+notes.length+')'));
   for(const note of notes)details.append(element('p',note.body,'record-note'));item.append(details);
  }
  return item;
 }),'No clients yet','Add a client to start keeping notes.');
 const date=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
 fill('bookings',[...state.bookings].sort((a,b)=>a.event_date.localeCompare(b.event_date)).filter(row=>matches(clientName(row.client_id),row.event_date,row.status)).map(row=>
  record(clientName(row.client_id),date.format(new Date(row.event_date)),row.status,
   ()=>reveal('bookings',{id:row.id,clientId:row.client_id,status:row.status,eventDate:row.event_date},'eventDate'),'Edit booking')
 ),'No bookings yet','Add a booking once you have an event date.');
 const latest=state.templates.filter(row=>!state.templates.some(other=>other.id===row.id&&other.version>row.version));
 const templates=latest.filter(row=>matches(templateName(row))).map(row=>
  record(templateName(row),'Questionnaire template','Version '+row.version,
   ()=>reveal('templates',{id:row.id,version:row.version,fields:parse(row.fields,[]).join('\n')},'fields'),'Revise template'));
 const instances=state.instances.filter(row=>matches(clientName(row.client_id),row.submitted?'Submitted':'Awaiting response')).map(row=>{
  const template=state.templates.find(template=>template.id===row.template_id&&template.version===row.template_version);
  const item=record(clientName(row.client_id),template?templateName(template):'Questionnaire',row.submitted?'Submitted':'Awaiting response',
   ()=>reveal('links',{id:row.id},'seconds'),'Create link');
  const answers=Object.entries(parse(row.answers,{}));
  if(answers.length){
   const details=element('details');details.append(element('summary','Responses ('+answers.length+')'));
   for(const [label,value] of answers)details.append(element('h3',label),element('p',value,'record-note'));
   item.append(details);
  }
  return item;
 });
 fill('questionnaires',[...instances,...templates],'No questionnaires yet','Create a template to start collecting answers.');
}
function showActions(){
 for(const [group,action,title,buttonLabel,keys] of controls){
  let form=by('action-'+action);
  if(!form){
   form=element('form','','crm-form');
   form.id='action-'+action;
   const disclosure=element('details','','crm-disclosure');
   disclosure.append(element('summary',title),form);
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
   const button=element('button',buttonLabel,action==='revoke'?'quiet':'primary'), feedback=element('p','','status');
   feedback.setAttribute('role','alert');form.append(button,feedback);
   const template=form.querySelector('select[data-source^="templates"]');
   if(template)template.onchange=()=>{form.elements.version.value=template.selectedOptions[0].dataset.version||(action==='templates'?0:1)};
   form.onsubmit=async event=>{
    event.preventDefault();
    if(button.getAttribute('aria-disabled')==='true')return;
    button.setAttribute('aria-disabled','true');
    feedback.textContent='';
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
    }catch(e){feedback.textContent=e.message}finally{button.removeAttribute('aria-disabled')}
   }
   by('actions-'+group).append(disclosure);
  }
  let available=true;
  for(const select of form.querySelectorAll('select[data-source]')){
   updateOptions(select);
   if(select.required&&select.options.length<2)available=false;
  }
  form.hidden=!available;form.closest('details').hidden=!available;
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
window.addEventListener('hashchange',()=>{
 const section=location.hash.slice(1);
 if(!sections.includes(section))return;
 choose(section);
 window.scrollTo(0,0);
});
by('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText(by('sharedLink').value);output.textContent='Link copied.'}
 catch{by('sharedLink').focus();by('sharedLink').select();output.textContent='Copy the selected link.'}
};
by('recordQuery').oninput=()=>{if(state)showRecords()};
const requested=location.hash.slice(1);
choose(sections.includes(requested)?requested:active);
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
  ['inquiries','Inquiries','Inquiries','Inquiries','Update an inquiry when it arrives.'],
  ['clients','Client list','List','Client profiles','Add a client profile to start taking notes.'],
  ['bookings','Bookings','Bookings','Bookings','Add a client before creating a booking.'],
  ['questionnaires','Questionnaires','Forms','Questionnaires','Create a template to begin.'],
] as const

export function page(admin: boolean, nonce: string, fixture = true) {
  const title = admin ? 'Clients' : (fixture ? 'Fixture questionnaire' : 'Questionnaire')
  const content = admin ? studioStart('clients', { clientSections: crmGroups.map(([id,label,short])=>[id,label,short]) }) + `
    <header class="lead"><h1 id="recordHeading">Inquiries</h1>
      <a class="text-link" href="/api/v1/admin/crm/export">Export clients and responses</a></header>
    <div class="crm-index">
      <label class="crm-search">Find a record <input type="search" id="recordQuery" placeholder="Name or email"></label>
      <output id="crmStatus" class="status" aria-live="polite"></output>
    </div>
    ${crmGroups.map(([id,,,heading,hint])=>`<section id="panel-${id}" class="crm-layout" hidden aria-label="${heading}">
      <div class="crm-ledger"><div id="records-${id}"></div></div>
      <aside class="crm-tools" aria-label="Manage ${id}"><p id="noActions-${id}" hidden>${hint}</p><div id="actions-${id}"></div>
        ${id === 'questionnaires' ? '<div id="linkReady" class="crm-form" hidden><label>Questionnaire link <input id="sharedLink" readonly></label><button id="copyLink">Copy link</button></div>' : ''}
      </aside></section>`).join('')}` + studioEnd : `<body class="studio"><main class="login"><div class="panel">
    <h1>${title}</h1><output aria-live="polite"></output><form><button class="primary" disabled>Submit</button></form></div></main>`
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} | Evelyn V Photography</title><style nonce="${nonce}">${studioStyles}
    .crm-index { display: flex; align-items: end; flex-wrap: wrap; gap: .65rem 1rem; margin-bottom: 1rem }
    .crm-search { width: min(100%,21rem) }
    .crm-index .status { padding-bottom: .5rem }
    .crm-layout { display: grid; grid-template-columns: minmax(0,1fr) minmax(14rem,18.5rem); gap: 1.5rem; align-items: start }
    .crm-ledger { min-width: 0 }
    .crm-tools { align-self: start; background: var(--white); border: 1px solid var(--rule); padding: .25rem .75rem }
    .crm-tools p:not(.status) { padding: .65rem .25rem }
    .crm-disclosure:not(:last-child) { border-bottom: 1px solid var(--rule) }
    .crm-disclosure summary { min-height: 2.75rem; padding: .68rem .2rem .5rem; font-weight: 650 }
    .crm-disclosure[open] summary { color: var(--primary) }
    .crm-form { display: grid; gap: .65rem; padding: .25rem .2rem .9rem; text-align: left }
    .crm-form button { justify-self: start }
    .crm-record { border-block-start: 1px solid var(--rule); padding: .65rem 0; display: grid; grid-template-columns: minmax(0,1fr) minmax(0,auto); align-items: center; gap: .3rem .8rem; min-height: 4.5rem }
    .crm-record:last-child { border-bottom: 1px solid var(--rule) }
    .crm-record details img { width:min(30%,180px); margin:0 .4rem .75rem 0; vertical-align:top }
    .crm-record details { grid-column: 1/-1; padding-block: .35rem; }
    .crm-record p { overflow-wrap: anywhere }
    .crm-record dl { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,15rem),1fr)); gap: 1rem 1.5rem; margin: 1.25rem 0 }
    .crm-record .full-answer { grid-column: 1/-1 }
    .crm-record dt { font-size: .88rem; font-weight: 600 }
    .crm-record dd { margin: .2rem 0; white-space: pre-wrap; overflow-wrap: anywhere }
    .crm-record summary { cursor: pointer; overflow-wrap: anywhere; font-size: .89rem; font-weight: 600 }
    .crm-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: .2rem .65rem }
    .studio .record-action { border: 0; background: transparent; color: var(--primary); text-decoration: underline; padding-inline: .3rem }
    .record-note { white-space: pre-wrap; padding: .35rem 0 .45rem }
    @media(max-width: 990px) { .crm-layout { grid-template-columns: minmax(0,1fr) } }
    @media(max-width: 650px) {
      .crm-record { grid-template-columns: minmax(0,1fr); gap: .2rem }
      .crm-meta { justify-content: start }
    }
    </style>${content}<script nonce="${nonce}">${admin ? adminScript : clientScript}</script></body></html>`
}
export function inquiryPage(nonce: string) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fixture inquiry</title><main><h1>Fixture inquiry</h1><p>Test data only. Use an email ending in .invalid.</p>
<style nonce="${nonce}">label{display:block;margin:1em 0}input,select,textarea{display:block;max-width:95%}</style>
<form>${inquiryFields}<button>Submit</button></form><output aria-live="polite"></output></main>
<script nonce="${nonce}">const form=document.querySelector('form'),status=document.querySelector('output');
let requestKey=crypto.randomUUID();
form.oninput=()=>{requestKey=crypto.randomUUID();
form.elements.date.required=form.elements.flexible.selectedIndex===2};
form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;
try{const response=await fetch('/api/v1/crm/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({...Object.fromEntries(new FormData(form)),requestKey,challenge:'synthetic-pass'})});
if(!response.ok)throw Error((await response.json()).error.code);status.textContent='Received';form.reset();form.elements.date.required=false;requestKey=crypto.randomUUID()
}catch(error){status.textContent=error.message}finally{button.disabled=false}};</script></html>`
}
