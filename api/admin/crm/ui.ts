// All record values enter the DOM as text or form values.
const adminScript = String.raw`
const base='/api/v1/admin/crm';
const output=document.querySelector('output'), forms=document.querySelector('section'), records=document.querySelector('article');
let state;
const controls=[
 ['status','Inquiry status',['id:inquiries','status']],
 ['clients','Client profile',['name','email','inquiryId:inquiries?']],
 ['notes','Private note',['clientId:clients','body']],
 ['bookings','Booking',['clientId:clients','id:bookings?','status','eventDate']],
 ['templates','Template version',['id:templates?','version','fields']],
 ['instances','Questionnaire',['clientId:clients','templateId:templates','version']],
 ['links','Create link',['id:instances','seconds']],
 ['revoke','Revoke all links for questionnaire',['id:instances']],
 ['outbox','Process one notification',['']]
];
function element(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
function updateOptions(input,source){
 const selected=input.value, rows=state[source.replace('?','')];
 input.replaceChildren();
 if(source.endsWith('?'))input.append(new Option('Create or leave unlinked',''));
 for(const row of rows)input.append(new Option([row.name||row.id,row.version].filter(Boolean).join(' v'),row.id));
 if([...input.options].some(option=>option.value===selected))input.value=selected;
}
async function refresh(){
 const r=await fetch(base);if(!r.ok)throw Error('Dashboard unavailable');
 state=(await r.json()).data;
 const expanded=new Set([...records.querySelectorAll('details[open]')].map(d=>d.dataset.group));
 records.replaceChildren();
 for(const [group,rows] of Object.entries(state)){
  const d=element('details','');d.dataset.group=group;d.open=expanded.has(group);d.append(element('summary',group+' ('+rows.length+')'));
  for(const row of rows)d.append(element('pre',Object.entries(row).map(([k,v])=>k+'  '+(v??'')).join('\n')));
  records.append(d)
 }
 if(forms.children.length){
  for(const input of forms.querySelectorAll('select[data-source]'))updateOptions(input,input.dataset.source);
  return
 }
 for(const [action,title,keys] of controls){
  const form=element('form','');form.append(element('h2',title));
  for(const spec of keys.filter(Boolean)){
   const [key,source]=spec.split(':');const label=element('label',key==='fields'?'Field labels, one per line':key+' ');
   const input=document.createElement(source?'select':key==='fields'||key==='body'?'textarea':'input');
   if(source){input.dataset.source=source;updateOptions(input,source)}
   input.name=key;input.required=!source?.endsWith('?');
   if(key==='version'){input.type='number';input.defaultValue=action==='templates'?'0':'1'}
   if(key==='seconds'){input.type='number';input.defaultValue='3600'}
   if(key==='eventDate')input.type='date';
   label.append(input);form.append(label,element('br',''));
  }
  form.append(element('button',title));forms.append(form);
  form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('button');if(button.getAttribute('aria-disabled')==='true')return;button.setAttribute('aria-disabled','true');
   try{const data=Object.fromEntries(new FormData(form));
    if('version' in data)data.version=Number(data.version);
    if('seconds' in data)data.seconds=Number(data.seconds);
    if(data.fields)data.fields=data.fields.split('\n');
    const r=await fetch(base+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const body=await r.json();if(!r.ok)throw Error(body.error.code);
    output.textContent=body.data.link?new URL(body.data.link,location.origin).href:'Saved';
    form.reset();await refresh()
   }catch(e){output.textContent=e.message}finally{button.removeAttribute('aria-disabled')}
  };
 }
}
refresh().catch(e=>output.textContent=e.message)
`
const clientScript = String.raw`
const form=document.querySelector('form'),status=document.querySelector('output'),button=form.querySelector('button');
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
export function page(admin: boolean, nonce: string, fixture = true) {
  const title = (fixture ? 'Fixture ' : '') + (admin ? 'CRM' : 'questionnaire')
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    title +
    '</title><style nonce="' + nonce + '">main{overflow-wrap:anywhere}pre{white-space:pre-wrap}select,input,textarea{box-sizing:border-box;max-width:100%}</style><main><h1>' +
    title +
    '</h1><output aria-live="polite"></output>' +
    (admin
      ? '<p><a href="/api/v1/admin/crm/export">Export clients and responses</a></p><article></article><section></section>'
      : '<form><button disabled>Submit</button></form>') +
    '</main><script nonce="' +
    nonce +
    '">' +
    (admin ? adminScript : clientScript) +
    '</script></html>'
  )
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
