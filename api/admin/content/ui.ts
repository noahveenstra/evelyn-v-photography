import { sectionFields } from './model.ts'
import { studioEnd, studioStart, studioStyles } from '../studio.ts'

const root = '/api/v1/admin/content'
export const harness = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Website pages | Evelyn V Photography</title>
<style>${studioStyles}
.studio #controls { border: 0; padding: 0 }
.page-workspace { display: grid; grid-template-columns: minmax(11rem,15rem) minmax(0,1fr); gap: clamp(1.1rem,3.5vw,3.6rem); align-items: start }
.page-settings { border-top: 3px solid var(--ink) }
.index-head { padding-block: .72rem; display: flex; align-items: baseline; justify-content: space-between; gap: .45rem }
.index-head h2 { font-size: 1.45rem }
#pageIndex { list-style: none; margin: 0; padding: 0; border-bottom: 1px solid var(--rule) }
.studio #pageIndex button { justify-content: space-between; width: 100%; border: 0; border-top: 1px solid var(--rule); background: transparent; text-align: left; border-radius: 0; padding: .54rem; overflow-wrap: anywhere }
.studio #pageIndex button[aria-current] { background: var(--wash); color: var(--primary); box-shadow: inset 3px 0 var(--primary) }
.studio #pageIndex button:hover { background: var(--wash) }
.studio .index-compact { display: none }
.page-settings details { border-bottom: 1px solid var(--rule); padding-block: .55rem }
.page-settings summary, .release-tools summary { min-height: 2.5rem; padding-top: .55rem; font-weight: 600 }
.quiet-box { padding-block: .55rem; display: grid; gap: .65rem }
.page-editor { min-width: 0; display: grid; grid-template-columns: minmax(0,1fr); align-content: start; gap: .95rem }
.editor-head { display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: .65rem 1rem; border-bottom: 1px solid var(--line); padding: .5rem 0 .8rem }
.editor-head h2 { font-size: clamp(1.75rem,4vw,2.7rem) }
.editor-head .badge { display: block; margin-top: .25rem }
.release-tools { border-bottom: 1px solid var(--rule); }
.release-tools .quiet-box { grid-template-columns: repeat(auto-fit,minmax(min(100%,10rem),1fr)); align-items: end }
.editor-view { min-width: min(100%,10rem) }
#canvas { min-width: 0; max-width: 100%; margin: 0 auto; display: grid; grid-template-columns: minmax(0,1fr); gap: 1rem }
#canvas section { min-width: 0; display: grid; gap: .7rem; background: var(--white); border: 1px solid var(--rule); padding: clamp(.9rem,3vw,1.65rem) }
#canvas h3 { border-bottom: 1px solid var(--rule); padding-bottom: .5rem; font-size: 1.15rem }
#canvas img { display: block; max-width: min(100%,32rem); max-height: 16rem; object-fit: contain; aspect-ratio: 3/2; background: var(--paper) }
.section-tools { display: flex; gap: .4rem; flex-wrap: wrap; padding-top: .45rem }
.section-tools button:last-child { margin-left: auto }
.editor-tools { border-top: 1px solid var(--line); padding-top: .8rem }
#otherTypes { display: flex; gap: .5rem; align-items: end; flex-wrap: wrap }
@media (max-width: 740px) {
  .page-workspace { grid-template-columns: minmax(0,1fr) }
  .studio .index-compact { display: grid }
  #pageIndex { display: none }
  .page-settings { display: grid; gap: .45rem; border-top: 0 }
  .page-settings details { padding-block: .2rem }
  .index-head { display: none }
}
</style>${studioStart('pages')}
<header class="lead"><h1>Website pages</h1></header>
<fieldset id="controls" aria-label="Page editor">
  <div class="page-workspace">
    <aside class="page-settings" aria-label="Page index">
      <div class="index-head"><h2>Page index</h2></div>
      <ul id="pageIndex"></ul>
      <label class="index-compact">Page <select id="pages"></select></label>
      <details id="newPage"><summary>New page</summary>
        <div class="quiet-box"><label>Page address <input id="newId" maxlength="64" placeholder="e.g. about"></label><button id="create">Create page</button></div>
      </details>
    </aside>
    <div class="page-editor">
      <header class="editor-head">
        <div><h2 id="pageTitle">Page editor</h2><span id="pageState" class="badge" hidden></span></div>
        <div class="actions" id="release" hidden><button class="primary" id="publish">Publish page</button></div>
      </header>
      <div class="actions">
        <label class="editor-view" id="widthField" hidden>Preview width <select id="width"><option value="1200">Desktop</option><option value="768">Tablet</option><option value="375">Mobile</option></select></label>
        <p id="status" class="status" role="status"></p>
      </div>
      <div id="emptyPage" class="empty"><strong>No page selected</strong><span>Choose a page or create one to start editing.</span></div>
      <div id="canvas"></div>
      <div class="editor-tools stack" id="editorTools" hidden>
        <div class="actions"><button class="primary" id="add">Add copy section</button><button id="undo">Undo</button><button id="redo">Redo</button></div>
        <div id="otherTypes"><label>Section type <select id="type"><option value="hero">Hero</option><option value="gallery">Gallery</option><option value="packages">Packages</option><option value="faq">FAQ</option><option value="testimonials">Testimonials</option><option value="cta">Call to action</option></select></label>
        <button id="addType">Add selected section</button></div>
      </div>
      <details class="release-tools" id="history" hidden><summary>Draft and version history</summary>
        <div class="quiet-box"><button id="reload">Reload saved draft</button><button id="discard">Discard draft</button><button id="publishAll">Publish all outstanding pages</button>
        <label>Published history <select id="versions"></select></label><button id="restore">Restore version as draft</button></div>
      </details>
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
  for(const button of el('pageIndex').querySelectorAll('button')){
    if(button.dataset.page===page)button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  }
}
function render(){
  const canvas=el('canvas')
  canvas.replaceChildren()
  canvas.style.width=el('width').value+'px'
  el('release').hidden=!page
  el('history').hidden=!page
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
  page=list.some(item=>item.id===id)?id:(list[0]?.id||'')
  el('pageIndex').replaceChildren(...list.map(item=>{
    const row=document.createElement('li'), choice=document.createElement('button')
    choice.textContent=pageName(item.id)
    choice.type='button'
    choice.dataset.page=item.id
    choice.onclick=async()=>{
      el('pages').value=item.id
      await el('pages').onchange()
      if(document.activeElement===document.body)el('pageIndex').querySelector('[aria-current]')?.focus()
    }
    row.append(choice);return row
  }))
  if(!page)el('newPage').open=true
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
load(new URLSearchParams(location.search).get('page')).catch(e=>status(e.message))
`
