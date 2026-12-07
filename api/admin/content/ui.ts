import { sectionFields } from './model.ts'
import { studioEnd, studioStart, studioStyles } from '../studio.ts'

const root = '/api/v1/admin/content'
export const harness = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Website pages | Evelyn V Photography</title>
<style>${studioStyles}
.studio #controls{border:0;padding:0}
.page-workspace{display:grid;grid-template-columns:minmax(12rem,15.5rem) minmax(0,1fr);gap:1rem}
.page-settings .panel,.page-editor{display:grid;grid-template-columns:minmax(0,1fr);gap:.85rem;align-content:start}
.page-editor header{display:flex;align-items:flex-start;justify-content:space-between;gap:.5rem;flex-wrap:wrap}
#canvas{min-width:0;max-width:100%;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:.75rem}
#canvas section{min-width:0;display:grid;gap:.7rem;background:#f8f8ef;border:1px solid var(--rule);border-radius:.5rem;padding:.9rem}
#canvas img{display:block;max-width:min(100%,32rem);max-height:16rem;object-fit:contain;border-radius:.25rem}
.section-tools{display:flex;gap:.4rem;flex-wrap:wrap}
.editor-tools{border-top:1px solid var(--rule);padding-top:.8rem}
#otherTypes{display:flex;gap:.5rem;align-items:end;flex-wrap:wrap}
.studio .quiet-box{border-top:1px solid var(--rule);padding-top:.8rem;display:grid;gap:.65rem}
@media(max-width:920px){.page-workspace{grid-template-columns:1fr}}
</style>${studioStart('pages')}
<header class="lead"><div><h1>Website pages</h1><p>Build a page from sections. Drafts save as you work and go live when you publish.</p></div></header>
<fieldset id="controls" aria-label="Page editor">
  <div class="page-workspace">
    <aside class="page-settings stack" aria-label="Pages and publishing">
      <div class="panel">
        <h2>Pages</h2><label>Page <select id="pages"></select></label>
        <div class="quiet-box"><label>Page address <input id="newId" maxlength="64" placeholder="e.g. about"></label><button id="create">Create page</button></div>
      </div>
      <div class="panel" id="release" hidden>
        <h2>Publishing</h2><button class="primary" id="publish">Publish page</button>
        <button id="publishAll">Publish all outstanding pages</button>
        <details><summary>Draft and version history</summary>
          <div class="quiet-box"><button id="reload">Reload saved draft</button><button id="discard">Discard draft</button>
          <label>Published history <select id="versions"></select></label><button id="restore">Restore version as draft</button></div>
        </details>
      </div>
    </aside>
    <div class="panel page-editor">
      <header><h2 id="pageTitle">Page editor</h2><span id="pageState" class="badge" hidden></span></header>
      <p id="status" class="status" role="status"></p>
      <div id="emptyPage" class="empty"><strong>No page selected</strong><span>Choose a page or create one to start editing.</span></div>
      <label id="widthField" hidden>Preview width <select id="width"><option value="1200">Desktop</option><option value="768">Tablet</option><option value="375">Mobile</option></select></label>
      <div id="canvas"></div>
      <div class="editor-tools stack" id="editorTools" hidden>
        <div class="actions"><button class="primary" id="add">Add copy section</button><button id="undo">Undo</button><button id="redo">Redo</button></div>
        <div id="otherTypes"><label>Section type <select id="type"><option>hero</option><option>gallery</option><option>packages</option><option>faq</option><option>testimonials</option><option>cta</option></select></label>
        <button id="addType">Add selected section</button></div>
      </div>
    </div>
  </div>
</fieldset>${studioEnd}
<script type="module" src="${root}/client.js"></script></body></html>`

export const client = String.raw`
const root='/api/v1/admin/content'
const fields=${JSON.stringify(sectionFields)}
let picker, selectPhoto
window.addEventListener('evp:choose-photo', event => {
  const popup = window.open('/api/v1/admin/media/library', 'evp-media-picker', 'popup')
  if (!popup) return
  event.preventDefault()
  picker = popup
  selectPhoto = event.detail.select
})
window.addEventListener('message', event => {
  if (!picker || event.origin !== location.origin || event.source !== picker ||
      event.data?.type !== 'evp.media.selected' || typeof event.data.approvalId !== 'string') return
  const select = selectPhoto
  picker = selectPhoto = null
  select(event.data.approvalId)
})
const el=id=>document.getElementById(id)
let page='', rev=0, doc, before=[], after=[], timer, pending=false, saving, blocked=false, list=[]
const status=text=>el('status').textContent=text
async function api(path,body){
  const r=await fetch(root+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const json=await r.json()
  if(!r.ok) {
    const error=Error(r.status===409?'Conflict or unresolved photo. Review your changes or reload the saved draft.':
      json.error.code==='invalid_document'?'Check the section fields and link formats.':json.error.code)
    error.status=r.status
    throw error
  }
  return json.data
}
function changed(){
  pending=true
  status('Unsaved changes')
  clearTimeout(timer)
  timer=setTimeout(()=>flush().catch(e=>status(e.message)),450)
}
async function flush(){
  if(blocked) throw Error('Reload the saved draft to continue.')
  if(saving) await saving
  if(!pending) return
  pending=false
  saving=api('/pages/'+page,{revision:rev,document:doc}).then(r=>{
    rev=r.revision
    const item=list.find(x=>x.id===page)
    item.revision=rev
    item.dirty=1
    showPageState()
    if(!pending) status('Draft saved')
  }).catch(e=>{blocked=e.status===409;pending=true;throw e}).finally(()=>saving=null)
  await saving
  if(pending) await flush()
}
function remember(){before.push(structuredClone(doc));after=[]}
function button(parent,title,action,disabled=false){
  const control=document.createElement('button')
  control.textContent=title
  control.disabled=disabled
  control.onclick=action
  parent.append(control)
  return control
}
function edit(change){remember();change();changed()}
function initial(field){
  if(field.item)return []
  if(typeof field.label==='string')return ''
  return Object.fromEntries(Object.entries(field).map(([name,child])=>[name,initial(child)]))
}
function newSection(type){
  const section={id:crypto.randomUUID(),type,...initial(fields[type])}
  if(type==='copy'||type==='hero')section.photo=null
  return section
}
function pickPhoto(s,apply){
  const owner=page
  const handled=!window.dispatchEvent(new CustomEvent('evp:choose-photo',{cancelable:true,detail:{
    pageId:page,sectionId:s.id,select(approvalId){
      if(owner!==page||!doc.sections.includes(s)||typeof approvalId!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(approvalId))return
      apply(approvalId)
    }
  }}))
  if(!handled)status('The photo library could not be opened.')
}
function fieldControl(parent,field,owner,name){
  if(field.item){
    const box=document.createElement('fieldset'), legend=document.createElement('legend')
    legend.textContent=field.label
    box.append(legend)
    parent.append(box)
    const entries=owner[name]
    entries.forEach((item,index)=>{
      const row=document.createElement('fieldset'), title=document.createElement('legend')
      title.textContent=field.item.label || field.label+' '+(index+1)
      row.append(title)
      box.append(row)
      if(field.item.label)fieldControl(row,field.item,entries,index)
      else controls(row,field.item,item)
      button(row,'Remove item',()=>{edit(()=>entries.splice(index,1));render()})
    })
    if(field.item.format==='approval') {
      button(box,'Add library photo',()=>pickPhoto(owner,id=>{
        if(entries.length>=field.count)return
        edit(()=>entries.push(id));render()
      }),entries.length>=field.count)
    } else {
      button(box,'Add item',()=>{edit(()=>entries.push(initial(field.item)));render()},entries.length>=field.count)
    }
    return
  }
  const label=document.createElement('label'), input=document.createElement(field.multiline?'textarea':'input')
  label.textContent=field.label
  label.append(input)
  parent.append(label)
  input.value=owner[name]||''
  input.maxLength=field.max
  const nullable=name==='photo'
  const image=field.format==='approval'?document.createElement('img'):null
  function updatePhoto(){
    if(!image)return
    image.hidden=!/^[a-zA-Z0-9_-]{1,64}$/.test(owner[name]||'')
    if(image.hidden)image.removeAttribute('src')
    else image.src='/api/v1/admin/media/approved-preview/'+owner[name]
  }
  if(image){
    label.hidden=true
    image.alt='Selected photo preview'
    parent.append(image)
    updatePhoto()
  }
  input.oninput=()=>{edit(()=>owner[name]=nullable&&!input.value?null:input.value);updatePhoto()}
  if(nullable){
    const tools=document.createElement('div');tools.className='actions';parent.append(tools)
    const remove=button(tools,'Remove photo',()=>{edit(()=>owner[name]=null);input.value='';updatePhoto();remove.hidden=true})
    remove.hidden=!owner[name]
    button(tools,'Choose library photo',()=>pickPhoto(owner,id=>{
      edit(()=>owner[name]=id);input.value=id;updatePhoto();remove.hidden=false
    }))
  }
}
function controls(parent,config,owner){
  for(const [name,field] of Object.entries(config))fieldControl(parent,field,owner,name)
}
function focusHeadline(index){
  const headline=el('canvas').children[index]?.querySelector('label:not([hidden]) input, label:not([hidden]) textarea, button')
  const target=headline || el('add')
  target.focus()
}
function showPageState(){
  const item=list.find(x=>x.id===page)
  el('pageState').hidden=!item
  if(item)el('pageState').textContent=item.published?(item.dirty?'Unpublished changes':'Published'):'Unpublished draft'
}
function render(){
  const canvas=el('canvas')
  canvas.replaceChildren()
  canvas.style.width=el('width').value+'px'
  el('release').hidden=!page
  el('widthField').hidden=!page
  el('editorTools').hidden=!page||page==='settings'
  el('emptyPage').hidden=Boolean(doc?.sections.length)
  el('emptyPage').firstElementChild.textContent=page?'No sections yet':'No page selected'
  el('emptyPage').lastElementChild.textContent=page?'Add a section below to start the draft.':'Choose a page or create one to start editing.'
  el('pageTitle').textContent=page?pageName(page):'Page editor'
  showPageState()
  el('add').disabled=!page||page==='settings'||doc.sections.length>=64
  el('otherTypes').hidden=!page||page==='settings'
  el('addType').disabled=el('add').disabled
  if(!doc)return
  doc.sections.forEach((s,i)=>{
    const section=document.createElement('section')
    canvas.append(section)
    section.setAttribute('aria-label',s.type+' section')
    const heading=document.createElement('h3')
    heading.textContent=({copy:'Copy',hero:'Hero',gallery:'Gallery',packages:'Packages',faq:'FAQ',testimonials:'Testimonials',cta:'Call to action',settings:'Site settings'})[s.type] || s.type
    section.append(heading)
    controls(section,fields[s.type],s)
    if(s.type==='settings')return
    const tools=document.createElement('div')
    tools.className='section-tools'
    section.append(tools)
    for(const [label,offset] of [['Move up',-1],['Move down',1],['Remove',0]]){
      const button=document.createElement('button')
      button.textContent=label
      button.disabled=i+offset<0||i+offset>=doc.sections.length
      button.onclick=()=>{
        remember()
        doc.sections.splice(i,1)
        if(offset)doc.sections.splice(i+offset,0,s)
        render()
        focusHeadline(Math.min(i+offset,doc.sections.length-1))
        changed()
      }
      tools.append(button)
    }
  })
}
async function load(id){
  list=await api('/pages')
  el('pages').replaceChildren(...list.map(x=>new Option(pageName(x.id),x.id)))
  page=id||list[0]?.id||''
  el('pages').value=page
  el('pages').disabled=!list.length
  doc=null
  if(page){
    const row=await api('/pages/'+page)
    doc=row.document;rev=row.revision
    const history=await api('/pages/'+page+'/history')
    el('versions').replaceChildren(...history.map(x=>new Option('Version '+x.revision,x.revision)))
  }
  before=[];after=[];blocked=false;pending=false;render();status(page?'Saved draft loaded':'')
}
function pageName(value){return value==='settings'?'Site settings':value.replace(/[-_]+/g,' ').replace(/^./,c=>c.toUpperCase())}
function command(id,fn,skip=false,event='onclick'){
  el(id)[event]=async()=>{
    const trigger=document.activeElement
    el('controls').disabled=true
    clearTimeout(timer)
    try{if(!skip)await flush();await fn()}catch(e){status(e.message)}finally{
      el('controls').disabled=false
      if(trigger===el(id) && document.activeElement===document.body)trigger.focus()
    }
  }
}
command('reload',async()=>{if(saving)await saving.catch(()=>{});await load(page)},true)
command('pages',()=>load(el('pages').value),false,'onchange')
command('create',async()=>{const id=el('newId').value;if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id))throw Error('Use letters, digits, underscores or hyphens');await api('/pages/'+id,{revision:0,document:{schema:1,sections:id==='settings'?[newSection('settings')]:[]}});await load(id)})
el('width').onchange=render
function addSection(type){
  if(el('add').disabled)return
  edit(()=>doc.sections.push(newSection(type)))
  render()
  focusHeadline(doc.sections.length-1)
}
el('add').onclick=()=>addSection('copy')
el('addType').onclick=()=>addSection(el('type').value)
for(const direction of ['undo','redo'])el(direction).onclick=()=>{
  const from=direction==='undo'?before:after,to=direction==='undo'?after:before
  if(from.length){to.push(doc);doc=from.pop();render();changed()}
}
for(const action of ['publish','discard','restore'])command(action,async()=>{
  if(!page)return
  await api('/pages/'+page+'/'+action,{revision:rev,version:Number(el('versions').value)})
  await load(page);status(action==='publish'?'Published':'Draft updated')
})
command('publishAll',async()=>{
  const revisions=Object.fromEntries(list.filter(x=>x.dirty).map(x=>[x.id,x.revision]))
  await api('/publish-all',{revisions});await load(page);status('Published all outstanding pages')
})
load('').catch(e=>status(e.message))
`
